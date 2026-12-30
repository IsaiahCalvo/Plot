import { sectionsBarNotesPlace } from "../notes-place.ts";
import { FLOOR_IN_TAG, floorTwo, parseFloor } from "../floor-label.ts";
import { deviceById } from "../device-index.ts";
import { placeholderOrder, replacePlaceholders } from "./label-placeholders.ts";
import { numberInTag, ownNumber, type Device } from "../device.ts";
import { jobDoors, type PanelHost } from "../panel-layout/doors.ts";
import { labelUnderRule, typicalWiring } from "../typical-gen-input.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { isPimRule } from "./pim-number.ts";
import { labelOnSharedTypical } from "./shared-typical-head.ts";
import { cableFollowsTag } from "./own-tag-cable.ts";
import type { SetIssue } from "../front-matter.ts";
import { issuedNumbers } from "../issued-numbers.ts";
import { runsOf, type LinkLists } from "./types.ts";
import { sharedAnswer } from "../set-schedules/device-reads.ts";
import { tagBuildingOf } from "../tag-buildings.ts";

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

/**
 * What every Device on one Typical shares: its cables, its labels under its own rule and its legend, read once per
 * Typical. Read again for each Device, they were half a second of every edit on a job of 1,825 Devices (KAL-981).
 */
type TypicalLabels = { readonly labels: readonly string[]; readonly codes: readonly string[]; readonly legend: Map<string, string> };
const typicalLabels = new WeakMap<Typical, TypicalLabels>();
function labelsOfTypical(typical: Typical): TypicalLabels {
  let known = typicalLabels.get(typical);
  if (!known) {
    const rule = typical.cableLabelRule.trim();
    const cables = typicalWiring(typical)?.cables ?? [];
    const labels = [...cables.flatMap((cable) => (cable.label?.trim() ? [labelUnderRule(cable.label.trim(), rule, cables)] : [])), ...(rule ? [rule] : [])];
    known = { labels: [...new Set(labels)], codes: cables.map((cable) => cable.code), legend: legendOf(typical) };
    typicalLabels.set(typical, known);
  }
  return known;
}

/** The labels a Device's Typical prints that carry its number: CR-D-xx-yy, DC-D-xx-yy. Not PIM or port labels. */
function numberedLabels(host: TagHost, device: Device): { label: string; legend: Map<string, string> }[] {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  if (!typical) return [];
  const { labels: printed, codes, legend } = labelsOfTypical(typical);
  // One Typical on two Blocks: each Block's cables carry its own letters (shared-typical-head.ts), so GB-1-01's MS-xx-yy
  // is GB-xx-yy, its own to number, not a motion sensor's cable drawn on its detail.
  const labels = printed.map((label) => labelOnSharedTypical(host, device, label));
  const heads = tagHeadsOf(host.devices);
  const own = tagHead(device.name);
  // A label that is another Device's own tag is that Device's cable, drawn on this one's detail: an alarm panel's
  // detail shows its expanders' bus cables as BE-xx-yy. It is not the panel's to number, and counting it sent the
  // panel's own network cable past every expander: BP-1-01's read BP-01-04 beside three expanders on Davion, and
  // BP-01-23 beside 22 on Mountainside (look pass 11, Nov 10).
  const anothers = (label: string): boolean => {
    const head = /^([A-Za-z][A-Za-z0-9]*)-[a-z]{2}-[a-z]{2}$/.exec(label)?.[1]?.toUpperCase();
    return !!head && head !== own && heads.has(head);
  };
  // A label that names its cable after a tag he typed (INT-1's cable is INT-1) carries no number to keep apart (KAL-692).
  const typed = (label: string): boolean => cableFollowsTag(device.name, label.split("-")[0]!, label.slice(label.indexOf("-") + 1), codes);
  return [...new Set(labels)].filter((label) => /^[^-]+-.+/.test(label) && !isPimRule(label) && !anothers(label) && !typed(label) && keyOf(label, legend, 0, 1) !== null).map((label) => ({ label, legend }));
}

/** "BP" of BP-1-01: the head a Device's own tag starts with, upper case. */
const tagHead = (name: string): string => (/^([A-Za-z][A-Za-z0-9]*)-/.exec(name.trim())?.[1] ?? "").toUpperCase();

const tagHeads = new WeakMap<readonly Device[], Set<string>>();

