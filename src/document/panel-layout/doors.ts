import { floorsApart } from "../floor-label.ts";
import { isExisting, isWork } from "../device-status.ts";
import { gearClosetName, type WallFieldHost } from "../wall-fields/closets.ts";
import { deviceField, findBlock, type Device, type Stencil } from "../device.ts";
import { panelAtDoor } from "../panel-at-door.ts";
import { doorHardware, doorNameBook, doorPointName, doorRoleOf, hardwareOfDoors, isDoorScheduleRow } from "../door-schedule.ts";
import type { SetIssue } from "../front-matter.ts";
import { issuedNumbers } from "../issued-numbers.ts";
import type { Sheet } from "../sheet.ts";
import type { TypicalSpec } from "../typical-gen/types.ts";
import { exitReaderWiring } from "../exit-readers.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { AXIS_A1210, AXIS_A1210_GENETEC, VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62, type PanelFamily } from "./catalog.ts";
import { zoneRoomsOf } from "../auto-location.ts";
import { endEquipmentId, equipmentOf, runsOf, type LinkLists } from "../links/types.ts";
import type { OverrideHost } from "../overrides.ts";
import { gatewayProductOf, VERKADA_GATEWAYS, VERKADA_WIRELESS, VERKADA_WIRELESS_LOCKS } from "./wireless.ts";

/**
 * The job's doors and access control panels, and which panel each door lands
 * on. A door is a Door Schedule row (door-schedule.ts): a door Device, or
 * hardware grouped into one. A panel is an ACP Device; its Model field says
 * what it is (AC43, AC62, LP1502, MonitorCast, LENS), or blank to let Plot
 * choose from the doors' typicals. A door lands on the ACP its cable run
 * lands on in the job's links (model-linking: a run whose far end is the
 * ACP's equipment), else the panel its Panel field names, else the nearest
 * panel on the same plan, else on the same floor, else the nearest floor below.
 */

export type PanelHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
} & LinkLists & OverrideHost;

export interface JobDoor {
  /** The row's lead Device. */
  readonly id: string;
  readonly name: string;
  readonly floor: number;
  readonly lead: Device;
  readonly members: readonly Device[];
  readonly typical?: Typical;
  readonly wiring?: TypicalSpec;
  /** What his Panel field says, if anything. */
  readonly panelText: string;
  /** The ACP Device one of its cables lands on in the job's links, if any. */
  readonly landedOnId?: string;
  /** A wireless lock gateway (M4), not a door: it takes a reader port for the locks it serves. */
  readonly gateway?: true;
  /** An exit reader: the lead id of the door it reads out of. It takes a reader port, but is no door of its own. */
  readonly exitOf?: string;
}

export interface JobPanel {
  readonly device: Device;
  readonly tag: string;
  readonly model: string;
  /** Null: Plot picks from the doors (Verkada or Mercury). */
  readonly family: PanelFamily | null;
  readonly room: string;
  /**
   * The panel whose controller runs this one's boards over RS-485, when its Panel field names another ACP
   * (Mountain Lakes HS gap 2: one LP1502 in the MDF, its MR52s in a second Trove in an IDF). This enclosure
   * then holds subpanels only, no controller.
   */
  readonly controller?: { readonly id: string; readonly tag: string; readonly room: string };
  /** A blank Model on a job that names MonitorCast (jobNamesMonitorCast): Mercury doors make it an i-PRO panel. */
  readonly monitorCast?: true;
  /** Its Mercury boards go by their LenelS2 part numbers (LNL-X3300, LNL-1320): its Model or the job names Lenel (lenelPanel). */
  readonly lenel?: true;
  /** A blank-Model ACP that hangs another iSTAR kit beside this tag's in the same closet (withIstarPeers). */
  readonly istarPeer?: string;
}

/** The family Plot picks for a panel with a blank Model: its doors', with Mercury read as MonitorCast on a MonitorCast job. */
export function pickedFamily(panel: Pick<JobPanel, "monitorCast">, fromDoors: PanelFamily): PanelFamily {
  return fromDoors === "mercury" && panel.monitorCast ? "ipro" : fromDoors;
}

/** What his Model words say the panel is. */
export function familyOfModel(model: string): PanelFamily | null {
  const m = model.toUpperCase();
  if (/LENS/.test(m)) return "lens";
  // Software House iSTAR: "iSTAR Ultra SE", "Software House", a kit part (USTAR016-SE, GSTAR016-SE) or C•CURE.
  if (/I-?STAR|SOFTWARE\s?HOUSE|\b[UG]STAR[\d-]|C\W?CURE/.test(m)) return "istar";
  if (/\bAC[\s-]?(12|41|42|43|62)\b|VERKADA/.test(m)) return "verkada";
  if (/I-?PRO|MONITORCAST|\bMC-/.test(m)) return "ipro";
  if (/AMAG|M2150|SYMMETRY/.test(m)) return "amag";
  if (/BRIVO|\bACS[\s-]?6\d{3}\b/.test(m)) return "brivo";
  // HID VertX: "VertX", "V1000", "V100" (blind test 8 job 01, spec 281500 1.04).
  if (/VERTX|\bV[\s-]?1000\b|\bV[\s-]?100\b/.test(m)) return "vertx";
  // AXIS A1210, or Genetec's "Powered by Genetec" Sy-A1210G (blind test set 11 job 01, Worcester NCC bid p.11).
  if (/\bA1210\b|\bSY-A1210|\bAXIS\b/.test(m)) return "axis";
  if (/LP\s?15|MP[\s-]?15|MR\s?5|MERCURY|ALTRONIX|LENEL|\bLNL-?|ON\s?GUARD|LIFE\s?SAFETY|\bFPO/.test(m)) return "mercury";
  return null;
}

export function isPanelDevice(stencil: Stencil, device: Device): boolean {
  return findBlock(stencil, device.blockId)?.figure === "acp";
}

