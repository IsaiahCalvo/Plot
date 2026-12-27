import { floorLabel } from "./floor-label.ts";
import { deviceField, findBlock, numberInTag, ownNumber, type Device, type Stencil } from "./device.ts";
import { doorGroups, doorScope, type DoorGroup } from "./door-groups.ts";
import type { Sheet } from "./sheet.ts";
import type { HeldNumbers } from "./issued-numbers.ts";
import { findTypical, type Typical } from "./typicals.ts";

/**
 * The Door Schedule lists doors, not every piece of access hardware (spec
 * stories 46 and 98, CONTEXT.md "Door Schedule"). A door is a Device dropped
 * from an Access Control Door Block (D). Its card reader, door contact and
 * request-to-exit (REX) are Devices of their own, and the door's row names
 * them. Hardware belongs to a door when its Door field names that door (the
 * door's Tag, or the door number typed in the door's own Door field), or else
 * when it sits within reach of exactly that door on the same Sheet, as a
 * reader beside its frame does. A reader or contact that belongs to no door
 * keeps a row of its own, so nothing he placed drops off the Schedule.
 */

export type DoorRole = "door" | "reader" | "contact" | "rex";

export type DoorHardware = { readonly reader: string[]; readonly contact: string[]; readonly rex: string[]; name?: string };

/** Paper inches: a reader, contact or REX this close to a door on the plan is that door's. */
export const DOOR_REACH_IN = 1;

export function doorRoleOf(stencil: Stencil, device: Device): DoorRole | null {
  const figure = findBlock(stencil, device.blockId)?.figure;
  if (figure === "door") return "door";
  if (figure === "cardReader") return "reader";
  if (figure === "contact") return "contact";
  // A push button is a REX. A motion is one only when its Door field says so.
  if (figure === "button") return "rex";
  if (figure === "motion" && deviceField(device, "door")) return "rex";
  return null;
}

function names(door: Device): string[] {
  return [door.name, deviceField(door, "door")].map((value) => value.trim().toLowerCase()).filter(Boolean);
}

function near(a: Device, b: Device): number {
  if (a.placement.kind !== "placed" || b.placement.kind !== "placed" || a.placement.sheetId !== b.placement.sheetId) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.hypot(a.placement.xIn - b.placement.xIn, a.placement.yIn - b.placement.yIn);
}

/** The door each piece of hardware belongs to, by Device id. Hardware with no door is left out. */
export function doorOfHardware(stencil: Stencil, devices: readonly Device[], sheets: readonly Sheet[] = []): Map<string, Device> {
  return hardwareOfDoors(stencil, devices, sheets).attached;
}

/** "D-1-05 Exit", "CR-1-05 out", "101A (Egress Reader)": the door an exit reader reads out of, and the words that say so. */
const EXIT_WORDS = /\s*[-\u2013(]?\s*\b(exit|out|egress)(\s+reader)?\s*\)?\s*$/i;

/**
 * The door each piece of hardware belongs to, and the exit readers among them: a second reader whose Door field names
 * another door's Tag or name ("D-1-05 Exit", "CR-1-05") reads out of that door. It is that door's hardware, so the door
 * prints once and buys one door license, while the reader still takes its own reader port (Haledon Municipal, hub job
 * 98 gap 1: five in/out doors printed as ten and bought five door licenses too many).
 */
/** Paper inches: an in/out reader pair sits at one door on one Sheet (issue-checks DOOR_SPREAD_IN). */
const PAIR_REACH_IN = 4;
function sameSpot(a: Device, b: Device): boolean {
  if (a.placement.kind !== "placed" || b.placement.kind !== "placed") return a.buildingFloor === b.buildingFloor && a.placement.kind === b.placement.kind;
  return a.placement.sheetId === b.placement.sheetId && Math.hypot(a.placement.xIn - b.placement.xIn, a.placement.yIn - b.placement.yIn) <= PAIR_REACH_IN;
}