/** Every head the job's Device tags start with, read once per list. */
function tagHeadsOf(devices: readonly Device[]): Set<string> {
  let known = tagHeads.get(devices);
  if (!known) {
    known = new Set();
    for (const device of devices) {
      const head = tagHead(device.name);
      if (head) known.add(head);
    }
    tagHeads.set(devices, known);
  }
  return known;
}

/** A label read into its plain words and the places its floor and number print; null when its number is not the Device's. */
type LabelParts = readonly (string | { readonly is: "floor" | "number" })[];
const FLOOR_PART = { is: "floor" } as const;
const NUMBER_PART = { is: "number" } as const;

function partsOfLabel(label: string, legend: ReadonlyMap<string, string>): LabelParts | null {
  const order = placeholderOrder(label);
  let numbered = false;
  let varies = false;
  const marks: LabelParts[number][] = [];
  const text = replacePlaceholders(label, (ph) => {
    const at = order.indexOf(ph.toLowerCase());
    const what = legend.get(ph.toLowerCase()) ?? (at === order.length - 1 ? "device" : at === order.length - 2 ? "floor" : "");
    let part: LabelParts[number] = ph;
    if (/floor/.test(what)) part = FLOOR_PART;
    else if (/port|zone|amp|rack|board|panel|pim/.test(what)) varies = true;
    else if (at === order.length - 1 || /device/.test(what)) {
      numbered = true;
      part = NUMBER_PART;
    } else if (at === order.length - 2) part = FLOOR_PART;
    if (typeof part === "string") return part;
    marks.push(part);
    return "\u0001";
  });
  if (!numbered || varies) return null;
  return text.split("\u0001").flatMap((words, index) => (index === 0 ? [words.toUpperCase()] : [marks[index - 1]!, words.toUpperCase()]));
}

const labelParts = new WeakMap<ReadonlyMap<string, string>, Map<string, LabelParts | null>>();

/** The tag a label prints for floor and number, upper case; null when its number is not the Device's. */
function keyOf(label: string, legend: ReadonlyMap<string, string>, floor: number, n: number): string | null {
  let known = labelParts.get(legend);
  if (!known) labelParts.set(legend, (known = new Map()));
  let parts = known.get(label);
  if (parts === undefined) known.set(label, (parts = partsOfLabel(label, legend)));
  return parts && parts.map((part) => (typeof part === "string" ? part : part.is === "floor" ? floorTwo(floor) : two(n))).join("").toUpperCase();
}

type NumberedLabel = { readonly label: string; readonly legend: Map<string, string> };

