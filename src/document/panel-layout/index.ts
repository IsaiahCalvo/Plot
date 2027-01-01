import { jobKey, sameJob } from "../job-key.ts";
import { sectionsBarNotesPlace } from "../notes-place.ts";
import { plainJob, sharedOverItems } from "../set-schedules/device-reads.ts";
import { busRouteOrder } from "./bus-route.ts";
import { CHAIN_REACH_FT, hubGroupsByPlace } from "./hub-groups.ts";
import { planScaleOf } from "../pathways.ts";
import { estimateFeet } from "../set-schedules/route-estimate.ts";
import { deviceField, type Device } from "../device.ts";
import { homeClosetOf, ownClosetOf } from "../links/closets.ts";
import { setDoorLandingCloset } from "../closet-homes.ts";
import { tiesFireAlarm } from "../fire-alarm-tie.ts";
import { manTrapPartners } from "../set-schedules/man-trap.ts";
import { panelModelHint } from "./model-hint.ts";
import { outputWords } from "./names.ts";
import { buildPanel, familyOfDoors, isButtonPoint, isMonitorDoor, MR16IN_INPUTS, portText, type PanelBuild } from "./build.ts";
import { AMAG_ELEV, AMAG_ELEV_CABS, AMAG_OC48, FAMILY_WORDS as FAMILY_WORDS_OF, ISTAR_READERS, MERCURY_ENCLOSURE_BOARDS } from "./catalog.ts";
import { elevatorClosetPanel, elevatorFloorPart } from "./elevator-boxes.ts";
import { shareHubClosetSupply, withGatewaySupplies, withHubClosetSupply } from "./gateway-supply.ts";
import { checkPanel, type PanelFinding } from "./check.ts";
import { assignDoors, type BoardRoom, jobDoors, jobPanels, pickedFamily, withIstarPeers, sheetBuildingOf, type JobDoor, type JobPanel, type PanelHost, type SplitManTrap } from "./doors.ts";
import { gatewayForLine, gatewayModel, gatewayProductOf, hasGateway, isStandaloneLock, isWirelessDoor, jobGateways, lockLineOf, MERCURY_GATEWAYS, pairLocks, VERKADA_GATEWAYS } from "./wireless.ts";
import { boardByModel, handFor, panelAddedKey, panelHands } from "./hand.ts";
import type { Board } from "./catalog.ts";
import { isExisting, isOffJob, isWork } from "../device-status.ts";
import { closetNameIn, closetPlanOf } from "../closets.ts";
import { cliWord } from "../cli-word.ts";
import { noPanelDoor } from "../gear-model/closet-access.ts";
import { doorRoleOf } from "../door-schedule.ts";
import { deviceTypical } from "../view-cone-resolve.ts";
import { issuedPorts } from "../issued-ports.ts";

/**
 * Panel layouts (Schneider Section H), generated from the job: every ACP
 * Device, the doors that land on it, its boards, supplies and batteries, the
 * power budget and the panel-side circuit findings. Panels with the same
 * parts share one Panel Type (A, B, C), printed once with a "typical for"
 * list of every enclosure it covers.
 */

export type { PanelBuild, Landing, PlacedBoard, PlacedSupply, WirelessLock } from "./build.ts";
export type { PanelFinding } from "./check.ts";
export type { JobDoor, JobPanel, PanelHost } from "./doors.ts";
export { powerBudget, mAText, type BudgetRow, type Load } from "./budget.ts";
export { FAMILY_WORDS, type PanelFamily } from "./catalog.ts";

/** The family words a panel's page and list print: a Mercury panel of Lenel boards reads as Lenel OnGuard. */
export function familyWordsOf(build: Pick<PanelBuild, "family" | "boards"> & Partial<Pick<PanelBuild, "supplies">>): string {
  const words = FAMILY_WORDS_OF[build.family];
  const named = build.family === "mercury" && build.boards.some((board) => board.product.maker === "Lenel") ? words.replace(/^Mercury/, "Lenel OnGuard") : words;
  // LifeSafety Power picked in place of Altronix (plot panel set --power lifesafety) says so.
  return build.supplies?.some((supply) => supply.product.maker === "LifeSafety Power") && !build.supplies.some((supply) => supply.product.maker === "Altronix") ? named.replace(/with Altronix power$/, "with LifeSafety Power") : named;
}

export interface PanelType {
  /** A, B, C. */
  readonly letter: string;
  /** Every enclosure of this type; the first is the one the sheet draws. */
  readonly builds: readonly PanelBuild[];
}

export interface PanelJob {
  readonly builds: readonly PanelBuild[];
  readonly types: readonly PanelType[];
  readonly findings: readonly PanelFinding[];
  readonly doors: readonly JobDoor[];
  /** Wireless lock gateways (M4): each lands on a panel's reader port. */
  readonly gateways: readonly JobDoor[];
  /**
   * Panels marked Existing to remain, with the doors that land on them. Plot
   * does not know an existing panel's boards, so it builds none: no Panel
   * Type, no H Sheet, no wall boxes, no parts. Its doors read "existing
   * panel, field verify the port" (River Edge gap 2).
   */
  readonly existing: readonly ExistingPanel[];
  /** Wireless locks on a gateway that is its own controller (PIM400-1501): no panel, no port. */
  readonly ownGateway?: readonly { readonly door: JobDoor; readonly gateway: JobDoor }[];
}