export function hardwareOfDoors(stencil: Stencil, devices: readonly Device[], sheets: readonly Sheet[] = []): { attached: Map<string, Device>; exits: Map<string, Device> } {
  const out = claimedByDoors(stencil, devices, sheets);
  // Hardware no Door Block claims still makes a door (door-groups.ts): its
  // first Device leads the row and the rest belong to it.
  for (const group of impliedGroups(stencil, devices, out, sheets)) {
    for (const member of group.members) {
      if (member !== group.lead) out.set(member.id, group.lead);
    }
  }
  const exits = new Map<string, Device>();
  const exitWords = (device: Device) => /\b(exit|egress|out(?:side)?\s+reader)\b/i.test(`${deviceField(device, "location")} ${device.description ?? ""}`);
  // A second reader grouped onto a door whose lead is a reader too is that door's exit reader (hub job 129 gap 1).
  for (const [id, lead] of out) {
    const reader = devices.find((device) => device.id === id);
    if (reader && doorRoleOf(stencil, reader) === "reader" && doorRoleOf(stencil, lead) === "reader" && sameSpot(reader, lead)) exits.set(id, lead);
  }
  // A Door Block with a reader on each side is one door that reads in and out (Lopatcong MS, KAL-686: EDC calls the
  // 7th wing door "a reader on both sides of the door", one door; Haledon and Hardyston read in and out at one door).
  // The second reader is its exit reader, on a reader port of its own: it took no port at all. The one whose words say
  // exit or egress is the exit reader; when neither says, the later Tag.
  const readersAt = new Map<Device, Device[]>();
  for (const [id, lead] of out) {
    const reader = doorRoleOf(stencil, lead) === "door" ? devices.find((device) => device.id === id) : undefined;
    if (reader && doorRoleOf(stencil, reader) === "reader") readersAt.set(lead, [...(readersAt.get(lead) ?? []), reader]);
  }
  for (const readers of readersAt.values()) {
    const [first, ...rest] = [...readers].sort((a, b) => Number(exitWords(a)) - Number(exitWords(b)) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const reader of rest) if (sameSpot(reader, first!)) exits.set(reader.id, out.get(reader.id)!);
  }
  const rows = devices.filter((device) => doorRoleOf(stencil, device) !== null && !out.has(device.id));
  for (const reader of rows) {
    const named = deviceField(reader, "door").trim().toLowerCase();
    if (!named || doorRoleOf(stencil, reader) !== "reader") continue;
    const base = named.replace(EXIT_WORDS, "").trim();
    const target = rows.find(
      (other) =>
        other !== reader &&
        !exits.has(other.id) &&
        // Its Tag, the D- point name its Tag gives an unnamed door (CR-1-05 prints D-1-05), or the name it was given.
        (other.name.toLowerCase() === base ||
          (!deviceField(other, "door").trim() && other.name.toLowerCase().replace(/^[a-z]+(?=-)/, "d") === base) ||
          (base !== named && other.buildingFloor === reader.buildingFloor && names(other).includes(base))),
    );
    // Two readers whose Door names the same door: the in/out pair of one door (Hardyston, hub job 129 gaps 1 and 2:
    // twelve DR doors printed twice and bought twelve door licenses too many). The one whose words say exit or
    // egress is the exit reader; when neither says, the later Tag.
    const twin = target ? undefined : rows.find(
      (other) =>
        other !== reader && !exits.has(other.id) && doorRoleOf(stencil, other) === "reader" && sameSpot(other, reader) &&
        deviceField(other, "door").trim().toLowerCase() === named &&
        (exitWords(reader) && !exitWords(other) || (exitWords(reader) === exitWords(other) && other.name.localeCompare(reader.name, undefined, { numeric: true }) < 0)),
    );
    const lead = target ?? twin;
    if (!lead) continue;
    exits.set(reader.id, lead);
    for (const [id, was] of out) if (was === reader) out.set(id, lead);
    out.set(reader.id, lead);
  }
  return { attached: out, exits };
}

/**
 * Readers that sit at a Door Block but name other doors in their Door field (Lopatcong MS, KAL-686: the 7th wing
 * door's two readers were typed "7th Wing North" and "7th Wing South", so the set printed two doors and the Door
 * Block a third, where EDC's design has one door). His typed name stands; Issue says so, and how to join them.
 */