/**
 * The job runs its Mercury boards on i-PRO's MonitorCast: the Systems line or a General Note names it, or one panel's
 * Model does. EDC buys MonitorCast's own parts then, the MC- boards with their door licenses and the Trove2 kit with its
 * power (OWNCS Option A calculator: MC-MP1502, MC-MR52-S3B, MC-T2MK7F8MC, MC-BT1212; blind test 2 job 09 gap 8). A
 * panel with a blank Model follows it, so a job is never half Mercury, half MonitorCast.
 */
export function jobNamesMonitorCast(host: Pick<PanelHost, "sections">, models: readonly string[] = []): boolean {
  const words = host.sections.flatMap((section) => section.sheets.flatMap((sheet) => [sheet.titleBlock?.systemsDescription ?? "", ...(sheet.notes?.notes ?? []).map((note) => note.text)]));
  return [...words, ...models].some((text) => /\bmonitor\s?cast\b/i.test(text));
}

/** Words that name LenelS2 OnGuard: "Lenel", "LenelS2", "OnGuard", an LNL- part. */
const LENEL_WORDS = /\blenel|\bon\s?guard\b|\bLNL-?[X\d]/i;

/**
 * The job runs LenelS2 OnGuard: the Systems line or a General Note names it (blind test 6 job 02 gap 3: "The Systems
 * field and notes say Lenel OnGuard and nothing changes"). A panel with a blank Model, or a maker word alone, then
 * takes Lenel's boards; one whose Model names a Mercury board (LP1502) keeps it.
 */
export function jobNamesLenel(host: Pick<PanelHost, "sections">): boolean {
  const words = host.sections.flatMap((section) => section.sheets.flatMap((sheet) => [sheet.titleBlock?.systemsDescription ?? "", ...(sheet.notes?.notes ?? []).map((note) => note.text)]));
  return words.some((text) => LENEL_WORDS.test(text));
}

/** The panel's boards are Lenel's: its Model names Lenel, or it names no board and the job is a Lenel job. */
export function lenelPanel(model: string, lenelJob: boolean): boolean {
  if (LENEL_WORDS.test(model)) return true;
  return lenelJob && (!model.trim() || /^\s*(mercury|altronix|life\s?safety( power)?|lsp|fpo)\s*$/i.test(model));
}

export function jobPanels(host: PanelHost): JobPanel[] {
  const zones = zoneRoomsOf(host as unknown as Parameters<typeof zoneRoomsOf>[0]);
  const acps = host.devices.filter((device) => isPanelDevice(host.stencil, device));
  const monitorCast = jobNamesMonitorCast(host, acps.map((device) => deviceField(device, "model")));
  const lenelJob = jobNamesLenel(host);
  const panels: JobPanel[] = acps
    .map((device) => {
      const model = deviceField(device, "model").trim();
      // A panel in one of the job's closets is where G01 draws it: "MDF (120)" (first-use ruling 2026-10-03).
      const closet = gearClosetName(host as unknown as WallFieldHost, device);
      const own = familyOfModel(model);
      // A blank Model on a MonitorCast job, or one naming Mercury boards by their bare part (LP1502), is i-PRO's.
      const family = monitorCast && own === "mercury" && /^\s*(MERCURY\s+)?[LM]P[\s-]?15\d\d\s*$/i.test(model) ? "ipro" : own;
      const lenel = family !== "ipro" && family !== "verkada" && family !== "amag" && family !== "brivo" && family !== "vertx" && family !== "axis" && family !== "lens" && family !== "istar" && lenelPanel(model, lenelJob);
      return { device, tag: device.name, model, family, ...(monitorCast && family === null ? { monitorCast: true as const } : {}), ...(lenel ? { lenel: true as const } : {}), room: closet ?? (deviceField(device, "location").trim() || zones[device.id] || "") };
    })
    .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
  // An ACP whose Panel field names another ACP hangs that panel's subpanels in its own enclosure. One step
  // only: a controller that is itself a subpanel enclosure runs nothing.
  const named = (panel: JobPanel) => {
    const text = deviceField(panel.device, "panel").trim().toLowerCase();
    return text ? panels.find((other) => other !== panel && other.tag.toLowerCase() === text) : undefined;
  };
  return panels.map((panel) => {
    const head = named(panel);
    if (!head || named(head)) return panel;
    const controller = { id: head.device.id, tag: head.tag, room: head.room };
    // A subpanel enclosure's boards run on its controller, so they are its controller's make: a blank Model (or a
    // maker word alone) under an LNL-X4420 takes LNL-1320s, not Mercury MR52s (blind test 6 job 02 bug 2: the
    // subpanels drew MR52s until a sheet note named Lenel). LenelS2 sells the LNL-1320 to run on its own controllers
    // (LNL-1320-S3 data sheet); a Model that names other boards keeps them.
    const follows = !panel.family || (head.lenel && lenelPanel(panel.model, true));
    if (!follows) return { ...panel, controller };
    const { monitorCast: _cast, lenel: _lenel, ...own } = panel;
    return { ...own, family: head.family ?? panel.family, ...(head.monitorCast && !head.family ? { monitorCast: true as const } : {}), ...(head.lenel ? { lenel: true as const } : {}), controller };
  });
}

/**
 * A blank-Model ACP in the same closet as an iSTAR panel is another iSTAR kit, with its own GCM: each Ultra SE kit
 * carries 16 readers (catalog.ts ISTAR_READERS), and the engineer's set hangs two "16 DOOR iSTAR ULTRA SE" kits, each
 * with its own lock supply, side by side in IDF-1 (Yonkers Community School 35, SE-300 p. 12). It takes the doors past
 * the first kit's 16, as a blank ACP takes a Mercury enclosure's (assignDoors). iSTAR has no subpanels on RS-485, so the
 * kit runs on its own controller; its Model follows the closet's iSTAR panel (Ultra, Ultra SE or G2).
 */
export function withIstarPeers(panels: readonly JobPanel[], closetOf: (device: Device) => string | null): JobPanel[] {
  const group = (panel: JobPanel) => closetOf(panel.device) ?? (panel.room.trim().toLowerCase() || panel.device.id);
  return panels.map((panel) => {
    if (panel.family || panel.controller || isExisting(panel.device)) return panel;
    const head = panels.find((other) => other !== panel && other.family === "istar" && isWork(other.device) === isWork(panel.device) && group(other) === group(panel));
    if (!head) return panel;
    const { monitorCast: _cast, lenel: _lenel, ...own } = panel;
    return { ...own, family: "istar", model: head.model, istarPeer: head.tag };
  });
}

