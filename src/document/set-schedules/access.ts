import { intercomWiresRelay } from "../typical-gen/presets/security-relay.ts";
import { partsWithRowWords } from "../typical-gen-input.ts";
import { doorScheduledLock } from "../lock-scheduled.ts";
import { isExisting } from "../device-status.ts";
import { floorLabel, floorText } from "../floor-label.ts";
import { closetsOf } from "../links/types.ts";
import { deviceField, type Device } from "../device.ts";
import { panelOffCloset } from "../panel-at-door.ts";
import { doorNameBook, doorPointName } from "../door-schedule.ts";
import type { SetIssue } from "../front-matter.ts";
import { issuedNumbers } from "../issued-numbers.ts";
import { tagTakenBy } from "../tag-buildings.ts";
import { emptyScheduleCopies, scheduleRowsOf } from "../schedule.ts";
import type { CableSpec as WiringCable, PartKind, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { compareTypicals, typicalCode, type Typical } from "../typicals.ts";
import { exitReaderWiring } from "../exit-readers.ts";
import { homeRunItems } from "../door-ends.ts";
import { cableSpecText } from "../device-links.ts";
import {
  bubbleCable,
  bubbleCableText,
  homeRuns,
  homeText,
  locationOf,
  panelFor,
  sheetOf,
  typicalDetailText,
  typicalOf,
  type SetColumn,
  type SetRow,
  type SetScheduleHost,
  type SetTable,
} from "./table.ts";
import { closetText, homeClosetOf, panelClosetOf } from "./where.ts";
import { panelJob, type Landing, type PanelHost } from "../panel-layout/index.ts";
import { sheetBuildingOf } from "../panel-layout/doors.ts";
import { panelTerminal } from "../panel-layout/terminals.ts";
import { outputPlace } from "../panel-layout/names.ts";
import { isLockCable } from "../typical-gen/lock-home.ts";
import { isManTrapTypical, manTrapPartners, pairedBoardText, withManTrapNote } from "./man-trap.ts";
import { doorLockFail, fireAlarmWords, lockFail, releasesOnFire } from "../typical-gen/lock-fail.ts";

/**
 * The Access Control Point Schedule (the door hardware and access schedule), Schneider's "Access Control System
 * Point Schedule" (SE-011 SEC-I02, Columbia SEC-I01): one row per door,
 * grouped by where it terminates. The door and its reader, contact and REX
 * come from the plan, grouped as the Door Schedule groups them; the panel is
 * the ACP on that floor; the board and lock power terminations, lock type
 * and fire alarm release come from the door's Typical wiring.
 */

const LOCK_KINDS: readonly PartKind[] = ["lock", "strike", "maglock", "exitDevice", "doorOperator", "turnstile"];

const COLUMNS: readonly SetColumn[] = [
  { key: "where", header: "Termination Location", weight: 1.3, align: "center" },
  { key: "enclosure", header: "Termination Enclosure", weight: 1.1, edit: { kind: "field", field: "panel" }, align: "center" },
  { key: "point", header: "Point Name", weight: 1, edit: { kind: "field", field: "door" }, align: "center" },
  { key: "floor", header: "Floor", weight: 0.5, align: "center" },
  { key: "description", header: "Point Description", weight: 1.5, edit: { kind: "field", field: "location" } },
  { key: "boardName", header: "Access Control Board", weight: 1, align: "center" },
  { key: "devices", header: "Block List", weight: 1.6 },
  { key: "cables", header: "Cables", weight: 0.7, edit: { kind: "link", field: "cable" }, align: "center" },
  { key: "board", header: "Access Control Board Terminations", weight: 3, stack: true },
  { key: "lockPower", header: "Lock Power Terminations", weight: 2, stack: true },
  { key: "devicePower", header: "Device Power Terminations", weight: 1.6, stack: true },
  { key: "detail", header: "Typical Wiring Detail", weight: 1, edit: { kind: "link", field: "typical" }, align: "center" },
  { key: "lockType", header: "Lock Type (Fail Safe/Secure)", weight: 1, align: "center" },
  { key: "fire", header: "Unlock on FA", weight: 0.6, edit: { kind: "field", field: "fireRelease" }, align: "center" },
  { key: "notes", header: "Notes", weight: 1.6, edit: { kind: "field", field: "description" } },
  // VA 28 05 00, 1.6.F.1.k: each door row gives its floor plan and its standard detail. The detail was here; the plan Sheet was not (Nov 10). Last, as on the Cable Schedule, so SE-011's column order stands.
  // The tag the plan shows at the door (its reader's or lock's bubble), so a plan tag is found in its row: South Amboy's
  // 91 lock doors were listed by door number alone, and a search for CR-1-49 found the plan and nothing else (look pass six).
  { key: "planTag", header: "Plan Tag", weight: 0.8, align: "center" },
  { key: "sheet", header: "Page", weight: 0.5, align: "center" },
];

/** Leading columns the printed table merges down a group, as Schneider's merged cells do. */
export const ACCESS_MERGED_COLUMNS = 2;

export type AccessDoor = {
  readonly lead: Device;
  readonly members: readonly Device[];
  readonly reader: string;
  readonly contact: string;
  readonly rex: string;
  readonly door: string;
  /** An intercom on a door Typical (A9): the intercom is the door's own controller, with no panel (bughunt 15). */
  readonly own?: true;
  /** A door's second reader, its "Exit" point: its reader alone, the door's row has the rest (blind test 01, round 3 bug 4). */
  readonly exit?: true;
};

/** The Door Schedule's doors: each lead Device with the hardware the plan gives it. */
export function accessDoors(host: SetScheduleHost): AccessDoor[] {
  const sheets = host.sections.flatMap((section) => section.sheets);
  const rows = scheduleRowsOf({ stencil: host.stencil, devices: host.devices, scheduleCopies: emptyScheduleCopies(), sections: [{ sheets }] }, "door");
  const byId = new Map(host.devices.map((device) => [device.id, device]));
  const byName = new Map(host.devices.map((device) => [device.name, device]));
  // One made-up name per door, the panel pages' way (bughunt 12).
  const job = panelJob(host as unknown as PanelHost);
  const own = job.builds.flatMap((build) => build.ownController);
  // An exit reader is its door's hardware on the Door Schedule, but a point of its own here: it takes a reader port.
  const exits = job.doors.filter((door) => door.exitOf);
  const exitIds = new Set(exits.map((door) => door.id));
  // The intercom doors count too, so a reader door can't take the number an intercom door went out with.
  const leads = [...rows.map((row) => byId.get(row.deviceId)), ...own.map((door) => door.lead)].filter((device, at, all): device is Device => Boolean(device) && all.indexOf(device) === at);
  const book = doorNameBook(host.stencil, leads, issuedNumbers(host as { issues?: readonly SetIssue[] }), host.typicals, sheetBuildingOf(host as unknown as PanelHost));
  const doors = rows.flatMap((row): AccessDoor[] => {
    const lead = byId.get(row.deviceId);
    if (!lead) return [];
    const tags = [row.reader, row.contact, row.rex].flatMap((cell) => cell.split(",").map((tag) => tag.trim()).filter(Boolean));
    // A tag names a Device in the lead's own Building: on a campus each school has a CR-1-01, and the last one
    // in the job joined every other school's CR-1-01 door (campus bughunt, Nov 17).
    const named = (tag: string): Device | undefined => (tag === lead.name ? lead : (tagTakenBy(host.devices, lead, tag, host.sections) ?? byName.get(tag)));
    const members = [lead, ...tags.map(named).filter((device): device is Device => Boolean(device) && device!.id !== lead.id && !exitIds.has(device!.id))];
    const reader = row.reader.split(",").map((tag) => tag.trim()).filter((tag) => tag && !exitIds.has(named(tag)?.id ?? "")).join(", ");
    return [{ lead, members, reader, contact: row.contact, rex: row.rex, door: doorPointName(members, row.door, lead, book) }];
  });
  for (const exit of exits) {
    const at = doors.findIndex((door) => door.lead.id === exit.exitOf);
    if (at < 0) continue;
    doors.splice(at + 1, 0, { lead: exit.lead, members: [exit.lead], reader: exit.lead.name, contact: "", rex: "", door: `${doors[at]!.door} Exit`, exit: true });
  }
  // A Verkada intercom door (A9) is an access point too, with its strike, contact and REX, though no
  // panel takes it: I01 left the clinic's lobby door out (bughunt 15).
  const seen = new Set(doors.flatMap((door) => door.members.map((device) => device.id)));
  for (const door of own) {
    if (door.members.some((device) => seen.has(device.id))) continue;
    door.members.forEach((device) => seen.add(device.id));
    doors.push({ lead: door.lead, members: door.members, reader: door.lead.name, contact: "", rex: "", door: door.name, own: true });
  }
  return doors;
}

/** The first answer any Device on the door gives. */
function firstOf<T>(door: AccessDoor, read: (device: Device) => T | null | undefined | ""): T | "" {
  for (const device of door.members) {
    const value = read(device);
    if (value) return value;
  }
  return "";
}

function lockParts(host: SetScheduleHost, door: AccessDoor): PartSpec[] {
  return firstOf(door, (device) => {
    const typical = typicalOf(host, device);
    const parts = (typical?.wiring ? partsWithRowWords(typical) : []).filter((part) => LOCK_KINDS.includes(part.kind));
    return parts.length > 0 ? parts : null;
  }) || [];
}

function doorCables(host: SetScheduleHost, door: AccessDoor): WiringCable[] {
  return firstOf(door, (device) => {
    const runs = homeRuns(typicalOf(host, device));
    return runs.length > 0 ? runs : null;
  }) || [];
}

/** "CR(L1)-A/B" in Schneider's spelling: the cable's tag head, its code and colors, and where it lands. */
function landing_(cable: WiringCable): string {
  const head = (cable.label ?? "").split("-")[0] || cable.code;
  const map = cable.homeTerminals ?? {};
  const colors = Object.keys(map);
  const lands = [...new Set(Object.values(map))];
  const code = colors.length > 0 && colors.length < cable.conductors.length ? `${cable.code}-${colors.join("/")}` : cable.code;
  return lands.length > 0 ? `${head}(${code})-${lands.join("/")}` : `${head}(${code})`;
}

const isLockPower = (cable: WiringCable): boolean => /power supply|lps/i.test(cable.home ?? "");

/** Where the panel layouts land this door (Section H): its board, port and lock output. */
export function landingOf(host: SetScheduleHost, door: AccessDoor): Landing | null {
  const job = panelJob(host as unknown as PanelHost);
  for (const build of job.builds) {
    const hit = build.landings.find((item) => item.door.members.some((member) => member.id === door.lead.id));
    if (hit) return hit;
  }
  return null;
}

/** An intercom door's strike output on a panel's lock supply (bughunt 16), which takes no board port. */
function intercomLockOf(host: SetScheduleHost, door: AccessDoor): { readonly door: Landing["door"]; readonly supply: NonNullable<Landing["lockOutput"]>["supply"]; readonly output: number } | null {
  const job = panelJob(host as unknown as PanelHost);
  for (const build of job.builds) {
    const hit = (build.intercomLocks ?? []).find((item) => item.door.members.some((member) => member.id === door.lead.id));
    if (hit) return hit;
  }
  return null;
}

/** An intercom door's lock output, read as a landing's: "LPS1-1-01 / LU(L4)-Output 1" on the Door Schedule (Daybright gap 1). */
function intercomLanding(host: SetScheduleHost, door: AccessDoor): Pick<Landing, "door" | "lockOutput"> | null {
  const hit = intercomLockOf(host, door);
  return hit ? { door: hit.door, lockOutput: { supply: hit.supply, output: hit.output } } : null;
}

const READER_CODES = /^(L1|L5|G4)$/i;
const RETURN = /RTN|GND|−|-$/;

/**
 * "CR(L1)-Reader 1 / DC(L3)-Reader 1 IN DC": each board cable's head and code,
 * then the port and input it lands on, as Section H's terminations give
 * them. SE-011 writes the reader by its port alone ("CR(L1)-READER").
 */
function landedBoardText(landing: Landing): string {
  const spec = landing.door.wiring;
  if (!spec) return "";
  const port = landing.board ? `${landing.board.product.portWord} ${landing.port}` : "";
  return spec.cables
    .filter((cable) => cable.home && !cable.plugTo && !cable.inBox && !isLockCable(spec, cable))
    .map((cable) => {
      const head = (cable.label ?? "").split("-")[0] || cable.code;
      // A Mercury input's two screws (H02's "IN1 (1st)", "IN1 (2nd)") are one input here: "DC(L3)-Reader 1 IN1".
      const terms = [...new Set(cable.conductors.map((k) => panelTerminal(spec, landing, cable, k)?.replace(/ \((1st|2nd)\)$/, "")).filter((t): t is string => Boolean(t)))];
      const own = terms.filter((t) => !RETURN.test(t) && t !== port && !t.startsWith("Not landed")).map((t) => (port && t.startsWith(`${port} `) ? t.slice(port.length + 1) : t));
      const where = READER_CODES.test(cable.code) || own.length === 0 ? port : `${port} ${own.join("/")}`.trim();
      return where ? `${head}(${cable.code})-${where}` : `${head}(${cable.code})`;
    })
    .join(" / ");
}

/** "A (MR52)": the board's position in the panel and its model, as Section H names it. */
/**
 * A wireless lock's Access Control Board is the gateway it talks to by radio,
 * as Schneider's I02 prints "GW-C-01" there (bughunt 27: Plot left it blank).
 */
function gatewayOf(host: SetScheduleHost, door: AccessDoor): string {
  const job = panelJob(host as unknown as PanelHost);
  for (const build of job.builds) {
    const hit = build.wireless.find((item) => item.door.members.some((member) => member.id === door.lead.id));
    if (hit) return hit.gateway.name;
  }
  return job.ownGateway?.find((item) => item.door.members.some((member) => member.id === door.lead.id))?.gateway.name ?? "";
}

function boardName(landing: Landing | null): string {
  const board = landing?.board;
  return board ? `${board.position} (${board.product.model})` : landing ? "No free port" : "";
}

/**
 * SE-011's Device Power Terminations: a field device powered from a supply,
 * not its board port. On a Mercury panel that is the REX sensor's pair on the
 * board supply ("REX(L2-RED/BLK)-DPS1 +12 VDC"); blank when nothing is.
 */
function devicePowerText(landing: Landing | null): string {
  const spec = landing?.door.wiring;
  if (!landing || !spec) return "";
  const port = landing.board ? `${landing.board.product.portWord} ${landing.port}` : "\u0000";
  // A gateway on its own supply (gateway-supply.ts): beside it, or down the bus from the one it hangs beside.
  const local = landing.localPower;
  if (local?.here) return `${(spec.cables.find((cable) => cable.home)?.label ?? "").split("-")[0] || "PIM"}-${local.tag}`;
  return spec.cables
    .filter((cable) => cable.home && !cable.plugTo && !cable.inBox && !isLockCable(spec, cable))
    .flatMap((cable) => {
      const fed = cable.conductors.filter((k) => {
        const term = panelTerminal(spec, landing, cable, k);
        return term && !term.startsWith(port) && (/PS\d/.test(term) || (local !== undefined && term.startsWith(local.tag)));
      });
      if (fed.length === 0) return [];
      const head = (cable.label ?? "").split("-")[0] || cable.code;
      const colors = fed.map((k) => k.color.slice(0, 3).toUpperCase()).join("/");
      const supply = local ? local.tag : panelTerminal(spec, landing, cable, fed[0]!)!.split(" ")[0];
      return [`${head}(${cable.code}-${colors})-${supply}`];
    })
    .join(" / ");
}

/** "LPS1-ACP-1-01 / LU(L4)-Output 3": the lock supply, then the lock cable on its output. */
function landedLockText(landing: Pick<Landing, "door" | "lockOutput">): string {
  const spec = landing.door.wiring;
  const out = landing.lockOutput;
  if (!spec || !out) return "";
  const lock = spec.cables.find((cable) => cable.home && isLockCable(spec, cable));
  const head = (lock?.label ?? "").split("-")[0] || "LU";
  // On a supply with two distribution boards (FPO250, two M8s) the output is the board's own: "LPS1-1-01-PDB2 / LU(L4)-Output 1".
  const at = (out.supply.product.distribution?.boards ?? 1) > 1 ? outputPlace(out.supply, out.output) : { on: out.supply.tag, output: out.output };
  return `${at.on} / ${head}(${lock?.code ?? "L4"})-${out.supply.product.outputWord} ${at.output}`;
}

function boardText(cables: readonly WiringCable[], landing: Landing | null): string {
  const landed = landing ? landedBoardText(landing) : "";
  return landed || cables.filter((cable) => !isLockPower(cable)).map(landing_).join(" / ");
}

function lockPowerText(cables: readonly WiringCable[], landing: Pick<Landing, "door" | "lockOutput"> | null): string {
  const landed = landing ? landedLockText(landing) : "";
  if (landed) return landed;
  const power = cables.filter(isLockPower);
  if (power.length === 0) return "";
  const homes = [...new Set(power.map((cable) => homeText(cable.home)))];
  return [...homes, ...power.map(landing_)].join(" / ");
}

/** The Typical's Fire Alarm Condition words: its operation, else its wiring's notes. */
function typicalFireWords(host: SetScheduleHost, door: AccessDoor): string {
  return firstOf(door, (device) => {
    const typical = typicalOf(host, device);
    return typical?.operation.fireAlarm || fireAlarmWords(typical?.wiring);
  }) || "";
}

/** Fail Safe or Fail Secure, one rule with H02's wiring and the checker (typical-gen/lock-fail.ts). */
function lockTypeText(host: SetScheduleHost, door: AccessDoor, cables: readonly WiringCable[], parts: readonly PartSpec[]): string {
  // The door's own Unlock on FA wins, so Lock Type never contradicts the next column (UI audit 13).
  return doorLockFail(parts, cables, typicalFireWords(host, door), typedFire(door));
}

/** What he typed in the door's Unlock on FA, if anything. */
function typedFire(door: AccessDoor): string {
  return firstOf(door, (device) => deviceField(device, "fireRelease").trim());
}

/** A door where he typed Unlock on FA "Yes" and its Typical's lock is fail secure (UI audit 13, Left 3). */
export type FireTypedClash = { readonly door: string; readonly typical: string; readonly deviceId: string };

/**
 * Doors whose typed "Unlock on FA: Yes" its Typical's lock cannot keep: a fail-secure lock stays
 * locked when the alarm cuts its power. I01's Lock Type follows the typed value; this says so.
 */
export function fireTypedClashes(host: SetScheduleHost): FireTypedClash[] {
  return accessDoors(host).flatMap((door) => {
    if (!/^y/i.test(typedFire(door))) return [];
    const parts = lockParts(host, door);
    if (parts.length === 0 || lockFail(parts, doorCables(host, door), typicalFireWords(host, door)) !== "Fail Secure") return [];
    const typical = firstOf(door, (device) => typicalOf(host, device));
    return [{ door: door.door || door.lead.name, typical: typical ? typicalCode(typical) : "", deviceId: door.lead.id }];
  });
}

/** SE-011's "Unlock on FA": the lock cable's power is cut on a fire alarm, by the cable, a maglock or the Typical's own operation. */
function fireText(host: SetScheduleHost, door: AccessDoor, cables: readonly WiringCable[], parts: readonly PartSpec[]): string {
  // Set per door (Isaiah, 2026-10-02): what he typed wins; blank follows the Typical.
  const typed = typedFire(door);
  if (typed) return /^y/i.test(typed) ? "Yes" : /^n/i.test(typed) ? "No" : typed;
  if (releasesOnFire(parts, cables, typicalFireWords(host, door))) return "Yes";
  return parts.length > 0 ? "No" : "";
}

/** SE-011's hardware codes for what a door carries (SEC-A03): CR reader, DC contact, REX, LU lock, PB push button. */
const HARDWARE_CODE: Partial<Record<PartKind, string>> = {
  cardReader: "CR",
  doorContact: "DC",
  rex: "REX",
  lock: "LU",
  strike: "LU",
  maglock: "LU",
  exitDevice: "LU",
  pushButton: "PB",
  doorOperator: "DO",
  turnstile: "TS",
};

/**
 * The type number in "CR(T2)": each distinct product of one code, numbered
 * across the job's door Typicals in Typical order, as SE-011 numbers its
 * hardware types (CR(T1) the standard reader, CR(T2) the next).
 */
const typeCache = new WeakMap<readonly Typical[], Map<string, number>>();

function typeNumber(host: SetScheduleHost, code: string, product: string): number {
  let types = typeCache.get(host.typicals);
  if (!types) {
    types = new Map();
    const counts = new Map<string, number>();
    for (const typical of [...host.typicals].sort(compareTypicals)) {
      const parts = typical.wiring?.parts ?? [];
      for (const part of parts) {
        for (const head of [HARDWARE_CODE[part.kind], ...builtIns(part, parts)]) {
          const key = `${head}\u0000${part.productId}`;
          if (!head || types.has(key)) continue;
          counts.set(head, (counts.get(head) ?? 0) + 1);
          types.set(key, counts.get(head)!);
        }
      }
    }
    typeCache.set(host.typicals, types);
  }
  return types.get(`${code}\u0000${product}`) ?? 1;
}

/**
 * What a lock holds inside it that the door's wiring has no part for: a lock with its own REX
 * switch is a REX too, as its L2 cable shows; a wireless lock that reads cards (Schlage AD-400,
 * "Wireless Lock with Card Reader, REX and Door Position Switch") is the door's CR and REX as well
 * (bughunt 28). Its door position switch is its own part, DC.
 */
function builtIns(part: PartSpec, parts: readonly PartSpec[]): string[] {
  if (HARDWARE_CODE[part.kind] !== "LU") return [];
  const words = `${part.label} ${part.keyText ?? ""}`;
  const has = (kind: PartKind) => parts.some((item) => item.kind === kind);
  return [...(/\bcard reader\b/i.test(words) && !has("cardReader") ? ["CR"] : []), ...(/\bREX\b/.test(words) && !has("rex") ? ["REX"] : [])];
}

/** An exit reader's Cables cell: its bubble less the door's own cables ("LX", not "LX, D1X, E1X"). */
function exitCableText(host: SetScheduleHost, reader: Device): string {
  const spec = bubbleCable(host, reader);
  const items = homeRunItems(host, reader, spec.kind === "list" ? spec.items : [], true);
  return items.length > 0 ? cableSpecText({ kind: "list", items }, host.cableTypes).split(",").join(", ") : bubbleCableText(host, reader);
}

/** "CR(T1),DC(T1),REX(T1),LU(T1)": the door Typical's hardware, else the tags on the plan. */
function deviceListText(host: SetScheduleHost, door: AccessDoor, exitWiring?: TypicalSpec): string {
  const wiring = exitWiring ?? (firstOf(door, (device) => typicalOf(host, device)?.wiring ?? null) || null);
  const codes = (wiring?.parts ?? []).flatMap((part) => {
    const code = HARDWARE_CODE[part.kind];
    if (!code) return [];
    // A man trap's interlock contact (A10) is a second door contact, listed on its own (bughunt 20, Left 2).
    const name = code === "DC" && /interlock/i.test(part.label) ? "DC2" : code;
    const own = `${name}(T${typeNumber(host, code, part.productId)})`;
    return [...builtIns(part, wiring!.parts).map((head) => `${head}(T${typeNumber(host, head, part.productId)})`), own];
  });
  // A door that takes another lock than its Typical's names it, not the Typical's lock type (Haledon, hub job 98 gap 2).
  const typed = doorScheduledLock(door.members, firstOf(door, (device) => typicalOf(host, device)) || null);
  if (typed) for (let i = 0; i < codes.length; i += 1) if (codes[i]!.startsWith("LU(")) codes[i] = `LU(${typed})`;
  const order = ["CR", "DC", "DC2", "REX", "LU", "PB", "DO", "TS"];
  const rank = (code: string): number => order.indexOf(code.split("(")[0]!);
  if (codes.length > 0) return [...new Set(codes)].sort((a, b) => rank(a) - rank(b)).join(",");
  return door.members.map((device) => device.name).join(", ");
}

/**
 * Schneider's Termination Location is the room the panel hangs in ("IT Room
 * C-10"): the closet the panel's equipment record sits in, else the door's
 * own closet, else the panel's Location, else its floor. A panel at its door
 * prints where it hangs.
 */
function terminationText(host: SetScheduleHost, door: AccessDoor, panel: Device | null): string {
  // A one-door controller that hangs at its door (an AC12 with no closet in its Location) is not in a closet:
  // St Leos I01 put ACP-1-01 to -03 in "MDF" and "IDF 1" while G01 and the Cable Schedule had them at their doors.
  if (panel && panelOffCloset(host, panel)) return locationOf(panel, host) || firstOf(door, (device) => locationOf(device, host)) || "At the door";
  const closet = (panel ? panelClosetOf(host, panel) : null) ?? homeClosetOf(host, door.lead);
  if (closet) return closetText(closet, closetsOf(host));
  return panel ? locationOf(panel, host) || floorText(panel.buildingFloor) : "";
}

/** The model of a new board he hung on an existing panel's bus, or "". */
function newBoardOn(host: SetScheduleHost, panel: Device): string {
  return panelJob(host as unknown as PanelHost).existing.find((one) => one.panel.device.id === panel.id)?.added[0]?.model ?? "";
}

/** A door on an existing panel says so: Plot drew no board for it (River Edge gap 2). */
function existingPanelNote(notes: string, panel: Device | null, added = ""): string {
  if (!panel || !isExisting(panel)) return notes;
  const note = added ? `Lands on a new ${added} on existing ${panel.name}'s bus: field verify the address and lock power.` : `Lands on existing ${panel.name}: field verify a free port and lock power.`;
  return notes ? `${notes} ${note}` : note;
}

/**
 * An intercom joined to this door by its Door field (Mt Vernon gap 1: IC-1-02's relay into D-1-05's input) is said
 * in the notes, since the door's own Typical does not draw it.
 */
function withRelayNote(host: SetScheduleHost, door: AccessDoor, notes: string): string {
  const names = new Set([door.door, door.lead.name, deviceField(door.lead, "door")].map((word) => word.trim().toLowerCase()).filter(Boolean));
  const relays = devicesJoined(host).filter(({ device, to }) => device.id !== door.lead.id && names.has(to)).map(({ device }) => device).filter((device) => (typicalOf(host, device)?.wiring?.parts.some((part) => part.kind === "intercom") ?? false) && !(typicalOf(host, door.lead)?.wiring?.parts.some((part) => part.kind === "intercom") ?? false));
  if (!relays.length) return notes;
  // An intercom whose wiring lands nothing on its relay unlocks the door through the controller in Command: no relay
  // wire to field verify (blind test set 4 job 02 bug 2: I01 named a relay wire A2 does not have).
  const wired = relays.filter((device) => { const wiring = typicalOf(host, device)?.wiring; return !wiring || intercomWiresRelay(wiring); });
  const viaCommand = relays.filter((device) => !wired.includes(device));
  const said = [
    ...(wired.length ? [`${wired.map((device) => device.name).join(", ")} relay${wired.length === 1 ? "" : "s"} into this door's REX input: field verify the input.`] : []),
    ...(viaCommand.length ? [`${viaCommand.map((device) => device.name).join(", ")} unlock${viaCommand.length === 1 ? "s" : ""} this door through the controller in Command, with no relay wire.`] : []),
  ];
  const note = said.join(" ");
  return notes ? `${notes} ${note}` : note;
}

/** The Devices with a Door typed in, once per job: each door asks which of them name it. */
const joinedOf = new WeakMap<object, readonly { readonly device: Device; readonly to: string }[]>();
function devicesJoined(host: SetScheduleHost) {
  let joined = joinedOf.get(host.devices);
  if (!joined) {
    joined = host.devices.flatMap((device) => {
      const to = deviceField(device, "door").trim().toLowerCase();
      return to ? [{ device, to }] : [];
    });
    joinedOf.set(host.devices, joined);
  }
  return joined;
}

/**
 * How the door's reader mounts, read off its Wall type and Surface fields: "Reader brick mounted, on its backplate." EDC's
 * Avon ES design (REV A 2-20-2025) notes each door's mount: Door 1 "New Brick mounted AD34 Reader", Doors 3 to 5 "New
 * mullion mounted AD34 Reader" (blind test set 5 job 04: --wallType Brick changed nothing on the set). An AD34 off a
 * mullion takes its ACC-AD-BP backplate (bom.ts), so the note names it.
 */
export function readerMountNote(host: SetScheduleHost, door: AccessDoor): string {
  const words = `${deviceField(door.lead, "wallType")} ${deviceField(door.lead, "surface")}`;
  if (/\bmullion\b/i.test(words)) return "Reader mullion mounted.";
  const masonry = words.match(/\b(brick|block|cmu|concrete|stone|masonry)\b/i)?.[1];
  if (!masonry) return "";
  const word = /^cmu$/i.test(masonry) ? "CMU" : masonry.toLowerCase();
  const plate = (typicalOf(host, door.lead)?.parts ?? []).some((row) => /^AD34\b/i.test(row.partNumber.trim()) && !row.byOthers && !row.existing);
  return `Reader ${word} mounted${plate ? ", on its backplate" : ""}.`;
}

function withMountNote(host: SetScheduleHost, door: AccessDoor, notes: string): string {
  const note = readerMountNote(host, door);
  return note ? (notes ? `${notes} ${note}` : note) : notes;
}

/** The cells of one door's row; the first two name its panel. */
function doorRow(host: SetScheduleHost, door: AccessDoor, partners: ReadonlyMap<string, AccessDoor | null>): SetRow {
  // A Verkada intercom door (A2, A9) on the plan's door rows is still its own controller: no ACP (Hillsdale 9).
  if (door.own || onOwnController(host, door)) return ownControllerRow(host, door);
  const panel = panelFor(host, door.lead);
  // An exit reader's row is its reader: its reader cable, no lock, contact or REX (the Termination Schedule's "D-1-01 Exit").
  const exitWiring = door.exit ? exitReaderWiring(typicalOf(host, door.lead)?.wiring) : undefined;
  const cables = exitWiring ? exitWiring.cables.filter((cable) => !cable.inBox && !cable.inRack && !cable.from) : doorCables(host, door);
  const parts = exitWiring ? [] : lockParts(host, door);
  const room = firstOf(door, (device) => locationOf(device, host));
  return {
    deviceIds: door.members.map((device) => device.id),
    cells: [
      terminationText(host, door, panel),
      panel?.name ?? "",
      door.door,
      floorLabel(door.lead.buildingFloor),
      room,
      boardName(landingOf(host, door)) || gatewayOf(host, door) || (panel && isExisting(panel) ? (newBoardOn(host, panel) ? `New ${newBoardOn(host, panel)}, field verify` : "Existing, field verify") : ""),
      deviceListText(host, door, exitWiring),
      exitWiring ? exitCableText(host, door.lead) : firstOf(door, (device) => bubbleCableText(host, device)),
      partnerBoardText(host, boardText(cables, landingOf(host, door)), partners.get(door.lead.id)),
      lockPowerText(cables, landingOf(host, door)),
      devicePowerText(landingOf(host, door)),
      firstOf(door, (device) => (typicalOf(host, device) ? typicalDetailText(host, device) : "")),
      exitWiring ? "" : lockTypeText(host, door, cables, parts),
      exitWiring ? "" : fireText(host, door, cables, parts),
      existingPanelNote(withMountNote(host, door, withRelayNote(host, door, withManTrapNote(door.lead.description, partnerName(partners.get(door.lead.id))))), panel, panel ? newBoardOn(host, panel) : ""),
      door.lead.name,
      sheetOf(door.lead),
    ],
  };
}

/** Each man-trap door's partner on its panel (or floor), by the lead Device's id (man-trap.ts). */
function partnersOf(host: SetScheduleHost, doors: readonly AccessDoor[]): Map<string, AccessDoor | null> {
  const traps = doors.filter((door) => !door.own && firstOf(door, (device) => isManTrapTypical(typicalOf(host, device)) || null));
  const byId = new Map(traps.map((door) => [door.lead.id, door]));
  const pairs = manTrapPartners(traps.map((door) => ({ key: door.lead.id, group: panelFor(host, door.lead)?.id ?? `floor ${door.lead.buildingFloor}`, door: door.door })));
  return new Map([...pairs].map(([key, partner]) => [key, partner ? byId.get(partner) ?? null : null]));
}

/** The partner's point name; undefined when the door is no man-trap door. */
const partnerName = (partner: AccessDoor | null | undefined): string | null | undefined => (partner === undefined ? undefined : partner?.door ?? null);

/** The IL run's landing names the partner's door port (the run sits in the partner's lock trigger loop). */
function partnerBoardText(host: SetScheduleHost, text: string, partner: AccessDoor | null | undefined): string {
  if (!partner) return text;
  const landing = landingOf(host, partner);
  const port = landing?.board ? `${landing.board.product.portWord} ${landing.port}` : "";
  return pairedBoardText(text, port, partner.door);
}

function onOwnController(host: SetScheduleHost, door: AccessDoor): boolean {
  const ids = new Set(door.members.map((device) => device.id));
  return panelJob(host as unknown as PanelHost).builds.some((build) => build.ownController.some((own) => own.members.some((member) => ids.has(member.id))));
}

/** An intercom door: it lands on its own intercom, so the Enclosure is the intercom and the board says so. */
function ownControllerRow(host: SetScheduleHost, door: AccessDoor): SetRow {
  const cables = doorCables(host, door);
  const parts = lockParts(host, door);
  const closet = homeClosetOf(host, door.lead);
  return {
    deviceIds: door.members.map((device) => device.id),
    cells: [
      closet ? closetText(closet, closetsOf(host)) : "",
      door.lead.name,
      door.door,
      floorLabel(door.lead.buildingFloor),
      firstOf(door, (device) => locationOf(device, host)),
      "The intercom controls it",
      deviceListText(host, door),
      firstOf(door, (device) => bubbleCableText(host, device)),
      boardText(cables, null),
      lockPowerText(cables, intercomLanding(host, door)),
      "",
      firstOf(door, (device) => (typicalOf(host, device) ? typicalDetailText(host, device) : "")),
      lockTypeText(host, door, cables, parts),
      fireText(host, door, cables, parts),
      door.lead.description,
      door.lead.name,
      sheetOf(door.lead),
    ],
  };
}

export function accessSchedule(host: SetScheduleHost): SetTable {
  const doors = accessDoors(host);
  const partners = partnersOf(host, doors);
  const rows = doors
    .sort((a, b) => a.lead.buildingFloor - b.lead.buildingFloor || a.door.localeCompare(b.door, undefined, { numeric: true }))
    .map((door) => doorRow(host, door, partners));
  // Grouped by where they terminate: panel by panel, doors with no panel last.
  const keyOf = (row: SetRow): string => `${row.cells[0]}\u0000${row.cells[1]}`;
  const groups = new Map<string, SetRow[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  const ordered = [...groups.entries()].sort((a, b) => Number(a[0] === "\u0000") - Number(b[0] === "\u0000") || a[0].localeCompare(b[0], undefined, { numeric: true }));
  return {
    title: "Access Control System Point Schedule",
    columns: COLUMNS,
    groups: ordered.map(([, list]) => ({ heading: "", rows: list })),
    mergedColumns: ACCESS_MERGED_COLUMNS,
  };
}