export function readersBesideDoors(stencil: Stencil, devices: readonly Device[], sheets: readonly Sheet[] = []): { door: Device; readers: Device[] }[] {
  const { attached } = hardwareOfDoors(stencil, devices, sheets);
  const doors = devices.filter((device) => doorRoleOf(stencil, device) === "door");
  const out = new Map<Device, Device[]>();
  for (const reader of devices) {
    if (doorRoleOf(stencil, reader) !== "reader" || !deviceField(reader, "door").trim()) continue;
    const joined = attached.get(reader.id);
    if (joined && doorRoleOf(stencil, joined) === "door") continue;
    let best = DOOR_REACH_IN;
    let door: Device | undefined;
    for (const item of doors) {
      const d = near(reader, item);
      if (d <= best) [best, door] = [d, item];
    }
    if (door) out.set(door, [...(out.get(door) ?? []), reader]);
  }
  return [...out].map(([door, readers]) => ({ door, readers }));
}

function impliedGroups(stencil: Stencil, devices: readonly Device[], claimed: ReadonlyMap<string, Device>, sheets: readonly Sheet[]): DoorGroup[] {
  const loose = devices.filter((device) => {
    const role = doorRoleOf(stencil, device);
    return role !== null && role !== "door" && !claimed.has(device.id);
  });
  return loose.length > 0 ? doorGroups(loose, sheets, (device) => doorRoleOf(stencil, device)) : [];
}

const claimedKept = new WeakMap<readonly Device[], { stencil: Stencil; sheets: readonly Sheet[]; claimed: ReadonlyMap<string, Device> }>();

/** Each job's claims worked out once: the door schedule, the panels and the riser each asked again (Watchung settle, 2026-11-15). A copy, as callers add to it. */
function claimedByDoors(stencil: Stencil, devices: readonly Device[], sheets: readonly Sheet[]): Map<string, Device> {
  const known = claimedKept.get(devices);
  if (known && known.stencil === stencil && known.sheets === sheets) return new Map(known.claimed);
  const claimed = claimedByDoorsNow(stencil, devices, sheets);
  claimedKept.set(devices, { stencil, sheets, claimed });
  return new Map(claimed);
}

function claimedByDoorsNow(stencil: Stencil, devices: readonly Device[], sheets: readonly Sheet[]): Map<string, Device> {
  const sheetById = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  const doors = devices.filter((device) => doorRoleOf(stencil, device) === "door");
  const out = new Map<string, Device>();
  for (const device of devices) {
    const role = doorRoleOf(stencil, device);
    if (!role || role === "door") continue;
    const named = deviceField(device, "door").trim().toLowerCase();
    // A door's name holds in its own building and floor (bughunt 15).
    let door = named ? doors.find((item) => names(item).includes(named) && doorScope(item, sheetById) === doorScope(device, sheetById)) : undefined;
    if (!door && !named) {
      let best = DOOR_REACH_IN;
      for (const item of doors) {
        const d = near(device, item);
        if (d <= best) {
          best = d;
          door = item;
        }
      }
    }
    if (door) out.set(device.id, door);
  }
  return out;
}

/** Each door's reader, contact and REX Tags, by the door's Device id. */
export function doorHardware(stencil: Stencil, devices: readonly Device[], sheets: readonly Sheet[] = []): Map<string, DoorHardware> {
  const out = new Map<string, DoorHardware>();
  const byId = new Map(devices.map((device) => [device.id, device]));
  const claimed = claimedByDoors(stencil, devices, sheets);
  const attached = doorOfHardware(stencil, devices, sheets);
  for (const group of impliedGroups(stencil, devices, claimed, sheets)) {
    // An exit reader's group is its door's hardware, not a door of its own.
    if (attached.has(group.lead.id)) continue;
    const role = doorRoleOf(stencil, group.lead);
    const entry: DoorHardware = { reader: [], contact: [], rex: [], name: group.name };
    if (role && role !== "door") entry[role].push(group.lead.name);
    out.set(group.lead.id, entry);
  }
  for (const [hardwareId, door] of attached) {
    const device = byId.get(hardwareId);
    const role = device ? doorRoleOf(stencil, device) : null;
    if (!device || !role || role === "door") continue;
    const entry = out.get(door.id) ?? { reader: [], contact: [], rex: [] };
    entry[role].push(device.name);
    out.set(door.id, entry);
  }
  return out;
}