export interface ExistingPanel {
  readonly panel: JobPanel;
  readonly doors: readonly JobDoor[];
  /**
   * New boards he hangs on this panel's bus (panel board --add MR52): this job's doors land on them, and they
   * are bought. Manchester Phase 3 puts two new MR52s on the existing LP1502 (hub, 2026-11-12).
   */
  readonly added: readonly Board[];
}

/** The existing panel a door lands on, or null. */
export function existingPanelOf(job: PanelJob, doorOrDeviceId: string): ExistingPanel | null {
  return job.existing.find((item) => item.doors.some((door) => door.id === doorOrDeviceId || door.members.some((member) => member.id === doorOrDeviceId))) ?? null;
}

/**
 * Same family, enclosure, boards, supplies and batteries: same Panel Type. A one-door controller's page is
 * its one door's wiring, so two of them share a Type only when their doors share a Typical: a strike door and
 * a maglock door on two AC12s printed one "Typical for ACP-1-01, ACP-1-02" page with the strike's terminations
 * (St Leos H01, look pass 12). A panel of several doors keeps its Type by parts, as before.
 */
export function partsSignature(build: PanelBuild): string {
  const oneDoor = build.landings.length === 1 && build.boards.length <= 1 ? (build.landings[0]!.door.typical?.id ?? "") : "";
  return [
    oneDoor,
    build.family,
    build.enclosure?.model ?? "",
    build.boards.map((b) => `${b.product.model}@${b.where}`).join(","),
    build.supplies.map((s) => s.product.model).join(","),
    build.batteries.map((b) => b.model || `${b.volts}V${b.ah}Ah`).join(","),
    build.pinSig ?? "",
    // A subpanel enclosure's page names its controller, and a controller's page names its subpanels.
    build.controller ? `on:${build.controller.tag}` : "",
    (build.subpanels ?? []).map((one) => one.tag).join(","),
  ].join("|");
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/**
 * Whether a door belongs to one access system. A Schlage wireless lock on a PIM (C2) wires only its PIM,
 * which lands on a Verkada AC41 or a Mercury board alike (wireless-lock-vape.md), so it is never on the
 * wrong panel; familyOfDoors would call it Mercury (UI audit 17).
 */
function namesSystem(door: Parameters<typeof familyOfDoors>[0][number]): boolean {
  if (isButtonPoint(door)) return false;
  return !(door.wiring?.parts ?? []).some((part) => /\bPIM\d/i.test(part.productId));
}

/**
 * The hardware a system's doors wire to. i-PRO MonitorCast boards (MC-MP1502, MC-MR52) are Mercury boards
 * under i-PRO part numbers, so a Mercury Typical on a MonitorCast panel is one system (South Amboy, Nov 9 audit).
 */
function boardFamily(family: string): string {
  return family === "ipro" ? "mercury" : family;
}

/**
 * A door's Typical fits the panel's boards. The plain door Typicals (A1, A46 to B11, G1, T1) name no maker, so
 * familyOfDoors calls them Mercury, yet they are dry-relay doors: Schneider's 550 Madison AMAG set lands the same
 * cables on its M2150 boards (SEC-J01 to J05, p. 43 to 47: L1 to the card reader, L2 to the request-to-exit, L3 to
 * the door contact, E1 to the lock power supply), and terminals.ts prints the M2150's own port words for them. So
 * one on an AMAG panel is one system, and on an iSTAR panel. A Verkada or Brivo door on an AMAG panel, or the other way, still is not.
 */
function fitsBoards(doorFamily: string, panelFamily: string): boolean {
  // An iSTAR ACM section takes the same reader, contact, REX and lock relay cables (terminals.ts istar): one system too.
  // So does an HID VertX V100: Wiegand reader port, door monitor and REX inputs, dry strike relay (terminals.ts vertx).
  // And an AXIS A1210: OSDP or Wiegand reader port, DPS and REX inputs, an I/O input and a relay set dry by jumper (AXIS A12
  // electrical wiring drawings, 519201: "Dry contact" jumper on RELAY NC COM NO). A third-party station's release (A41's
  // E1) lands on its I/O input, as on a Mercury input (blind test set 11 job 01 item 2).
  return boardFamily(doorFamily) === boardFamily(panelFamily) || (doorFamily === "mercury" && (panelFamily === "amag" || panelFamily === "istar" || panelFamily === "vertx" || panelFamily === "axis"));
}

const SYSTEM_WORDS: Record<string, string> ={ verkada: "Verkada", mercury: "Mercury", amag: "AMAG", ipro: "i-PRO", lens: "LENS", brivo: "Brivo", istar: "Software House iSTAR", vertx: "HID VertX", axis: "Axis" };

function typeLetter(index: number): string {
  return index < 26 ? LETTERS[index]! : `${LETTERS[Math.floor(index / 26) - 1]}${LETTERS[index % 26]}`;
}

/** The family an existing panel's new boards come from: its Model's, or its doors' Typicals'. */
export function existingFamily(panel: JobPanel, doors: readonly JobDoor[]) {
  return panel.family ?? pickedFamily(panel, familyOfDoors(doors));
}

function addedToExisting(panel: JobPanel, doors: readonly JobDoor[], models: readonly string[]): Board[] {
  const family = existingFamily(panel, doors);
  return models.flatMap((model) => boardByModel(family, model) ?? []);
}

/** The job beside its Devices and Typicals: a setting left out of a list written by hand kept the old layout. */
function layoutRest(host: PanelHost): unknown[] {
  const key = jobKey(host);
  for (const name of ["devices", "typicals"] as const) {
    const at = key.indexOf(name);
    if (at >= 0 && key[at + 1] === host[name]) key.splice(at, 2);
  }
  const pages = key.indexOf("sections");
  if (pages >= 0 && key[pages + 1] === host.sections) key[pages + 1] = sectionsBarNotesPlace(host.sections);
  return key;
}

/** The layout as plain data: its findings ready but for the circuit checks (`panelJob`). */
type PanelParts = Omit<PanelJob, "findings"> & { readonly said: readonly PanelFinding[] };
let cache: { key: readonly unknown[]; parts: PanelParts } | null = null;
const sharedParts = sharedOverItems(panelParts, layoutRest);
const jobs = new WeakMap<PanelParts, PanelJob>();

export function panelJob(watched: PanelHost): PanelJob {
  const host = plainJob(watched);
  const parts = sharedParts(host);
  let job = jobs.get(parts);
  if (!job) {
    const { said, ...rest } = parts;
    let findings: readonly PanelFinding[] | null = null;
    job = {
      ...rest,
      // The circuit checks are the slow part, and only Issue and the right panel read them:
      // run them on first read, so a plain edit that only re-titles the H Sheets stays fast.
      get findings() {
        return (findings ??= [...said, ...rest.builds.flatMap((build) => checkPanel(build, rest.builds).map((finding) => ({ ...finding, panelId: build.panel.device.id })))]);
      },
    };
    jobs.set(parts, job);
  }
  return job;
}

function panelParts(host: PanelHost): PanelParts {
  const key = [host.devices, host.typicals, ...layoutRest(host)];
  const kept = () => (cache && sameJob(cache.key, key) ? cache.parts : null);
  const known = kept();
  if (known) return known;
  // The job's closets first: working them out can ask for this very panel job on the way.
  if (!landingBusy) {
    closetPlanOf(host as never);
    const made = kept();
    if (made) return made;
  }
  // Asked for each door beside each panel, and the answer is the panel's alone: with 1,500 Devices, 0.3 s each time (KAL-1016).
  const closetsKnown = new Map<Device, string | null>();
  const closetOf = (device: Device): string | null => {
    let known = closetsKnown.get(device);
    if (known === undefined) closetsKnown.set(device, (known = panelCloset(host, device)));
    return known;
  };
  // A panel or door marked Remove or Future (a later phase) comes off the head end: no port, no power (device-status.ts).
  // An existing door stays on its panel: the supply still feeds it (ruling 2026-10-07).
  // A blank-Model ACP beside an iSTAR panel is another iSTAR kit (doors.ts withIstarPeers).
  const panels = withIstarPeers(jobPanels(host).filter((panel) => !isOffJob(panel.device)), closetOf);
  // A door with no Typical and nothing on it (no reader, contact, button or lock) has no hardware yet: no port, no
  // power and no license until it has one; Issue names it (blind test 01: three fire doors placed as a bare D took
  // ports, load and licenses, 9 doors for 6 real). A door with a contact beside it is a monitored door and keeps its port.
  const bare = (door: JobDoor) => door.members.length === 1 && doorRoleOf(host.stencil, door.lead) === "door" && door.lead.typical?.kind !== "tbd" && !deviceTypical(host as never, door.lead);
  const doors = jobDoors(host).filter((door) => !isOffJob(door.lead) && !bare(door));
  // A wireless lock (C1) lands by radio on its gateway; the gateway (M4) takes the reader port (audit 3 C1).
  // A lock that stands alone wants no gateway and no port: it reaches no panel at all (Mt Vernon gap 2).
  const standalone = doors.filter((door) => isWirelessDoor(door) && isStandaloneLock(door.wiring));
  const locks = doors.filter((door) => isWirelessDoor(door) && !standalone.includes(door));
  const gateways = jobGateways(host);
  // A PIM400-1501 is its own controller on the network: its locks pair with it, and it takes no panel port.
  const ownControllers = gateways.filter((g) => gatewayProductOf(g.wiring)?.ownController);
  const ported = [...doors.filter((door) => !locks.includes(door) && !standalone.includes(door)), ...gateways.filter((g) => !ownControllers.includes(g))];
  const buildingOf = sheetBuildingOf(host);
  const splits: SplitManTrap[] = [];
  const paired = pairLocks(locks, gateways, host.sections.flatMap((section) => section.sheets));
  const served = new Map<string, number>();
  for (const gateway of paired.values()) served.set(gateway.id, (served.get(gateway.id) ?? 0) + 1);
  // A Mercury enclosure holds eight reader boards; past that, doors fill the next enclosure in the closet (catalog.ts).
  const doorsFamily = ported.length > 0 ? familyOfDoors(ported) : null;
  // An iSTAR kit carries 16 readers (USTAR016-SE); past that, doors take the next kit in the closet (withIstarPeers).
  // Its door alarms and monitor points land on I/8 and R/8 modules, not on reader ports.
  const boardRoom: BoardRoom = {
    isBoard: (panel) => {
      const family = panel.family ?? (doorsFamily ? pickedFamily(panel, doorsFamily) : null);
      return family === "mercury" || family === "ipro" || family === "istar";
    },
    weight: (door, panel) => (panel?.family === "istar" ? (isMonitorDoor(door) ? 0 : 1) : door.gateway || hasGateway(door.wiring) || isMonitorDoor(door) ? 1 / MR16IN_INPUTS * 2 : 1),
    doors: MERCURY_ENCLOSURE_BOARDS * 2,
    doorsOn: (panel) => (panel.family === "istar" ? ISTAR_READERS : MERCURY_ENCLOSURE_BOARDS * 2),
  };
  const landed = assignDoors(ported, panels, buildingOf, splits, closetOf, (gateway) => served.get(gateway.id) ?? 0, boardRoom, (door) => ownClosetOf(host as never, door.lead));
  // His hand changes to each panel (slice 11): ports, supply models, boards hidden or added.
  const hands = panelHands(host);
  // The ports the set last went out with: each door keeps its own while it can (bughunt 38).
  const issued = issuedPorts(host as Parameters<typeof issuedPorts>[0]);
  // An existing panel keeps its doors (they land on it), but Plot builds nothing for it (River Edge gap 2).
  const existing: ExistingPanel[] = panels.filter((panel) => isExisting(panel.device)).map((panel) => ({
    panel,
    doors: ported.filter((door) => landed.get(door.id) === panel),
    added: addedToExisting(panel, ported.filter((door) => landed.get(door.id) === panel), hands.get(panel.device.id)?.added ?? []),
  }));
  // A panel with no doors yet keeps the maker of the job's doors: an empty second ACP in a Verkada job turned into a
  // Mercury LP1502 with two Altronix supplies (blind test 01 round 4, bug 2).
  const jobFamily = ported.length > 0 ? familyOfDoors(ported) : null;
  const ownFamily = (panel: JobPanel): JobPanel => (panel.family || !jobFamily || ported.some((door) => landed.get(door.id) === panel) ? panel : { ...panel, family: pickedFamily(panel, jobFamily) });
  const builds = shareHubClosetSupply(panels.filter((panel) => !isExisting(panel.device)).map((panel) => withFireTie(host, withHubClosetSupply(withGatewaySupplies(
    buildPanel(
      ownFamily(panel),
      ported.filter((door) => landed.get(door.id) === panel),
      locks.flatMap((door) => {
        const gateway = paired.get(door.id);
        return gateway && landed.get(gateway.id) === panel ? [{ door, gateway }] : [];
      }),
      handFor(hands, panel.device.id),
      issued,
      (pims) => busRouteOrder(panel.device, pims, host.sections.flatMap((section) => section.sheets)) ?? pims,
    )))),
  ));
  // Each controller learns the subpanel enclosures on its RS-485, for its page's notes.
  // The subpanels' addresses go on after the controller's own MR52s, so none repeats on the one bus.
  const addressed = (build: PanelBuild) => build.boards.filter((b) => b.product.addressSwitches).length;
  for (let i = 0; i < builds.length; i += 1) {
    const head = builds[i]!;
    const subs = builds.filter((one) => one.controller?.tag === head.panel.tag);
    if (subs.length === 0) continue;
    builds[i] = { ...head, subpanels: subs.map((one) => ({ tag: one.panel.tag, room: one.panel.room })) };
    let next = addressed(head);
    for (const one of subs) {
      const at = builds.indexOf(one);
      builds[at] = { ...one, addressFrom: next };
      next += addressed(one);
    }
  }
  // An AMAG panel's G1 cabs take AMAG's elevator controller for their floor relays, one for up to four cabs (catalog.ts
  // AMAG_ELEV). With none, 550 Madison's three cabs took three OC4/8 boards by hand (blind test 6 job 04 round 3 gap 6),
  // where Schneider's set hangs M2150-ELEV panels in the machine rooms.
  // The panels of one closet share them: the cabs on two panels in the MDF need one controller, not two.
  const cabRooms = new Map<string, { first: number; cabs: number }>();
  builds.forEach((build, at) => {
    if (build.family !== "amag") return;
    const cabs = build.landings.filter((landing) => landing.door.wiring?.parts.some((part) => part.id === "EIP")).length;
    if (cabs === 0) return;
    const room = build.panel.room.trim().toLowerCase() || build.panel.device.id;
    const was = cabRooms.get(room);
    cabRooms.set(room, { first: was?.first ?? at, cabs: (was?.cabs ?? 0) + cabs });
  });
  for (const { first, cabs } of cabRooms.values()) builds[first] = { ...builds[first]!, elevators: Array.from({ length: Math.ceil(cabs / AMAG_ELEV_CABS) }, () => AMAG_ELEV) };
  // Each one is its own enclosure with its own tag, numbered on its floor: ACP-ELEV-38-01 and -38-02 in one EMR, as
  // Schneider's 550 Madison wall layouts name them (SEC-G01 to G04). His room for them rides along (elevator-boxes.ts).
  const elevatorNumbers = new Map<string, number>();
  builds.forEach((build, at) => {
    if (!build.elevators?.length) return;
    // Hung in another closet, they take that closet's floor, as its own panel's tag reads: Schneider's EMR 38-04 boxes
    // are ACP-ELEV-38-01 and -38-02 beside ACP-38-01 (SEC-G04 p.25), not the cabs' home panel's (job 04 round 5 rough 2).
    const there = elevatorClosetPanel(host, builds, hands.get(build.panel.device.id)?.elevatorRoom);
    const floor = elevatorFloorPart((there ?? build).panel.tag);
    const tags = build.elevators.map(() => {
      const next = (elevatorNumbers.get(floor) ?? 0) + 1;
      elevatorNumbers.set(floor, next);
      return `ACP-ELEV-${floor}${String(next).padStart(2, "0")}`;
    });
    const room = hands.get(build.panel.device.id)?.elevatorRoom;
    builds[at] = { ...build, elevatorTags: tags, ...(room ? { elevatorRoom: room } : {}) };
  });
  // A board with more hubs on its bus than Verkada allows: the panel check names how to split them by where they hang,
  // not by tag (hub-groups.ts; blind test 5 job 02 round 7).
  const sheetsAll = host.sections.flatMap((section) => section.sheets);
  for (let i = 0; i < builds.length; i += 1) {
    const build = builds[i]!;
    if (build.family !== "verkada" || build.boards.length !== 1) continue;
    const bus = build.landings.filter((l) => l.pimBus !== undefined && l.board === build.boards[0]);
    if (bus.length <= VERKADA_GATEWAYS || !bus.every((l) => l.door.gateway)) continue;
    const at = build.panel.device.placement;
    const sheet = at.kind === "placed" ? sheetsAll.find((one) => one.id === at.sheetId) : undefined;
    const scale = sheet ? planScaleOf(sheet) : null;
    const feet = scale && Number.isFinite(scale) && scale > 0 ? (inches: number) => estimateFeet(inches / scale / 12) : undefined;
    const split = hubGroupsByPlace(build.panel.device, [...bus].sort((a, b) => a.pimBus! - b.pimBus!).map((l) => l.door), sheetsAll, VERKADA_GATEWAYS, undefined, feet, feet ? CHAIN_REACH_FT : undefined);
    if (split) builds[i] = { ...build, hubGroups: split.groups.map((group) => group.map((door) => door.name)) };
  }
  const groups = new Map<string, PanelBuild[]>();
  // A spare iSTAR ACP with no doors buys nothing, so it takes no panel type and no page (build.ts spareKit).
  for (const build of builds.filter((one) => !one.spare)) {
    const sig = partsSignature(build);
    groups.set(sig, [...(groups.get(sig) ?? []), build]);
  }
  const types = [...groups.values()].map((list, index) => ({ letter: typeLetter(index), builds: list }));
  // A Panel field that names no ACP lands the door nowhere: say so, never drop it quietly.
  const lost: PanelFinding[] = ported
    .filter((door) => door.panelText && !landed.has(door.id))
    .map((door) => ({ panel: door.panelText, door: door.name, kind: "port", text: `No panel: ${door.lead.name}'s Panel field says ${door.panelText}, and no ACP has that tag. Fix the tag, or clear the field to use the nearest ACP.` }));
  // Doors whose own closet has no panel, on a job whose panels each keep to their closet (KAL-1008): one line per closet.
  const unserved = new Map<string, JobDoor[]>();
  if (panels.length > 0) {
    for (const door of ported) {
      if (landed.has(door.id) || door.panelText || door.landedOnId || !isWork(door.lead) || noPanelDoor(door)) continue;
      const closet = ownClosetOf(host as never, door.lead);
      if (closet) unserved.set(closet, [...(unserved.get(closet) ?? []), door]);
    }
  }
  const noPanel: PanelFinding[] = [...unserved].map(([closetId, list]) => {
    const at = (host.closets ?? []).find((one) => one.id === closetId);
    const closet = at ? closetNameIn(at, host.closets ?? []) : "their closet";
    const names = list.length <= 6 ? list.map((door) => door.name).join(", ") : `${list.slice(0, 5).map((door) => door.name).join(", ")} and ${list.length - 5} more`;
    const one = list.length === 1;
    const near = panels.find((item) => isWork(item.device) && item.device.closetDoors);
    return { panel: "", door: list[0]!.name, deviceId: list[0]!.lead.id, kind: "port", text: `No panel: ${list.length} door${one ? "" : "s"} (${names}) run${one ? "s" : ""} to ${closet}, which has no access panel. Drop an ACP there (plot panel place <job> ${cliWord(closet)})${near ? `, or let ${near.tag} take every closet's doors (plot panel set <job> ${near.tag} --doors any)` : ""}.` };
  });
  // A door in one building on a panel in another: its lock and reader cables would cross the site (bughunt 15).
  const away: PanelFinding[] = ported.flatMap((door) => {
    const panel = landed.get(door.id);
    const here = buildingOf(door.lead);
    const there = panel ? buildingOf(panel.device) : "";
    if (!panel || !here || !there || here.toLowerCase() === there.toLowerCase()) return [];
    // Say what to do for this building: name its panels, or say it has none and how to add one (bughunt 16).
    const home = panels.filter((item) => buildingOf(item.device).toLowerCase() === here.toLowerCase()).map((item) => item.tag);
    const fix = home.length > 0
      ? `Type ${home.length === 1 ? home[0] : `${home.slice(0, -1).join(", ")} or ${home[home.length - 1]}`} in its Panel field to land it in ${here}.`
      : `${here} has no panel. Drop an ACP on one of its plans, and its doors land on it.`;
    return [{ panel: panel.tag, panelId: panel.device.id, door: door.name, kind: "landing", text: `Other building: ${door.lead.name} is in ${here}, but it lands on ${panel.tag} in ${there}. Its door cables would run between buildings. ${fix}` }];
  });
  // One panel runs one system: Mercury doors on a Verkada panel (or the other way) get no wiring that
  // works. Deleting the second floor's Verkada panel sent seven Verkada doors onto the Mercury panel, which
  // turned Verkada and took all twelve Mercury doors with it, with no word (bughunt 15).
  const mixed: PanelFinding[] = builds.flatMap((build) => {
    if (build.family === "lens") return [];
    const oddDoors = build.landings.map((l) => l.door).filter((door) => door.wiring && !door.gateway && namesSystem(door) && !fitsBoards(familyOfDoors([door]), build.family));
    if (oddDoors.length === 0) return [];
    const odd = oddDoors.map((door) => door.name);
    const first = familyOfDoors([oddDoors[0]!]);
    const names = odd.length <= 3 ? odd.join(", ") : `${odd.slice(0, 2).join(", ")} and ${odd.length - 2} more`;
    return [{ panel: build.panel.tag, panelId: build.panel.device.id, kind: "boards", text: `Two systems: ${build.panel.tag} is ${build.family === "amag" || build.family === "axis" ? "an" : "a"} ${SYSTEM_WORDS[build.family]} panel, and ${odd.length === 1 ? `door ${names} uses a` : `${odd.length} of its doors (${names}) use`} ${SYSTEM_WORDS[first]} Typical${odd.length === 1 ? "" : "s"}. Give ${odd.length === 1 ? "it a panel of its own" : "them a panel of their own"}, or ${build.family === "amag" || build.family === "axis" ? "an" : "a"} ${SYSTEM_WORDS[build.family]} Typical.` }];
  });
  // A man-trap pair no panel had two free ports for: the halves cannot interlock across panels (bughunt 20, Left 3).
  const split: PanelFinding[] = splits.flatMap(([a, b]) => {
    const home = landed.get(a.id) ?? landed.get(b.id);
    return [{ panel: home?.tag ?? "", ...(home ? { panelId: home.device.id } : {}), door: a.name, deviceId: a.lead.id, kind: "port", text: `Man trap split: doors ${a.name} and ${b.name} must share a panel, and no panel has two free ports. Free a port on ${home?.tag ?? "a panel"}, or add a controller.` }];
  });
  // A man-trap door with no partner on its panel (a hand pick, a third A10): its interlock lands nowhere.
  // I01's Notes said so, but Issue did not (bughunt 20). Pairs no panel had room for say so above.
  const inSplit = new Set(splits.flatMap(([a, b]) => [a.id, b.id]));
  const traps = ported.filter((door) => door.wiring?.cables.some((cable) => cable.id === "IL") && landed.has(door.id));
  const partners = manTrapPartners(traps.map((door) => ({ key: door.id, group: landed.get(door.id)!.tag, door: door.name })));
  const lonely: PanelFinding[] = traps.filter((door) => partners.get(door.id) === null && !inSplit.has(door.id)).map((door) => {
    const tag = landed.get(door.id)!.tag;
    return { panel: tag, panelId: landed.get(door.id)!.device.id, door: door.name, deviceId: door.lead.id, kind: "landing", text: `Man trap alone: door ${door.name} is the only man-trap door (Type A10) on ${tag}, so no door interlocks it. Land the other vestibule door on ${tag} too, or give ${door.name} another Type.` };
  });
  // A Model Plot doesn't know ("AC99"): the card says what Plot draws instead, and now Issue does too (bughunt 20).
  const unknownModels: PanelFinding[] = builds.flatMap((build) => {
    const hint = panelModelHint(build);
    return hint ? [{ panel: build.panel.tag, panelId: build.panel.device.id, deviceId: build.panel.device.id, kind: "boards" as const, text: `Model unknown: ${hint} Fix ${build.panel.tag}'s Model, or clear it to let Plot pick.` }] : [];
  });
  // A Verkada controller typed in that nothing lands on: the Device Count counts it, the Head End buys none (Daybright,
  // hub job 143 gap 2: Office B's ACP was typed AC12 only for a TD53 door's lock power). Say what to do.
  const idle: PanelFinding[] = builds.flatMap((build) => {
    const model = deviceField(build.panel.device, "model").trim();
    if (build.family !== "verkada" || !model || build.landings.length > 0 || build.wireless.length > 0) return [];
    return [{ panel: build.panel.tag, panelId: build.panel.device.id, deviceId: build.panel.device.id, kind: "boards" as const, text: `Nothing lands on this ${model} (${build.panel.tag}): no door, input or gateway is on it, so the Head End buys no controller. Clear its Model (panel set --model "") to keep a lock power supply only, or land doors on it.` }];
  });
  // Integration: the landed cable (model-linking) wins; a Panel field that disagrees with it is a finding.
  const torn: PanelFinding[] = doors.flatMap((door) => {
    const panel = landed.get(door.id);
    if (!door.panelText || !door.landedOnId || !panel || panel.device.id !== door.landedOnId || panel.tag.toLowerCase() === door.panelText.toLowerCase().split("/").pop()!.trim()) return [];
    return [{ panel: panel.tag, panelId: panel.device.id, door: door.name, kind: "landing", text: `Two panels: ${door.lead.name}'s Panel field says ${door.panelText}, but its cable lands on ${panel.tag}. Plot uses ${panel.tag}. Fix the field or land the cable again.` }];
  });
  // A wireless lock with no gateway reaches no panel: say so.
  const alone: PanelFinding[] = locks
    .filter((door) => !paired.has(door.id))
    .map((door) => {
      // Name the gateway this lock's radio needs: an ENGAGE lock never pairs with a PIM (wireless.ts pairLocks).
      const need = gatewayForLine(lockLineOf(door.wiring));
      const text = need
        ? `No gateway: ${door.name} has a wireless lock, and no ${need.model} (Type ${need.type}) is on its floor. Put a Type ${need.type} gateway within ${need.reachFt} ft of the door (${need.source}).`
        : `No gateway: ${door.name} has a wireless lock, and no gateway is on its floor. Put one near the door.`;
      return { panel: "", door: door.name, kind: "port" as const, text };
    });
  // OC4/8 boards he added by hand for the cabs' floor relays, now that Plot buys AMAG's elevator controller for them:
  // the relays are bought twice and nothing says so. 550 Madison's round 3 file kept three beside the new M2150-ELEV
  // (blind test set 6, job 04 round 4 rough 4). Schneider's set hangs the ELEV for the cabs (SEC-G01 to G04) and an
  // OC4/8 only on a panel with no cabs (ACP-38-01's turnstile outputs, SEC-G04 p.25), so one beside the cabs is a repeat.
  const relayRooms = new Set(builds.filter((build) => build.elevators?.length).map((build) => build.panel.room.trim().toLowerCase() || build.panel.device.id));
  const twice: PanelFinding[] = builds.flatMap((build) => {
    const room = build.panel.room.trim().toLowerCase() || build.panel.device.id;
    if (build.family !== "amag" || !relayRooms.has(room)) return [];
    const extra = [...build.boards, ...(build.hiddenBoards ?? [])].filter((board) => board.added && board.product.model === AMAG_OC48.model);
    if (extra.length === 0) return [];
    const cabs = builds.filter((one) => (one.panel.room.trim().toLowerCase() || one.panel.device.id) === room).flatMap((one) => one.elevatorTags ?? []);
    const boards = extra.length === 1 ? `an ${AMAG_OC48.model} board` : `${extra.length} ${AMAG_OC48.model} boards`;
    return [{ panel: build.panel.tag, panelId: build.panel.device.id, deviceId: build.panel.device.id, kind: "boards" as const, text: `Floor relays bought twice: you added ${boards} to ${build.panel.tag}, and Plot now buys the AMAG M2150-ELEV elevator controller (${cabs.join(", ")}) for the cabs' floor relays. If ${extra.length === 1 ? "it was" : "they were"} for the cabs, clear ${extra.length === 1 ? "it" : "them"}: plot override clear <job> ${panelAddedKey(build.panel.device.id)}` }];
  });
  const parts: PanelParts = {
    builds,
    types,
    doors,
    gateways,
    existing,
    ownGateway: locks.flatMap((door) => {
      const gateway = paired.get(door.id);
      return gateway && ownControllers.includes(gateway) ? [{ door, gateway }] : [];
    }),
    said: [...lost, ...noPanel, ...alone, ...split, ...lonely, ...unknownModels, ...idle, ...torn, ...away, ...mixed, ...twice],
  };
  cache = { key, parts };
  return parts;
}

/** A panel whose doors take no fire alarm tie-in says so on its page (KAL-699 gap 17). */
function withFireTie(host: PanelHost, build: PanelBuild): PanelBuild {
  const doors = build.landings.map((landing) => landing.door.lead);
  return doors.length > 0 && !tiesFireAlarm(host, doors) ? { ...build, noFireTie: true } : build;
}

/** Each door's member Devices to the closet its panel hangs in, worked out once per panel job. */
const landingClosets = new WeakMap<PanelJob, { readonly doors: Map<string, string>; readonly panelClosets: Set<string> }>();
let landingBusy = false;

/**
 * The closet a panel hangs in, while its job is being worked out. Homing would ask back where the panel "lands": a
 * second whole panel job inside the first, for an answer only a door has.
 */
function panelCloset(host: PanelHost, panel: Device): string | null {
  const outer = landingBusy;
  landingBusy = true;
  try {
    return homeClosetOf(host as never, panel)?.closet.id ?? null;
  } finally {
    landingBusy = outer;
  }
}

/**
 * Homing asks where a door lands, so its cable runs to that panel's closet (KAL-699 gap 5). Only a whole job can say:
 * a host with no closets or links gets no answer. Asked while the panel job is being worked out, it gives none.
 */
setDoorLandingCloset((host, device) => {
  const job = host as Partial<PanelHost> & { readonly closets?: unknown };
  if (landingBusy || !Array.isArray(job.devices) || !job.stencil || !job.typicals || !job.sections || !Array.isArray(job.closets) || job.closets.length < 2) return undefined;
  landingBusy = true;
  try {
    const panels = panelJob(host as PanelHost);
    let known = landingClosets.get(panels);
    if (!known) {
      known = { doors: new Map(), panelClosets: new Set() };
      for (const build of panels.builds) {
        const closet = homeClosetOf(host as never, build.panel.device)?.closet.id;
        if (!closet) continue;
        known.panelClosets.add(closet);
        for (const landing of build.landings) for (const member of landing.door.members) known.doors.set(member.id, closet);
      }
      landingClosets.set(panels, known);
    }
    const closetId = known.doors.get(device.id);
    return closetId ? { closetId, panelClosets: known.panelClosets } : undefined;
  } finally {
    landingBusy = false;
  }
});

/** "Panel Type A", for an enclosure, or null when it has none. */
export function panelTypeOf(job: PanelJob, panelTag: string): PanelType | null {
  return job.types.find((type) => type.builds.some((build) => build.panel.tag === panelTag)) ?? null;
}

/** Where a door lands, in words: "ACP-1-01, AC42 Position A, Door 2". */
export function landingWords(job: PanelJob, doorId: string): string | null {
  const kept = existingPanelOf(job, doorId);
  if (kept) return kept.added.length > 0 ? `Existing ${kept.panel.tag}, on a new ${kept.added[0]!.model} on its bus, field verify the port` : `Existing ${kept.panel.tag}, field verify the port`;
  const own = job.ownGateway?.find((w) => w.door.id === doorId);
  if (own) return `by radio through gateway ${own.gateway.name}, a ${gatewayModel(own.gateway)} that is its own controller on the network`;
  if (job.gateways.some((g) => g.id === doorId && gatewayProductOf(g.wiring)?.ownController)) return `the network: a ${gatewayModel(job.gateways.find((g) => g.id === doorId)!)} is its own controller`;
  for (const build of job.builds) {
    if (build.ownController.some((door) => door.id === doorId)) return `${build.panel.tag}, the intercom is its own controller`;
    const radio = build.wireless.find((w) => w.door.id === doorId);
    if (radio) return `${build.panel.tag}, by radio through gateway ${radio.gateway.name}`;
    const landing = build.landings.find((l) => l.door.id === doorId);
    if (!landing) continue;
    if (!landing.board) return `${build.panel.tag}, no port left`;
    const lock = landing.lockOutput ? `, lock on ${(landing.lockOutput.supply.product.distribution?.boards ?? 1) > 1 ? outputWords(landing.lockOutput.supply, landing.lockOutput.output) : `${landing.lockOutput.supply.tag} ${landing.lockOutput.supply.product.outputWord} ${landing.lockOutput.output}`}` : "";
    // A PIM on the AC12's or AC42's Door 1 bus says where it sits on the chain, and when it is past Verkada's four (bughunt 7).
    // Mercury multi-drops eight on its controller's Reader 1 (build.ts mercuryBusBoards).
    const most = build.family === "verkada" ? VERKADA_GATEWAYS : MERCURY_GATEWAYS;
    const maker = build.family === "verkada" ? "Verkada" : "Mercury";
    const one = gatewayModel(landing.door) === "PIM400-485" ? "PIM" : "Gateway";
    const bus = landing.pimBus === undefined ? "" : landing.pimBus > most ? ` (${one} ${landing.pimBus} on its chain; ${maker} allows ${most})` : landing.pimBus > 1 ? ` (${one} ${landing.pimBus} on its chain)` : "";
    return `${build.panel.tag}, ${landing.board.product.model} Position ${landing.board.position}, ${portText(landing)}${bus}${lock}`;
  }
  return null;
}
export { panelModelHint } from "./model-hint.ts";