function doorTypical(host: PanelHost, members: readonly Device[]): Typical | undefined {
  for (const device of members) {
    const link = device.typical;
    const typical = link?.kind === "ref" ? findTypical(host.typicals, link.typicalId) : undefined;
    if (typical?.kind === "door") return typical;
  }
  return undefined;
}

/** Device id to the ACP Device id its cable runs land on (model-linking's runs and equipment). */
function landingsOf(host: PanelHost): Map<string, string> {
  const panelOf = new Map(equipmentOf(host).flatMap((item) => (item.deviceId ? [[item.id, item.deviceId] as const] : [])));
  const out = new Map<string, string>();
  for (const run of runsOf(host)) {
    for (const [near, far] of [[run.a, run.b], [run.b, run.a]] as const) {
      const at = endEquipmentId(far);
      const acp = at ? panelOf.get(at) : undefined;
      if (near.kind === "device" && acp && !out.has(near.deviceId)) out.set(near.deviceId, acp);
    }
  }
  return out;
}

/** The building a Device's plan Sheet shows ("" for none, or unplaced). */
export function sheetBuildingOf(host: Pick<PanelHost, "sections">): (device: Device) => string {
  const sheets = new Map(host.sections.flatMap((section) => section.sheets).map((sheet) => [sheet.id, sheet]));
  return (device) => (device.placement.kind === "placed" ? sheets.get(device.placement.sheetId)?.building?.trim() ?? "" : "");
}

export function jobDoors(host: PanelHost): JobDoor[] {
  const landings = landingsOf(host);
  const sheets = host.sections.flatMap((section) => section.sheets);
  const { attached, exits } = hardwareOfDoors(host.stencil, host.devices, sheets);
  const hardware = doorHardware(host.stencil, host.devices, sheets);
  const notDoor = (device: Device) => {
    const link = device.typical;
    const typical = link?.kind === "ref" ? findTypical(host.typicals, link.typicalId) : undefined;
    return typical !== undefined && typical.kind !== "door";
  };
  // An intercom on a door Typical (A9: the TD53 is the door's reader and controller) is a door too.
  const onDoorTypical = (device: Device) => {
    const link = device.typical;
    return link?.kind === "ref" && findTypical(host.typicals, link.typicalId)?.kind === "door";
  };
  // Hardware leads a door only from the Doors Category, as on the Door Schedule: a loose push
  // button or motion is a door only on a door Typical (bughunt 12: a lone PB-1-01 took Door 3).
  const onSchedule = (device: Device) => findBlock(host.stencil, device.blockId)?.categoryId === "doors";
  const isLead = (device: Device) =>
    doorRoleOf(host.stencil, device) !== null && (onSchedule(device) || onDoorTypical(device)) ? isDoorScheduleRow(host.stencil, device, attached) : onDoorTypical(device) && !attached.has(device.id);
  const all = host.devices.filter((device) => !notDoor(device) && (isLead(device) || exits.has(device.id)));
  // An intercom whose Door names another door wires its relay into that door's input (Mt Vernon gap 1: IC-1-02's
  // relay into D-1-05's REX input): it joins that door, so it takes no port of its own and the door is not printed twice.
  const doorWord = (device: Device) => (deviceField(device, "door").trim() || hardware.get(device.id)?.name?.trim() || "").toLowerCase();
  const into = new Map<string, Device>();
  for (const lead of all) {
    const named = deviceField(lead, "door").trim().toLowerCase();
    if (!named || !onDoorTypical(lead) || !isIntercomTypical(host, lead)) continue;
    const target = all.find((other) => other.id !== lead.id && !isIntercomTypical(host, other) && (other.name.toLowerCase() === named || doorWord(other) === named));
    if (target) into.set(lead.id, target);
  }
  const leads = all.filter((device) => !into.has(device.id));
  const book = doorNameBook(host.stencil, leads.filter((device) => !exits.has(device.id)), issuedNumbers(host as { issues?: readonly SetIssue[] }), host.typicals, sheetBuildingOf(host));
  const membersByLead = new Map<string, Device[]>();
  for (const device of host.devices) {
    const id = device.id;
    if (exits.has(id)) continue;
    // A joined intercom can name a different lead from the nearby hardware group.
    const targets = new Set([attached.get(id)?.id, into.get(id)?.id]);
    for (const target of targets) {
      if (!target || target === id) continue;
      const members = membersByLead.get(target);
      if (members) members.push(device);
      else membersByLead.set(target, [device]);
    }
  }
  const doors = leads
    .filter((lead) => !exits.has(lead.id))
    .map((lead) => {
      const members = [lead, ...(membersByLead.get(lead.id) ?? [])];
      const typical = doorTypical(host, members);
      const panelText = members.map((device) => deviceField(device, "panel").trim()).find(Boolean) ?? "";
      const given = deviceField(lead, "door").trim() || hardware.get(lead.id)?.name?.trim() || "";
      // One name on every page: I01 prints the same (door-schedule.ts doorPointName).
      // A joined intercom's Door names this door; it is not the door's own name.
      const name = doorPointName(members.filter((device) => !into.has(device.id)), given, lead, book);
      const landedOnId = members.map((device) => landings.get(device.id)).find(Boolean);
      // Doors take ports in the order they always did (by the room name), so no issued job's doors move.
      return { door: { id: lead.id, name, floor: lead.buildingFloor, lead, members, typical, wiring: typical?.wiring, panelText, ...(landedOnId ? { landedOnId } : {}) } as JobDoor, order: given || lead.name };
    });
  // An exit reader takes the reader port after its door's, under the door's name (hub job 98 gaps 1 and 4).
  const byLead = new Map(doors.map((item) => [item.door.id, item] as const));
  const exitDoors = leads.flatMap((lead) => {
    const of = exits.get(lead.id);
    const door = of ? byLead.get(of.id) : undefined;
    if (!door) return [];
    const typical = doorTypical(host, [lead]);
    const panelText = deviceField(lead, "panel").trim() || door.door.panelText;
    const landedOnId = landings.get(lead.id) ?? door.door.landedOnId;
    // The exit reader lands its reader alone: the door's lock, contact and REX are its door's (blind test round 2 bug 1).
    const item: JobDoor = { id: lead.id, name: `${door.door.name} Exit`, floor: door.door.floor, lead, members: [lead], typical, wiring: exitReaderWiring(typical?.wiring), panelText, exitOf: door.door.id, ...(landedOnId ? { landedOnId } : {}) };
    return [{ door: item, order: `${door.order}\u0000exit` }];
  });
  return [...doors, ...exitDoors]
    .sort((a, b) => a.door.floor - b.door.floor || a.order.localeCompare(b.order, undefined, { numeric: true }))
    .map((item) => item.door);
}