/** True when this door-Category Device gets its own row: a door, or hardware that belongs to no door. */
export function isDoorScheduleRow(stencil: Stencil, device: Device, attached: ReadonlyMap<string, Device>): boolean {
  return doorRoleOf(stencil, device) === "door" || !attached.has(device.id);
}

/**
 * A door's one name on every page (UI audit 11, Left 6): the name you gave it (its Door field, or a
 * drawn door's number), else SE-011's point name D-<floor>-<number> off the lead Device, the number its
 * cable tags carry (CR-D-01-01 is D-1-01). A name Plot makes up from the room ("Corridor door",
 * "Exterior door 2") is not a name you gave, so I01, the H Sheets and the Termination Schedule all print
 * D-1-06 for it. Made by Claude 2026-10-06; Isaiah may overrule.
 */
export function doorPointName(members: readonly Device[], groupName: string, lead: Device, book?: ReadonlyMap<string, string>): string {
  if (members.some((device) => deviceField(device, "door").trim())) return groupName;
  if (groupName && !/ door( \d+)?$/.test(groupName)) return groupName;
  return book?.get(lead.id) ?? madeName(lead.buildingFloor, ownNumber(lead));
}

const untagged = (device: Device): number => (numberInTag(device) === null ? 1 : 0);

const madeName = (floor: number, n: number): string => `D-${floorLabel(floor)}-${String(n).padStart(2, "0")}`;

/**
 * The made-up point names, by lead Device id, so no two doors share one
 * (bughunt 12). A door led by a reader, contact or REX takes its own number
 * (CR-1-03 is D-1-03), unless a Door Block's tag or an earlier door has it:
 * then the next free number on its floor. Before, a loose CR-1-01 and a loose
 * PB-1-01 both printed D-1-01 beside the Door D-1-01, on I01, H02 and the
 * Termination Schedule. Made by Claude 2026-10-07; Isaiah may overrule.
 */
export function doorNameBook(stencil: Stencil, leads: readonly Device[], held: HeldNumbers = new Map(), typicals: readonly Typical[] = [], buildingOf: (device: Device) => string = () => ""): Map<string, string> {
  const keeps = (device: Device): boolean => relaysIntoExistingDoor(stencil, typicals, device);
  const base = bookOf(stencil, leads, new Map(), keeps, buildingOf, held);
  if (held.size === 0) return base;
  // A door that still can't have its own number keeps the one it went out with (issued-numbers.ts),
  // so a door added after an issue takes the next free number instead of pushing it up.
  const pins = new Map<string, number>();
  for (const device of leads) {
    const n = held.get(device.id);
    if (n === undefined || n === ownNumber(device) || doorRoleOf(stencil, device) === "door") continue;
    if (base.get(device.id) !== madeName(device.buildingFloor, ownNumber(device))) pins.set(device.id, n);
  }
  return pins.size > 0 ? bookOf(stencil, leads, pins, keeps, buildingOf, held) : base;
}

/**
 * A Door Block's own name: a tag in the floor-number form (D-1-03) reads as Plot's made name; a tag he typed in
 * another form (D-AHE-01, an area for a floor) is the door's name on every page (Adelphi gap 1: D-AHE-01 printed
 * D-1-01 on the panel pages, D-PSB-01 printed D-1-336).
 */
function doorBlockName(device: Device): string {
  const tag = device.name.trim();
  return tag && numberInTag(device) === null && !/^\d+$/.test(tag) ? tag : madeName(device.buildingFloor, ownNumber(device));
}

/**
 * An intercom put on a door whose lock, contact and exit hardware stay (its relay into an existing panel's input,
 * every lock row of its Typical existing; a lock by others is new hardware and the door keeps its D- name): the door is that intercom on every page. Waldo's wall page
 * landed "D-1-01, D-1-02" on the existing ACM8, names found on no plan, for IC-1-01 and IC-1-02 (ClickUp job 59 gap 5).
 */
