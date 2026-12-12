import { floorLabel } from "../floor-label.ts";
import type { Device } from "../device.ts";
import { deviceField } from "../device.ts";
import type { ScheduleCopies } from "../schedule.ts";
import { typicalCode } from "../typicals.ts";
import { sameTagGroups } from "../tag-buildings.ts";
import { cameraOptics } from "../view-cone-resolve.ts";
import { accessDoors } from "./access.ts";
import { bubbleCodes } from "./cable.ts";
import { devicesOnSetSchedule, type SetScheduleKind } from "./index.ts";
import { cableTypeOf, homeRuns, typicalOf, type SetScheduleHost } from "./table.ts";

/**
 * The sync check: one plain line that says when a schedule disagrees with
 * the plan, and the list behind it. The tables themselves are built from the
 * model, so what can disagree is the plan with itself (a bubble's cable and
 * its Typical's wiring, a typed Model and the Typical's camera, a tag's floor
 * and its Sheet's), a row with no place on any plan, and an Excel copy that
 * still lists a Device the plan no longer has. A door with no panel on its
 * floor is fine: doors often home-run to a panel on another floor (Isaiah,
 * 2026-10-02). Survey's rule: say which cell
 * and both sides, never guess which one is right.
 */

export type SyncKind = SetScheduleKind | "patching";

export type SyncIssue = {
  readonly deviceId: string | null;
  readonly tag: string;
  readonly text: string;
};

export type SyncHost = SetScheduleHost & { readonly scheduleCopies?: ScheduleCopies };

function sheetFloor(host: SetScheduleHost, device: Device): { id: string; floor: number } | null {
  if (device.placement.kind !== "placed") return null;
  const sheetId = device.placement.sheetId;
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === sheetId);
    // A Sheet of several floors (floor-areas.ts) keeps each Device's floor in step with its spot.
    if (sheet) return sheet.floorAreas?.length ? null : { id: sheet.id, floor: sheet.buildingFloor };
  }
  return null;
}

