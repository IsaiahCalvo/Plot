import type { Device } from "../device.ts";
import { emptyScheduleCopies, scheduleRowsOf } from "../schedule.ts";
import type { CableSpec as WiringCable, PartKind, PartSpec } from "../typical-gen/types.ts";
import {
  bubbleCableText,
  homeRuns,
  homeText,
  locationOf,
  panelFor,
  typicalDetailText,
  typicalOf,
  type SetRow,
  type SetScheduleHost,
  type SetTable,
} from "./table.ts";

/**
 * The Access Point Schedule (the door hardware and access schedule), Schneider's "Access Control System
 * Point Schedule" (SE-011 SEC-I02, Columbia SEC-I01): one row per door,
 * grouped by where it terminates. The door and its reader, contact and REX
 * come from the plan, grouped as the Door Schedule groups them; the panel is
 * the ACP on that floor; the board and lock power terminations, lock type
 * and fire alarm release come from the door's Typical wiring.
 */

const LOCK_KINDS: readonly PartKind[] = ["lock", "strike", "maglock", "exitDevice", "doorOperator", "turnstile"];

const COLUMNS = [
  { key: "where", header: "Termination Location", weight: 1.3 },
  { key: "enclosure", header: "Termination Enclosure", weight: 1.1 },
  { key: "point", header: "Point Name", weight: 1 },
  { key: "floor", header: "Floor", weight: 0.5 },
  { key: "description", header: "Point Description", weight: 1.5 },
  { key: "devices", header: "Device List", weight: 1.6 },
  { key: "cables", header: "Cables", weight: 0.7 },
  { key: "board", header: "Access Control Board Terminations", weight: 3 },
  { key: "lockPower", header: "Lock Power Terminations", weight: 2 },
  { key: "detail", header: "Typical Wiring Detail", weight: 1 },
  { key: "lockType", header: "Lock Type (Fail Safe/Secure)", weight: 1 },
  { key: "fire", header: "Unlock on FA", weight: 0.6 },
  { key: "notes", header: "Notes", weight: 1.6 },
] as const;

/** Leading columns the printed table merges down a group, as Schneider's merged cells do. */
export const ACCESS_MERGED_COLUMNS = 2;

export type AccessDoor = {
  readonly lead: Device;
  readonly members: readonly Device[];
  readonly reader: string;
  readonly contact: string;
  readonly rex: string;
  readonly door: string;
};

/** The Door Schedule's doors: each lead Device with the hardware the plan gives it. */
export function accessDoors(host: SetScheduleHost): AccessDoor[] {
  const sheets = host.sections.flatMap((section) => section.sheets);
  const rows = scheduleRowsOf({ stencil: host.stencil, devices: host.devices, scheduleCopies: emptyScheduleCopies(), sections: [{ sheets }] }, "door");
  const byId = new Map(host.devices.map((device) => [device.id, device]));
  const byName = new Map(host.devices.map((device) => [device.name, device]));
  return rows.flatMap((row) => {
    const lead = byId.get(row.deviceId);
    if (!lead) return [];
    const tags = [row.reader, row.contact, row.rex].flatMap((cell) => cell.split(",").map((tag) => tag.trim()).filter(Boolean));
    const members = [lead, ...tags.map((tag) => byName.get(tag)).filter((device): device is Device => Boolean(device) && device!.id !== lead.id)];
    return [{ lead, members, reader: row.reader, contact: row.contact, rex: row.rex, door: row.door || lead.name }];
  });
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
    const parts = (typicalOf(host, device)?.wiring?.parts ?? []).filter((part) => LOCK_KINDS.includes(part.kind));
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
function landing(cable: WiringCable): string {
  const head = (cable.label ?? "").split("-")[0] || cable.code;
  const map = cable.homeTerminals ?? {};
  const colors = Object.keys(map);
  const lands = [...new Set(Object.values(map))];
  const code = colors.length > 0 && colors.length < cable.conductors.length ? `${cable.code}-${colors.join("/")}` : cable.code;
  return lands.length > 0 ? `${head}(${code})-${lands.join("/")}` : `${head}(${code})`;
}

const isLockPower = (cable: WiringCable): boolean => /power supply|lps/i.test(cable.home ?? "");

function boardText(cables: readonly WiringCable[]): string {
  return cables.filter((cable) => !isLockPower(cable)).map(landing).join(" / ");
}

function lockPowerText(cables: readonly WiringCable[]): string {
  const power = cables.filter(isLockPower);
  if (power.length === 0) return "";
  const homes = [...new Set(power.map((cable) => homeText(cable.home)))];
  return [...homes, ...power.map(landing)].join(" / ");
}

function lockTypeText(parts: readonly PartSpec[]): string {
  const words = parts.map((part) => `${part.label} ${part.productId} ${part.keyText ?? ""}`).join(" ");
  if (/fail[- ]?secure|\bfse\b/i.test(words)) return "Fail Secure";
  if (/fail[- ]?safe|\bfsa?\b/i.test(words) || parts.some((part) => part.kind === "maglock")) return "Fail Safe";
  return "";
}

/** SE-011's "Unlock on FA": the lock cable's power is cut on a fire alarm, by the cable, a maglock or the Typical's own operation. */
function fireText(host: SetScheduleHost, door: AccessDoor, cables: readonly WiringCable[], parts: readonly PartSpec[]): string {
  if (cables.some((cable) => cable.fireRelease) || parts.some((part) => part.kind === "maglock")) return "Yes";
  const words = firstOf(door, (device) => typicalOf(host, device)?.operation.fireAlarm);
  if (/free ingress|unlock|release/i.test(words)) return "Yes";
  return parts.length > 0 ? "No" : "";
}

function deviceListText(host: SetScheduleHost, door: AccessDoor, parts: readonly PartSpec[]): string {
  const tags = door.members.filter((device) => device.name !== door.door || door.members.length === 1).map((device) => device.name);
  const locks = parts.map((part) => (part.byOthers ? `${part.label} (by others)` : part.label));
  return [...tags, ...locks].join(", ");
}

/** The cells of one door's row; the first two name its panel. */
function doorRow(host: SetScheduleHost, door: AccessDoor): SetRow {
  const panel = panelFor(host, door.lead);
  const cables = doorCables(host, door);
  const parts = lockParts(host, door);
  const room = firstOf(door, locationOf);
  return {
    deviceIds: door.members.map((device) => device.id),
    cells: [
      panel ? locationOf(panel) || `Floor ${panel.buildingFloor}` : "",
      panel?.name ?? "",
      door.door,
      String(door.lead.buildingFloor),
      room || door.lead.description,
      deviceListText(host, door, parts),
      firstOf(door, (device) => bubbleCableText(host, device)),
      boardText(cables),
      lockPowerText(cables),
      firstOf(door, (device) => (typicalOf(host, device) ? typicalDetailText(host, device) : "")),
      lockTypeText(parts),
      fireText(host, door, cables, parts),
      room ? door.lead.description : "",
    ],
  };
}

export function accessSchedule(host: SetScheduleHost): SetTable {
  const rows = accessDoors(host)
    .sort((a, b) => a.lead.buildingFloor - b.lead.buildingFloor || a.door.localeCompare(b.door, undefined, { numeric: true }))
    .map((door) => doorRow(host, door));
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