/** A Device on a door Typical that draws an intercom (TD53, IXG-DM7). */
function isIntercomTypical(host: PanelHost, device: Device): boolean {
  const link = device.typical;
  const typical = link?.kind === "ref" ? findTypical(host.typicals, link.typicalId) : undefined;
  return typical?.kind === "door" && !!typical.wiring?.parts.some((part) => part.kind === "intercom");
}

function distance(a: Device, b: Device): number {
  const p = a.placement;
  const q = b.placement;
  if (p.kind !== "placed" || q.kind !== "placed" || p.sheetId !== q.sheetId) return Number.POSITIVE_INFINITY;
  return Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);
}

/**
 * With no panel on the door's plan: one on its floor, else the nearest floor below (its cables run down,
 * as a Device's closet is the nearest on or below its floor), else the nearest above. It was the job's first
 * panel, so a third-floor door with panels on floors 1 and 2 landed in the MDF (bughunt 13).
 */
function nearestFloorPanel(access: readonly JobPanel[], floor: number): JobPanel | undefined {
  const cost = (panel: JobPanel): number => {
    const step = Math.sign(floor - panel.device.buildingFloor) * floorsApart(floor, panel.device.buildingFloor, access.map((one) => one.device.buildingFloor));
    return step >= 0 ? step * 2 : -step * 2 + 1;
  };
  return [...access].sort((a, b) => cost(a) - cost(b))[0];
}

/** A sealed Verkada controller holds a fixed number of doors; a panel of boards grows a board at a time. */
const SEALED = new Map([VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62].map((board) => [board.model, board.doors]));
// An Axis panel is one A1210 whatever its Model words say ("AXIS A1210", "Sy-A1210G"): one door (catalog AXIS_A1210).
const roomFor = (panel: JobPanel): number => (panel.family === "axis" ? Math.max(AXIS_A1210.doors, AXIS_A1210_GENETEC.doors) : SEALED.get(panel.model.trim().toUpperCase()) ?? Number.POSITIVE_INFINITY);

/** A Verkada intercom door (TD53, TD63): the intercom is the door's own controller, so the door is not licensed twice (EDC's ClickUp jobs). */
export function isIntercomDoor(door: JobDoor): boolean {
  return (door.wiring?.parts.some((part) => part.kind === "intercom" && /verkada|\bTD[56]\d/i.test(`${part.productId} ${part.keyText ?? ""}`)) ?? false) || isCallOnlyIntercom(door) || isSelfRunIntercom(door);
}

/**
 * An intercom that runs its opening by itself, whatever its maker: each wired cable lands on a part of its own
 * Typical (the gate operator's input), and the rest is its network plug, so nothing runs to a panel. D2 and D5's
 * gates (blind test set 9 job 01 bug 1: D2 with its TD53 swapped for a 2N IP Verso took a port on a V100, a second
 * board, and landed EXIT on the reader port, since the rule read the Verkada model and not the wiring).
 */
export function isSelfRunIntercom(door: Pick<JobDoor, "wiring">): boolean {
  const spec = door.wiring;
  if (!spec || !spec.parts.some((part) => part.kind === "intercom")) return false;
  const wired = spec.cables.filter((cable) => cable.conductors.length > 0);
  return wired.length > 0 && wired.every((cable) => !!cable.homePart && spec.parts.some((part) => part.id === cable.homePart));
}

/** Door hardware that lands on a panel's reader port. */
const PORT_PARTS = new Set(["lock", "cardReader", "rex", "doorContact", "exitDevice", "pushButton"]);

/**
 * A call-only intercom on a door Typical: an entrance station whose only cable is its own network plug, with
 * no lock, reader, contact or wires to a panel (Mt Vernon IC-1-01, Type K2: an Aiphone IXG-DM7-HIDA that only
 * calls the apartments). It took a reader port on the MP1502, and the panel grew a fourth MR52 for it.
 */
export function isCallOnlyIntercom(door: Pick<JobDoor, "wiring">): boolean {
  const spec = door.wiring;
  if (!spec || !spec.parts.some((part) => part.kind === "intercom")) return false;
  if (spec.parts.some((part) => PORT_PARTS.has(part.kind))) return false;
  return spec.cables.every((cable) => cable.conductors.length === 0);
}

/** A man-trap door (A10): its interlock run ("IL") lands in its partner's lock loop, so the pair shares a panel. */
const isManTrapDoor = (door: JobDoor): boolean => Boolean(door.wiring?.cables.some((cable) => cable.id === "IL"));

/** A man-trap pair no panel had two free ports for (bughunt 20, Left 3). */
export type SplitManTrap = readonly [JobDoor, JobDoor];

