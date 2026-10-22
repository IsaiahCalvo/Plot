import { FLOOR_IN_TAG, floorTwo, parseFloor } from "../floor-label.ts";
import { placeholderOrder, replacePlaceholders } from "./label-placeholders.ts";
import { numberInTag, ownNumber, type Device } from "../device.ts";
import { jobDoors, type PanelHost } from "../panel-layout/doors.ts";
import { labelUnderRule, typicalWiring } from "../typical-gen-input.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { isPimRule } from "./pim-number.ts";
import type { SetIssue } from "../front-matter.ts";
import { issuedNumbers } from "../issued-numbers.ts";
import { runsOf, type LinkLists } from "./types.ts";

/**
 * The number a Device's cable tags carry (the yy in CR-D-xx-yy), unique in the job (cable tag slice,
 * bughunt 12 Left 3). It is the Device's own number, as it always was, so a job whose tags never
 * clashed keeps every tag. Only when two Devices on one floor would print the same tag (Door D-1-01
 * and a reader-led door CR-1-01 both reading CR-D-01-01) does the second one move: to the number in
 * its door's name (D-1-02 gives CR-D-01-02, as SE-011 writes it), else the next free number on its
 * floor. The Device whose door name matches its number keeps it; then floor and tag order.
 * Made by Claude 2026-10-07; Isaiah may overrule.
 */

export type TagHost = {
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  /** The set's issues: a Device keeps the number its tags went out with when its own is taken. */
  readonly issues?: readonly SetIssue[];
} & LinkLists & Partial<Pick<PanelHost, "stencil" | "sections">>;

const two = (n: number): string => String(Math.max(0, n)).padStart(2, "0");

/** What a placeholder means, by the legend or by its place (resolve.ts reads them the same way). */
function legendOf(typical: Typical): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of typicalWiring(typical)?.labelLegend ?? []) {
    const match = /^([a-z]{2})\s*-\s*(.+)$/i.exec(line.trim());
    if (match) out.set(match[1]!.toLowerCase(), match[2]!.toLowerCase());
  }
  return out;
}

/** The labels a Device's Typical prints that carry its number: CR-D-xx-yy, DC-D-xx-yy. Not PIM or port labels. */
function numberedLabels(host: TagHost, device: Device): { label: string; legend: Map<string, string> }[] {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  if (!typical) return [];
  const rule = typical.cableLabelRule.trim();
  const cables = typicalWiring(typical)?.cables ?? [];
  const labels = [...cables.flatMap((cable) => (cable.label?.trim() ? [labelUnderRule(cable.label.trim(), rule, cables)] : [])), ...(rule ? [rule] : [])];
  const legend = legendOf(typical);
  return [...new Set(labels)].filter((label) => /^[^-]+-.+/.test(label) && !isPimRule(label) && keyOf(label, legend, 0, 1) !== null).map((label) => ({ label, legend }));
}

/** The tag a label prints for floor and number, upper case; null when its number is not the Device's. */
function keyOf(label: string, legend: ReadonlyMap<string, string>, floor: number, n: number): string | null {
  const order = placeholderOrder(label);
  let numbered = false;
  let varies = false;
  const text = replacePlaceholders(label, (ph) => {
    const at = order.indexOf(ph.toLowerCase());
    const what = legend.get(ph.toLowerCase()) ?? (at === order.length - 1 ? "device" : at === order.length - 2 ? "floor" : "");
    if (/floor/.test(what)) return floorTwo(floor);
    if (/port|zone|amp|rack|board|panel|pim/.test(what)) {
      varies = true;
      return ph;
    }
    if (at === order.length - 1 || /device/.test(what)) {
      numbered = true;
      return two(n);
    }
    return at === order.length - 2 ? floorTwo(floor) : ph;
  });
  return numbered && !varies ? text.toUpperCase() : null;
}

function keysOf(host: TagHost, device: Device, n: number): string[] {
  return numberedLabels(host, device).flatMap(({ label, legend }) => {
    const key = keyOf(label, legend, device.buildingFloor, n);
    return key ? [key] : [];
  });
}

/** The number in a door's made name, D-1-02 gives 2; null for a name you gave it. */
function doorNumbers(host: TagHost): Map<string, number> {
  const out = new Map<string, number>();
  if (!host.stencil || !host.sections) return out;
  try {
    for (const door of jobDoors(host as unknown as PanelHost)) {
      const match = new RegExp(`^D-(${FLOOR_IN_TAG})-(\\d+)$`).exec(door.name);
      if (!match || parseFloor(match[1]) !== door.floor) continue;
      for (const member of door.members) out.set(member.id, Number(match[2]));
    }
  } catch {
    // A part-built host (a test, a schedule preview) has no doors to read.
  }
  return out;
}