export function relaysIntoExistingDoor(stencil: Stencil, typicals: readonly Typical[], device: Device): boolean {
  if (findBlock(stencil, device.blockId)?.figure !== "intercom" || device.typical?.kind !== "ref") return false;
  const typical = findTypical(typicals, device.typical.typicalId);
  const locks = (typical?.parts ?? []).filter((part) => /\b(lock|strike|maglock|exit device)\b/i.test(part.description));
  return locks.length > 0 && locks.every((part) => (part as { existing?: boolean }).existing === true);
}

/**
 * Door names taken so far, by Building. A made name counts inside its Building, as a Device tag does (tag-buildings.ts):
 * each school's doors run D-1-01, D-1-02, D-1-03, as EDC numbers each school's readers from Rdr-1 (Mt Holly, design
 * pages 1 to 3). Counted across the job, three schools' doors took turns: Brainerd's printed D-1-01, D-1-04, D-1-07
 * (KAL-700, ClickUp job 170 gap 1). A door with no Building could be in any, so its name clashes with every Building's.
 */
function takenNames(buildingOf: (device: Device) => string) {
  const holders = new Map<string, Set<string>>();
  const where = (device: Device): string => buildingOf(device).trim().replace(/\s+/g, " ").toUpperCase();
  return {
    has: (name: string, device: Device): boolean => {
      const held = holders.get(name);
      const building = where(device);
      return !!held && (held.has(building) || held.has("") || (building === "" && held.size > 0));
    },
    add: (name: string, device: Device): void => {
      holders.set(name, (holders.get(name) ?? new Set()).add(where(device)));
    },
  };
}

function bookOf(stencil: Stencil, leads: readonly Device[], pins: ReadonlyMap<string, number>, keeps: (device: Device) => boolean = () => false, buildingOf: (device: Device) => string = () => "", issued: HeldNumbers = new Map()): Map<string, string> {
  const taken = takenNames(buildingOf);
  for (const device of leads) if (doorRoleOf(stencil, device) === "door") taken.add(doorBlockName(device), device);
  const out = new Map<string, string>();
  for (const device of leads) if (doorRoleOf(stencil, device) === "door") out.set(device.id, doorBlockName(device));
  // A lock that is the door's own Device on the plan (a wireless lock, WL-1-03) keeps its tag as the point
  // name, so the tag on the plan is found in the schedule (look pass six, Nov 10: Avon's 26 were in none).
  for (const device of leads) if (findBlock(stencil, device.blockId)?.figure === "lock" || keeps(device)) out.set(device.id, device.name);
  // So does a reader called by a name, not a numbered tag: a walk's "Card reader 5" printed so on the plan, the riser and
  // in Survey, and D-3-01 in the Door Schedule and on the panel pages (KAL-1015). A code (CR-5-EL) and a door already issued
  // by its number stay as they were.
  for (const device of leads) {
    const tag = device.name.trim();
    if (out.has(device.id) || !tag || /^\S+-\S+$/.test(tag) || /^\d+$/.test(tag) || issued.has(device.id) || taken.has(tag, device)) continue;
    taken.add(tag, device);
    out.set(device.id, tag);
  }
  const rest = leads
    .filter((device) => doorRoleOf(stencil, device) !== "door" && !out.has(device.id))
    .slice()
    .sort((a, b) => a.buildingFloor - b.buildingFloor || untagged(a) - untagged(b) || a.seriesId.localeCompare(b.seriesId) || ownNumber(a) - ownNumber(b));
  for (const device of rest) {
    const pin = pins.get(device.id);
    const name = pin === undefined ? "" : madeName(device.buildingFloor, pin);
    if (!name || taken.has(name, device)) continue;
    taken.add(name, device);
    out.set(device.id, name);
  }
  for (const device of rest) {
    if (out.has(device.id)) continue;
    let n = ownNumber(device);
    while (taken.has(madeName(device.buildingFloor, n), device)) n += 1;
    const name = madeName(device.buildingFloor, n);
    taken.add(name, device);
    out.set(device.id, name);
  }
  return out;
}