/**
 * The panel each door lands on, by door id. LENS panels take no doors unless named.
 * A door Plot places itself goes to the nearest panel that still has a free port, so a full AC42 hands
 * the next door to the AC42 beside it instead of leaving it on "No free port" (bughunt 19).
 * Man-trap doors Plot places go two by two (in door order, per nearest panel), each pair to the nearest
 * panel with two free ports, so a full panel never splits a pair (bughunt 20). A pair no panel has room
 * for goes into `splits`.
 * A Verkada intercom door takes no port (build.ts buildPanel leaves it off the boards), so it uses up no
 * room here either: counted, two intercom doors filled a four-door AC42 and sent the next door's lock
 * power to a panel in another closet (Kent Place, IC-1-07).
 * A door he sent to a closet by hand (`device set --closet`) lands on a panel in that closet when it has one:
 * its cables went there on the Cable Schedule while the door took a port on the nearest panel, in the closet
 * it had left (Alpine, AC-9 and AC-10: second floor doors wired down to IDF-2). `closetOf` gives a Device's closet id.
 */
/**
 * The panel a door's Panel field names. Tags restart in each building (KAL-632), so "ACP-1-01" is first the
 * door's own building's ACP-1-01, and "Main/ACP-1-01" names the building outright. Undefined when none matches.
 */
export function namedPanel(text: string, door: Device, panels: readonly JobPanel[], buildingOf: (device: Device) => string): JobPanel | undefined {
  const named = text.trim().toLowerCase();
  if (!named) return undefined;
  const cut = named.lastIndexOf("/");
  const place = cut > 0 ? named.slice(0, cut).trim() : "";
  const tag = cut > 0 ? named.slice(cut + 1).trim() : named;
  const hits = panels.filter((item) => item.tag.toLowerCase() === tag && (!place || buildingOf(item.device).toLowerCase() === place));
  const home = buildingOf(door).toLowerCase();
  return hits.find((item) => buildingOf(item.device).toLowerCase() === home) ?? hits[0];
}

/**
 * A panel of boards fills one enclosure at a time (catalog.ts MERCURY_ENCLOSURE_BOARDS): `isBoard` says which panels
 * are Mercury enclosures, `weight` what a door takes of one (a reader door 1, a monitor point or a chained gateway an
 * eighth), `doors` how many reader doors one enclosure holds.
 */
export interface BoardRoom {
  readonly isBoard: (panel: JobPanel) => boolean;
  readonly weight: (door: JobDoor, panel?: JobPanel) => number;
  readonly doors: number;
  /** What one panel of this family holds, when it is not `doors` (an iSTAR kit: 16 readers). */
  readonly doorsOn?: (panel: JobPanel) => number;
}