function keysAt(labels: readonly NumberedLabel[], device: Device, n: number): string[] {
  return labels.flatMap(({ label, legend }) => {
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

/**
 * Each Device's place in tag order, read once: the sort asks for a Device's number many times over, and each ask
 * ran the tag pattern again (11 ms of a page settle on a job of 537 Devices, 2026-11-10).
 */
type TagKey = { readonly floor: number; readonly unnumbered: number; readonly series: string; readonly own: number; readonly name: string };
const tagKey = (device: Device): TagKey => {
  const inTag = numberInTag(device);
  return { floor: device.buildingFloor, unnumbered: inTag === null ? 1 : 0, series: device.seriesId, own: inTag ?? device.sequence, name: device.name };
};
const byTagKey = (a: TagKey, b: TagKey): number => a.floor - b.floor || a.unnumbered - b.unnumbered || a.series.localeCompare(b.series) || a.own - b.own || a.name.localeCompare(b.name);

function build(host: TagHost): Map<string, number> {
  const base = buildWith(host, new Map());
  const held = issuedNumbers(host);
  if (held.size === 0) return base;
  // A Device whose tags still can't carry its own number keeps the number they went out with
  // (issued-numbers.ts), so a Device added after an issue moves instead of pushing it up.
  const pins = new Map<string, number>();
  for (const id of base.keys()) {
    const n = held.get(id);
    const device = deviceById(host.devices, id);
    if (n !== undefined && device && n !== ownNumber(device)) pins.set(id, n);
  }
  return pins.size > 0 ? buildWith(host, pins) : base;
}

function buildWith(host: TagHost, pins: ReadonlyMap<string, number>): Map<string, number> {
  const doors = doorNumbers(host);
  // A Device's labels, read once: a moved one tries number after number.
  const labeled = new Map<Device, NumberedLabel[]>();
  const keysOf = (device: Device, n: number): string[] => {
    let labels = labeled.get(device);
    if (!labels) labeled.set(device, (labels = numberedLabels(host, device)));
    return keysAt(labels, device, n);
  };
  const places = new Map<Device, TagKey>();
  const keyFor = (device: Device): TagKey => {
    let key = places.get(device);
    if (!key) places.set(device, (key = tagKey(device)));
    return key;
  };
  const byTag = (a: Device, b: Device): number => byTagKey(keyFor(a), keyFor(b));
  const keeps = (device: Device): number => ((doors.get(device.id) ?? keyFor(device).own) === keyFor(device).own ? 0 : 1);
  const typed = new Set(runsOf(host).flatMap((run) => (run.label?.trim() ? [run.label.trim().toUpperCase()] : [])));
  // A cable tag names one cable inside its Building, as a Device tag does (tag-buildings.ts): the Gym's C-1-01 runs
  // C-01-01 beside North Hall's C-01-01, and the schedules' Building column tells them apart. Read as one job, the
  // Gym's cables moved past every other building's: its C-1-01 printed C-01-09 (campus bughunt, Nov 17). A Device
  // with no Building could be in any, so its tags clash with every Building's; a typed tag clashes with all too.
  const buildings = new Map<Device, string>();
  const buildingOf = (device: Device): string => {
    let building = buildings.get(device);
    if (building === undefined) buildings.set(device, (building = tagBuildingOf(device, host.sections).replace(/\s+/g, " ").toUpperCase()));
    return building;
  };
  const holders = new Map<string, Set<string>>();
  const taken = {
    has: (key: string, device: Device | null): boolean => {
      const held = holders.get(key);
      const building = device ? buildingOf(device) : "";
      return !!held && (held.has(building) || held.has("") || (building === "" && held.size > 0));
    },
    add: (key: string, device: Device | null): void => {
      holders.set(key, (holders.get(key) ?? new Set()).add(device ? buildingOf(device) : ""));
    },
  };
  const out = new Map<string, number>();
  for (const device of host.devices.filter((item) => pins.has(item.id)).sort(byTag)) {
    const n = pins.get(device.id)!;
    const keys = keysOf(device, n);
    if (keys.some((key) => taken.has(key, device) || typed.has(key))) continue;
    for (const key of keys) taken.add(key, device);
    out.set(device.id, n);
  }
  const order = host.devices.filter((device) => device.typical?.kind === "ref" && !out.has(device.id)).sort((a, b) => keeps(a) - keeps(b) || byTag(a, b));
  const moving: Device[] = [];
  for (const device of order) {
    const keys = keysOf(device, ownNumber(device));
    if (keys.some((key) => taken.has(key, device))) moving.push(device);
    else for (const key of keys) taken.add(key, device);
  }
  // A tag he typed is taken too, so a moved Device never lands on it.
  for (const key of typed) taken.add(key, null);
  for (const device of moving.sort(byTag)) {
    const door = doors.get(device.id);
    const free = (n: number): boolean => keysOf(device, n).every((key) => !taken.has(key, device));
    let n = door !== undefined && door !== ownNumber(device) && free(door) ? door : ownNumber(device) + 1;
    while (!free(n)) n += 1;
    for (const key of keysOf(device, n)) taken.add(key, device);
    out.set(device.id, n);
  }
  return out;
}

let plain = 0;
let building = false;

const partsOf = (host: TagHost): readonly unknown[] => [host.devices, host.typicals, host.cableRuns, host.stencil, host.sections && sectionsBarNotesPlace(host.sections), host.issues];

/** The last few jobs' numbers, shared by every schedule's watch: a schedule asks for every Device's tags in one pass. */
const sharedNumbers = sharedAnswer((host: TagHost): Map<string, number> => {
  building = true;
  try {
    return build(host);
  } finally {
    building = false;
  }
}, partsOf);

/** Device id to its moved number, for every Device whose tag would clash. Most jobs: empty. */
export function movedTagNumbers(host: TagHost): Map<string, number> {
  // Reading the doors must never ask for tags again; if it does, it reads plain numbers.
  if (plain > 0 || building) return new Map();
  return sharedNumbers(host);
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