function list(words: readonly string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** "(2)A1, L1" the way the bubble writes a count. */
function codesText(codes: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  return list([...counts.entries()].map(([code, count]) => (count > 1 ? `(${count})${code}` : code)));
}

function sameCodes(a: readonly string[], b: readonly string[]): boolean {
  const left = [...a].map((code) => code.toUpperCase()).sort();
  const right = [...b].map((code) => code.toUpperCase()).sort();
  return left.length === right.length && left.every((code, index) => code === right[index]);
}

function placeIssues(host: SetScheduleHost, device: Device): SyncIssue[] {
  if (device.placement.kind === "unplaced") return [{ deviceId: device.id, tag: device.name, text: `${device.name} is on the schedule but not on any plan.` }];
  const sheet = sheetFloor(host, device);
  if (sheet && sheet.floor >= 1 && sheet.floor !== device.buildingFloor) {
    return [{ deviceId: device.id, tag: device.name, text: `${device.name} sits on a floor ${floorLabel(sheet.floor)} Page, but its tag says floor ${floorLabel(device.buildingFloor)}. Renumber it to give it a floor ${floorLabel(sheet.floor)} tag.` }];
  }
  return [];
}

function cableIssues(host: SetScheduleHost, device: Device): SyncIssue[] {
  const out: SyncIssue[] = [];
  const typical = typicalOf(host, device);
  const bubble = bubbleCodes(host, device).map((item) => item.code).filter((code) => code !== "TBD");
  for (const code of bubble) {
    if (!cableTypeOf(host, code)) out.push({ deviceId: device.id, tag: device.name, text: `${device.name}'s cable ${code} is not in this job's Cable Types.` });
  }
  const wiring = homeRuns(typical).map((cable) => cable.code);
  // A kept door's reused cable (D1X, made by device status --keep ... cable) is still the Typical's D1 (blind test 01, round 3 bug 2).
  const base = (code: string): string => {
    const type = cableTypeOf(host, code);
    return type?.existing && /X$/i.test(code) && cableTypeOf(host, code.slice(0, -1)) ? code.slice(0, -1) : code;
  };
  // A leg that starts in the junction box (B5's D1 and E1) rides the bubble but runs no home run.
  const home = new Set(wiring.map((code) => code.toUpperCase()));
  const local = new Set((typical?.wiring?.cables ?? []).map((cable) => cable.code.toUpperCase()).filter((code) => !home.has(code)));
  const runs = bubble.map(base).filter((code) => !local.has(code.toUpperCase()));
  // A CAT run swapped to another CAT cable (A7 outdoor between buildings) is still the Typical's data run (S17-3).
  // So is a speaker line Plot stepped up to a heavier wire (U1 to U1H or U1L, paging-wire-step.ts): the Typical's U1
  // on the zone's gauge, not a second cable (blind test 3, Simon & Schuster bug 2: 71 horns out of step).
  // A speaker on the classroom station cable (U5) of a speaker Typical with none is on its speaker line too (links/resolve.ts).
  const station = (code: string): boolean => /^Classroom Station\b/i.test(cableTypeOf(host, code)?.application ?? "") && !home.has(code.toUpperCase()) && home.has("U1");
  const family = (code: string): string => (/^Ethernet\b/i.test(cableTypeOf(host, code)?.application ?? "") ? "CAT" : /^U1[HL]?$/i.test(code) || station(code) ? "U1" : code);
  if (typical && wiring.length > 0 && device.cable?.override && device.cable.kind === "list" && !sameCodes(runs.map(family), wiring.map(family))) {
    out.push({ deviceId: device.id, tag: device.name, text: `${device.name}'s bubble says ${codesText(bubble)}, but its Typical ${typicalCode(typical)} runs ${codesText(wiring)}.` });
  }
  return out;
}

function modelIssues(host: SetScheduleHost, device: Device): SyncIssue[] {
  const typed = deviceField(device, "model").trim();
  const optics = cameraOptics(host, device);
  if (!typed || optics.kind === "none") return [];
  const product = optics.product.trim();
  const plain = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (plain(product).includes(plain(typed)) || plain(typed).includes(plain(product))) return [];
  const typical = typicalOf(host, device);
  return [{ deviceId: device.id, tag: device.name, text: `${device.name}'s Model says ${typed}, but its Typical ${typical ? typicalCode(typical) : ""} is ${/^[AEIOU]/i.test(product) ? "an" : "a"} ${product}.`.replace("Typical  is", "Typical is") }];
}

/**
 * Two Blocks of one tag inside one Building. C-1-01 in North Hall and in the Gym is two tags (tag-buildings.ts):
 * read across the job, every schedule of a campus said "Out of step in 17 places. First: Two Blocks are named
 * C-1-01." (campus bughunt, Nov 17).
 */
function duplicateTags(host: SetScheduleHost, devices: readonly Device[]): SyncIssue[] {
  const out: SyncIssue[] = [];
  for (const { building, devices: same } of sameTagGroups(devices, host.sections)) {
    for (const device of same.slice(1)) out.push({ deviceId: device.id, tag: device.name, text: `Two Blocks${building ? ` in ${building}` : ""} are named ${device.name}.` });
  }
  return out;
}

function patchingIssues(devices: readonly Device[]): SyncIssue[] {
  const out: SyncIssue[] = [];
  const ips = new Map<string, Device>();
  const ports = new Map<string, Device>();
  for (const device of devices) {
    const ip = device.patch.ip.trim();
    const other = ip ? ips.get(ip) : undefined;
    if (other) out.push({ deviceId: device.id, tag: device.name, text: `${other.name} and ${device.name} both use IP ${ip}.` });
    else if (ip) ips.set(ip, device);
    const sw = device.patch.switch.trim();
    const port = device.patch.switchPort.trim();
    const key = `${sw.toLowerCase()}#${port}`;
    const taken = sw && port ? ports.get(key) : undefined;
    if (taken) out.push({ deviceId: device.id, tag: device.name, text: `${taken.name} and ${device.name} both use port ${port} on ${sw}.` });
    else if (sw && port) ports.set(key, device);
  }
  return out;
}

function staleCopies(host: SyncHost, kind: SyncKind): SyncIssue[] {
  const copies = kind === "camera" ? host.scheduleCopies?.camera : kind === "access" ? host.scheduleCopies?.door : kind === "patching" ? host.scheduleCopies?.patching : undefined;
  if (!copies) return [];
  const names = new Set(host.devices.map((device) => device.name));
  return copies
    .filter((row) => row.tag && !names.has(row.tag))
    .map((row) => ({ deviceId: null, tag: row.tag, text: `Your last Excel export still lists ${row.tag}, which is gone from the plan.` }));
}

function looseHardware(host: SetScheduleHost): SyncIssue[] {
  return accessDoors(host)
    .filter((door) => door.members.length === 1 && door.lead.name === door.door && !host.stencil.blocks.some((block) => block.id === door.lead.blockId && block.figure === "door") && !(door.reader || door.contact || door.rex))
    .map((door) => ({ deviceId: door.lead.id, tag: door.lead.name, text: `${door.lead.name} is on no door.` }));
}

export function syncIssues(host: SyncHost, kind: SyncKind, patchingDevices?: readonly Device[]): SyncIssue[] {
  const devices = kind === "patching" ? (patchingDevices ?? []) : devicesOnSetSchedule(host, kind);
  const issues: SyncIssue[] = [...duplicateTags(host, devices)];
  for (const device of devices) {
    issues.push(...placeIssues(host, device));
    if (kind === "cable" || kind === "access" || kind === "camera" || kind === "av") issues.push(...cableIssues(host, device));
    if (kind === "camera") issues.push(...modelIssues(host, device));
  }
  if (kind === "access") issues.push(...looseHardware(host));
  if (kind === "patching" || kind === "camera" || kind === "av") issues.push(...patchingIssues(devices));
  issues.push(...staleCopies(host, kind));
  return issues;
}

/** The one line: "Matches the plan." or what disagrees first, and how many more. */
export function syncLine(issues: readonly SyncIssue[]): string {
  if (issues.length === 0) return "Matches the plan.";
  const first = issues[0]!.text;
  if (issues.length === 1) return `Out of step: ${first}`;
  return `Out of step in ${issues.length} places. First: ${first}`;
}