export function assignDoors(doors: readonly JobDoor[], panels: readonly JobPanel[], buildingOf: (device: Device) => string = () => "", splits: SplitManTrap[] = [], closetOf: (device: Device) => string | null = () => null, locksOf: (gateway: JobDoor) => number = () => 0, boardRoom: BoardRoom | null = null, ownClosetOf: (door: JobDoor) => string | null = () => null): Map<string, JobPanel> {
  const out = new Map<string, JobPanel>();
  const access = panels.filter((panel) => panel.family !== "lens");
  const used = new Map<JobPanel, number>();
  const filled = new Map<JobPanel, number>();
  // Verkada runs a controller with wireless locks in wireless mode: it takes no wired door (KAL-710, gap 1).
  const gatewaysOn = new Map<JobPanel, JobDoor[]>();
  const wiredOn = new Set<JobPanel>();
  const take = (panel: JobPanel, door?: JobDoor) => {
    used.set(panel, (used.get(panel) ?? 0) + 1);
    if (door && boardRoom) filled.set(panel, (filled.get(panel) ?? 0) + boardRoom.weight(door, panel));
    if (door?.gateway) gatewaysOn.set(panel, [...(gatewaysOn.get(panel) ?? []), door]);
    else if (door) wiredOn.add(panel);
  };
  const free = (panel: JobPanel, n = 1) => (used.get(panel) ?? 0) + n <= roomFor(panel);
  const fixedOf = (door: JobDoor): JobPanel | undefined => {
    const landed = door.landedOnId ? panels.find((item) => item.device.id === door.landedOnId) : undefined;
    return landed ?? namedPanel(door.panelText, door.lead, panels, buildingOf);
  };
  /** A Mercury enclosure with no room left for this door (blind test 6 job 02 gap 6: one Trove took nine boards). */
  const boardFull = (panel: JobPanel, door: JobDoor): boolean => !!boardRoom && boardRoom.isBoard(panel) && (filled.get(panel) ?? 0) + boardRoom.weight(door, panel) > (boardRoom.doorsOn?.(panel) ?? boardRoom.doors) + 1e-9;
  // A subpanel enclosure in its controller's own closet: the controller's enclosure fills first, then its subpanels
  // take the doors past its eight boards (blind test 6 job 02 bug 3 and job 03 bug 3: a new ACP beside the full one took
  // the doors nearest it, so the lead kept 6 of 17, and doors named to the full one never moved).
  const groupOf = (item: JobPanel) => closetOf(item.device) ?? (item.room || item.device.id);
  const sameCloset = (sub: JobPanel, head: JobPanel) => sub.controller?.id === head.device.id && groupOf(sub) === groupOf(head) && isWork(sub.device) === isWork(head.device);
  const headOf = (panel: JobPanel): JobPanel | undefined => (panel.controller ? access.find((item) => sameCloset(panel, item)) : undefined);
  // The subpanels fill one at a time, in tag order, each to whole boards before the next: by nearness, two enclosures
  // side by side split 15 and 7 and each bought a single-reader LNL-1300 where 16 and 6 need none (blind test 6 job 02
  // round 3 bug 2; Schneider's Galaxy SEC-H01 to H04 hang one LNL-1300 in all).
  const subOf = (door: JobDoor, head: JobPanel): JobPanel | undefined =>
    access
      .filter((item) => sameCloset(item, head) && boardRoom!.isBoard(item) && !boardFull(item, door) && free(item))
      .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }))[0];
  // A door named to a full iSTAR kit goes to the kit Plot hangs on a blank ACP beside it (withIstarPeers), in tag order:
  // a door added while the closet had one ACP carries that ACP in its Panel field (School 35 SE-300 p12: two 16 door kits side by side in the MDF).
  const istarPeerOf = (door: JobDoor, full: JobPanel): JobPanel | undefined =>
    full.family !== "istar" ? undefined : access
      .filter((item) => item.istarPeer === full.tag && !boardFull(item, door) && free(item))
      .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }))[0];
  // Doors he landed or named take their ports first. One named to a full enclosure whose controller runs a subpanel
  // enclosure in the same closet goes on that subpanel: it still runs on the controller its Panel field names.
  const rerouted = new Map<string, JobPanel>();
  // An iSTAR door's in and out readers stay on one kit: its lock, REX and contact land on the controller that reads the
  // door, so the exit reader does too (School 35 SE-300 p12 and SE-702A p18: each door's IN and OUT readers on one
  // "16 DOOR iSTAR ULTRA SE" kit; Software House runs a door's two readers on one ACM, iSTAR Ultra SE install guide).
  // A door named to a kit with room for one reader only takes its exit reader with it to the next kit in the closet.
  const exitOfLead = new Map(doors.filter((door) => door.exitOf).map((door) => [door.exitOf!, door] as const));
  const placedAt = new Map<string, JobPanel>();
  for (const door of doors) {
    const fixed = fixedOf(door);
    if (!fixed || isIntercomDoor(door)) continue;
    const leadAt = door.exitOf ? placedAt.get(door.exitOf) : undefined;
    const leadFixed = door.exitOf ? doors.find((one) => one.id === door.exitOf) : undefined;
    const follow = leadAt && leadFixed && boardRoom && !door.landedOnId && fixed.family === "istar" && leadAt.family === "istar" && fixedOf(leadFixed) === fixed && leadAt !== fixed && !boardFull(leadAt, door) ? leadAt : undefined;
    const exit = exitOfLead.get(door.id);
    const roomFor2 = (panel: JobPanel) => !!boardRoom && (filled.get(panel) ?? 0) + boardRoom.weight(door, panel) + boardRoom.weight(exit!, panel) <= (boardRoom.doorsOn?.(panel) ?? boardRoom.doors) + 1e-9;
    const pairMoves = !follow && exit && boardRoom && !door.landedOnId && fixed.family === "istar" && fixedOf(exit) === fixed && !exit.landedOnId && !boardFull(fixed, door) && !roomFor2(fixed);
    const pairPeer = pairMoves
      ? access.filter((item) => item.istarPeer === fixed.tag && free(item, 2) && roomFor2(item)).sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }))[0]
      : undefined;
    const sub = follow ?? pairPeer ?? (boardRoom && !door.landedOnId && boardRoom.isBoard(fixed) && boardFull(fixed, door) ? subOf(door, fixed) ?? istarPeerOf(door, fixed) : undefined);
    if (sub) rerouted.set(door.id, sub);
    take(sub ?? fixed, door);
    placedAt.set(door.id, sub ?? fixed);
  }
  const nearOf = (door: JobDoor) => [...access].sort((a, b) => distance(door.lead, a.device) - distance(door.lead, b.device));
  /** The panel Plot would pick with every port free: on the plan by distance, else by building and floor. */
  /** The panels in the closet he sent this door to by hand; none when he sent it nowhere, or the closet has no panel. */
  const sentTo = (door: JobDoor): JobPanel[] => {
    const sent = (door.lead as Partial<Pick<Device, "homeClosetId">>).homeClosetId;
    return sent ? access.filter((item) => closetOf(item.device) === sent) : [];
  };
  /**
   * A controller at a door is that door's own: the door its Location names ("At door CR-1-01", as `panel at-door` writes
   * it), else the door nearest it. Plot lands no other door on it by itself: Worcester NCC's front door, left with no
   * controller, landed on the platform exit's AC12 40 ft away with "No port" (blind test set 11 job 01 bug B1; the bid
   * mounts one A1210 "directly above the door it controls", spec p.6). A door he names to it, a gateway and an exit
   * reader of its own door still go there.
   */
  const doorsByName = new Map(doors.filter((door) => !door.gateway && !door.exitOf).map((door) => [door.name.trim().toLowerCase(), door] as const));
  const owners = new Map<JobPanel, string | null>();
  const ownerOf = (panel: JobPanel): string | null => {
    if (owners.has(panel)) return owners.get(panel)!;
    const named = /\bat\s+(?:the\s+)?door\s+([^,;]+)/i.exec(deviceField(panel.device, "location"))?.[1]?.trim().toLowerCase();
    const near = [...doorsByName.values()].filter((door) => Number.isFinite(distance(door.lead, panel.device))).sort((a, b) => distance(a.lead, panel.device) - distance(b.lead, panel.device))[0];
    const owner = (named ? doorsByName.get(named)?.id : undefined) ?? near?.id ?? null;
    owners.set(panel, owner);
    return owner;
  };
  /**
   * A closet's own panel (device.ts closetDoors) takes the doors of its closet and no other: one ACP dropped in the MDF
   * pulled the second floor's doors down to it, and IDF 1 lost the panel Plot had drawn there (KAL-1008). A door whose
   * closet has no panel then lands on none, and the closet's wall keeps the panel Plot draws for it (closet-access.ts).
   * A lock gateway joins a chain that runs from closet to closet (RS-485), so it reaches any panel.
   */
  const closetPanels = access.some((panel) => panel.device.closetDoors);
  const ownClosets = new Map<string, string | null>();
  const ownOf = (door: JobDoor): string | null => {
    if (!ownClosets.has(door.id)) ownClosets.set(door.id, ownClosetOf(door));
    return ownClosets.get(door.id)!;
  };
  const inReach = (door: JobDoor, panel: JobPanel): boolean => !panel.device.closetDoors || Boolean(door.gateway) || ownOf(door) === null || ownOf(door) === closetOf(panel.device);
  const mayTake = (door: JobDoor, panel: JobPanel): boolean =>
    panelAtDoor(panel.device)
      ? door.gateway || ownerOf(panel) === null || ownerOf(panel) === (door.exitOf ?? door.id)
      : inReach(door, panel);
  const natural = (door: JobDoor): JobPanel | undefined => {
    const open = access.filter((item) => mayTake(door, item));
    const there = sentTo(door).filter((item) => open.includes(item));
    if (there.length > 0) return nearOf(door).find((item) => there.includes(item) && Number.isFinite(distance(door.lead, item.device))) ?? nearestFloorPanel(there, door.floor) ?? there[0];
    // A door goes to a panel in its own closet first, on a job with a closet's own panels (KAL-1008).
    const own = closetPanels && !door.gateway ? ownOf(door) : null;
    const inCloset = own ? open.filter((item) => closetOf(item.device) === own) : [];
    // A controller he typed there fills its own ports before a blank panel beside it takes any (an AC43 sat idle).
    const typed = inCloset.filter((item) => Number.isFinite(roomFor(item)) && free(item));
    const mine = typed.length > 0 ? typed : inCloset;
    if (mine.length > 0) return nearOf(door).find((item) => mine.includes(item) && Number.isFinite(distance(door.lead, item.device))) ?? nearestFloorPanel(mine, door.floor);
    const onPlan = nearOf(door).find((item) => open.includes(item) && Number.isFinite(distance(door.lead, item.device)));
    // A door's cables stay in its building: a panel in the same building first (bughunt 15).
    const home = buildingOf(door.lead).toLowerCase();
    const here = open.filter((item) => buildingOf(item.device).toLowerCase() === home);
    return onPlan ?? (open.length > 0 ? nearestFloorPanel(here.length > 0 ? here : open, door.floor) : undefined);
  };
  /**
   * The door on a full enclosure goes to another enclosure in the same closet that has room, the nearest first; with
   * none, it stays, and the panel check says to add one.
   */
  const closetPeer = (door: JobDoor, panel: JobPanel): JobPanel | undefined => {
    const group = (item: JobPanel) => closetOf(item.device) ?? (item.room || item.device.id);
    return access
      .filter((item) => item !== panel && group(item) === group(panel) && isWork(item.device) === isWork(panel.device) && boardRoom!.isBoard(item) && !boardFull(item, door))
      .sort((a, b) => distance(door.lead, a.device) - distance(door.lead, b.device) || a.tag.localeCompare(b.tag, undefined, { numeric: true }))[0];
  };
  /** The next panel with room for n doors: the natural one, on the plan by distance, else in the same closet room on any floor. */
  const roomy = (door: JobDoor, panel: JobPanel, n: number): JobPanel | undefined =>
    free(panel, n) ? panel
      : sentTo(door).find((item) => free(item, n))
        ?? nearOf(door).filter((item) => mayTake(door, item) && Number.isFinite(distance(door.lead, item.device))).find((item) => free(item, n))
        ?? access.find((item) => item !== panel && item.room && item.room === panel.room && inReach(door, item) && free(item, n));
  // Man-trap pairs first, so the two halves find two ports side by side.
  const auto = doors.filter((door) => !door.panelText && !door.landedOnId);
  const traps = new Map<JobPanel, JobDoor[]>();
  for (const door of auto.filter(isManTrapDoor)) {
    const panel = natural(door);
    if (panel && !isWork(door.lead) && isWork(panel.device)) continue;
    if (panel) traps.set(panel, [...(traps.get(panel) ?? []), door]);
  }
  for (const [panel, list] of traps) {
    const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (let i = 0; i + 1 < sorted.length; i += 2) {
      const pair = [sorted[i]!, sorted[i + 1]!] as const;
      const spot = roomy(pair[0], panel, 2);
      if (!spot) {
        splits.push(pair);
        continue;
      }
      for (const door of pair) {
        take(spot, door);
        out.set(door.id, spot);
      }
    }
  }
  // An exit reader goes on its door's panel: Verkada reads the in and out readers of one door on one controller (Guardian,
  // hub job 137 gap 1: CR-1-01 on ACP-1-04 and its exit reader CR-1-12 on ACP-1-03). A door Plot places with an exit
  // reader Plot places looks for a panel with two free ports, as a man-trap pair does.
  const exitFor = new Map(doors.filter((door) => door.exitOf && auto.includes(door)).map((door) => [door.exitOf!, door] as const));
  /**
   * Verkada's own rules for its controllers in one closet (KAL-710, Hoboken Jackson St gap 1): a controller with
   * wireless locks on it runs in wireless mode and takes no wired door ("Wired and wireless locks cannot share the
   * same controller", Verkada Wireless Lock FAQ; "While in Schlage mode, the ACU cannot control traditional wired
   * doors", ENGAGE Wireless Lock Online Integration). A WH32 hub lands on an AC12 only ("The AL54 is exclusively
   * compatible with the AC12 controller"); a PIM or GWE on an AC12, AC41 or AC42. One controller takes 4 hubs and
   * 16 wireless locks. A gateway fills a controller that already has hubs while those numbers allow, then an AC12,
   * so EDC's "3 WH32 on 2 AC12" lands 2 and 1; a wired door then takes a controller with no hubs.
   * Undefined: no such pick (a Mercury panel, a door he named, no peer with room), and the old rules stand.
   */
  function verkadaPick(door: JobDoor, natural: JobPanel): JobPanel | undefined {
    const sealed = (panel: JobPanel) => (panel.family === "verkada" || familyOfModel(panel.model) === "verkada") && SEALED.has(panel.model.trim().toUpperCase());
    if (!sealed(natural)) return undefined;
    const group = (panel: JobPanel) => closetOf(panel.device) ?? (panel.room || panel.device.id);
    const peers = access.filter((panel) => sealed(panel) && group(panel) === group(natural) && isWork(panel.device) === isWork(natural.device));
    const far = (panel: JobPanel) => distance(door.lead, panel.device);
    const model = (panel: JobPanel) => panel.model.trim().toUpperCase();
    if (door.gateway) {
      const line = gatewayProductOf(door.wiring)?.line;
      const mine = locksOf(door);
      const fits = peers.filter((panel) => {
        const on = gatewaysOn.get(panel) ?? [];
        const locks = on.reduce((sum, one) => sum + locksOf(one), 0);
        return (line === "vlink" ? model(panel) === "AC12" : VERKADA_WIRELESS.test(model(panel))) && !wiredOn.has(panel) && on.length < VERKADA_GATEWAYS && locks + mine <= VERKADA_WIRELESS_LOCKS;
      });
      const rank = (panel: JobPanel) => ((gatewaysOn.get(panel)?.length ?? 0) > 0 ? 0 : model(panel) === "AC12" ? 1 : 2);
      return fits.sort((a, b) => rank(a) - rank(b) || far(a) - far(b))[0];
    }
    if (!gatewaysOn.has(natural) && free(natural)) return undefined;
    return peers.filter((panel) => !gatewaysOn.has(panel) && free(panel)).sort((a, b) => far(a) - far(b))[0];
  }
  // Gateways choose first, so the controllers that take hubs are known before the wired doors fill the rest.
  const turns = byRegret(doors, auto, exitFor, access, closetOf);
  for (const door of [...turns.filter((one) => one.gateway), ...turns.filter((one) => !one.gateway)]) {
    if (out.has(door.id)) continue;
    const named = door.panelText.toLowerCase();
    let panel = rerouted.get(door.id) ?? fixedOf(door);
    const ownDoor = door.exitOf ? out.get(door.exitOf) : undefined;
    if (!panel && !named && ownDoor && free(ownDoor) && !(ownDoor.family === "istar" && boardFull(ownDoor, door))) {
      take(ownDoor, door);
      out.set(door.id, ownDoor);
      continue;
    }
    const exit = exitFor.get(door.id);
    if (!panel && !named && exit && !isIntercomDoor(door)) {
      const near = natural(door);
      if (near && !(!isWork(door.lead) && isWork(near.device))) {
        const first = roomy(door, near, 2) ?? (free(near) ? near : roomy(door, near, 1) ?? near);
        // A full iSTAR kit sends the door and its exit reader together to the next kit in the closet (withIstarPeers).
        // Room for both: the lead and its exit reader, two readers.
        const roomFor2 = (panel: JobPanel) => (filled.get(panel) ?? 0) + boardRoom!.weight(door, panel) + boardRoom!.weight(exit, panel) <= (boardRoom!.doorsOn?.(panel) ?? boardRoom!.doors) + 1e-9;
        const spot = first.family === "istar" && boardRoom && !roomFor2(first) ? access.filter((item) => item !== first && item.family === "istar" && groupOf(item) === groupOf(first) && isWork(item.device) === isWork(first.device) && roomFor2(item)).sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }))[0] ?? closetPeer(door, first) ?? first : first;
        take(spot, door);
        out.set(door.id, spot);
        if (free(spot) && !(spot.family === "istar" && boardFull(spot, exit))) {
          take(spot, exit);
          out.set(exit.id, spot);
        }
        continue;
      }
    }
    if (!panel && !named) {
      panel = natural(door);
      // An existing door stays on its old controller: it takes no port on a new panel unless he lands or names it there
      // (Whippany Actuation, hub job 95: five existing doors filled the new AC43, so the one new door could not land).
      if (panel && !isWork(door.lead) && isWork(panel.device)) continue;
      if (panel && !isIntercomDoor(door)) {
        const verkada = verkadaPick(door, panel);
        const head = boardRoom && boardRoom.isBoard(panel) ? headOf(panel) : undefined;
        // The controller's own subpanels in its closet, filled in turn (subOf), before any other enclosure there.
        const lead = head ?? (boardRoom && boardRoom.isBoard(panel) ? panel : undefined);
        const turn = lead && (head || boardFull(panel, door)) ? subOf(door, lead) : undefined;
        if (verkada) panel = verkada;
        else if (head && boardRoom!.isBoard(head) && free(head) && !boardFull(head, door)) panel = head;
        else if (turn) panel = turn;
        else if (!free(panel)) panel = roomy(door, panel, 1) ?? panel;
        else if (boardFull(panel, door)) panel = closetPeer(door, panel) ?? panel;
        take(panel, door);
      }
    }
    if (panel) out.set(door.id, panel);
  }
  return out;
}