const byTag = (a: Device, b: Device): number => a.buildingFloor - b.buildingFloor || (numberInTag(a) === null ? 1 : 0) - (numberInTag(b) === null ? 1 : 0) || a.seriesId.localeCompare(b.seriesId) || ownNumber(a) - ownNumber(b) || a.name.localeCompare(b.name);

function build(host: TagHost): Map<string, number> {
  const base = buildWith(host, new Map());
  const held = issuedNumbers(host);
  if (held.size === 0) return base;
  // A Device whose tags still can't carry its own number keeps the number they went out with
  // (issued-numbers.ts), so a Device added after an issue moves instead of pushing it up.
  const pins = new Map<string, number>();
  for (const id of base.keys()) {
    const n = held.get(id);
    const device = host.devices.find((item) => item.id === id);
    if (n !== undefined && device && n !== ownNumber(device)) pins.set(id, n);
  }
  return pins.size > 0 ? buildWith(host, pins) : base;
}

function buildWith(host: TagHost, pins: ReadonlyMap<string, number>): Map<string, number> {
  const doors = doorNumbers(host);
  const keeps = (device: Device): number => ((doors.get(device.id) ?? ownNumber(device)) === ownNumber(device) ? 0 : 1);
  const typed = new Set(runsOf(host).flatMap((run) => (run.label?.trim() ? [run.label.trim().toUpperCase()] : [])));
  const taken = new Set<string>();
  const out = new Map<string, number>();
  for (const device of host.devices.filter((item) => pins.has(item.id)).sort(byTag)) {
    const n = pins.get(device.id)!;
    const keys = keysOf(host, device, n);
    if (keys.some((key) => taken.has(key) || typed.has(key))) continue;
    for (const key of keys) taken.add(key);
    out.set(device.id, n);
  }
  const order = host.devices.filter((device) => device.typical?.kind === "ref" && !out.has(device.id)).sort((a, b) => keeps(a) - keeps(b) || byTag(a, b));
  const moving: Device[] = [];
  for (const device of order) {
    const keys = keysOf(host, device, ownNumber(device));
    if (keys.some((key) => taken.has(key))) moving.push(device);
    else for (const key of keys) taken.add(key);
  }
  // A tag he typed is taken too, so a moved Device never lands on it.
  for (const key of typed) taken.add(key);
  for (const device of moving.sort(byTag)) {
    const door = doors.get(device.id);
    const free = (n: number): boolean => keysOf(host, device, n).every((key) => !taken.has(key));
    let n = door !== undefined && door !== ownNumber(device) && free(door) ? door : ownNumber(device) + 1;
    while (!free(n)) n += 1;
    for (const key of keysOf(host, device, n)) taken.add(key);
    out.set(device.id, n);
  }
  return out;
}

/** The last few hosts' numbers: a schedule asks for every Device's tags in one pass. */
let recent: { parts: readonly unknown[]; numbers: Map<string, number> }[] = [];
let plain = 0;
let building = false;

const partsOf = (host: TagHost): readonly unknown[] => [host.devices, host.typicals, host.cableRuns, host.stencil, host.sections, host.issues];

/** Device id to its moved number, for every Device whose tag would clash. Most jobs: empty. */
export function movedTagNumbers(host: TagHost): Map<string, number> {
  // Reading the doors must never ask for tags again; if it does, it reads plain numbers.
  if (plain > 0 || building) return new Map();
  const parts = partsOf(host);
  const hit = recent.find((item) => item.parts.every((part, at) => part === parts[at]));
  if (hit) return hit.numbers;
  building = true;
  let numbers: Map<string, number>;
  try {
    numbers = build(host);
  } finally {
    building = false;
  }
  recent = [{ parts, numbers }, ...recent].slice(0, 4);
  return numbers;
}

/** The number this Device's cable tags carry: its own, unless a clash moved it. */
export function tagNumber(host: TagHost, device: Device): number {
  return movedTagNumbers(host).get(device.id) ?? ownNumber(device);
}

/** Run with every Device on its own number, as Plot tagged cables before this slice: the Issue dialog's baseline for a job issued then. */
export function withPlainTagNumbers<T>(read: () => T): T {
  plain += 1;
  try {
    return read();
  } finally {
    plain -= 1;
  }
}