/**
 * The order Plot lands its own doors in when a closet runs out of ports (Mt Holly, KAL-699 gap 5): the door that would
 * go farthest out of its way to the next closet takes its nearest panel first, and the doors about as near to two
 * closets spill. In list order, Holbein's first 12 doors by tag filled Trove Location 1's two AC42s and pushed four
 * from across the building to Location 2. Doors he landed or named, exit readers and their doors, man-trap doors and
 * intercoms keep their places in the list; the rest take turns among their own places.
 */
function byRegret(doors: readonly JobDoor[], auto: readonly JobDoor[], exitFor: ReadonlyMap<string, JobDoor>, access: readonly JobPanel[], closetOf: (device: Device) => string | null): JobDoor[] {
  const plain = new Set(auto.filter((door) => !door.exitOf && !exitFor.has(door.id) && !isManTrapDoor(door) && !isIntercomDoor(door)));
  if (plain.size < 2) return [...doors];
  // Once a panel, not once a panel for every door.
  const groups = access.map((panel) => ({ panel, group: closetOf(panel.device) ?? (panel.room || panel.device.id) }));
  const regret = (door: JobDoor): number => {
    if ((door.lead as Partial<Pick<Device, "homeClosetId">>).homeClosetId) return Number.POSITIVE_INFINITY;
    const near = groups.map(({ panel, group }) => ({ group, d: distance(door.lead, panel.device) })).filter((one) => Number.isFinite(one.d)).sort((a, b) => a.d - b.d);
    if (near.length === 0) return Number.POSITIVE_INFINITY;
    const next = near.find((one) => one.group !== near[0]!.group);
    return next ? next.d - near[0]!.d : Number.POSITIVE_INFINITY;
  };
  const keys = new Map([...plain].map((door) => [door.id, regret(door)] as const));
  const turns = doors.filter((door) => plain.has(door)).map((door, at) => ({ door, at })).sort((a, b) => keys.get(b.door.id)! - keys.get(a.door.id)! || a.at - b.at).map((one) => one.door);
  let next = 0;
  return doors.map((door) => (plain.has(door) ? turns[next++]! : door));
}
