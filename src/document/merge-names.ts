/**
 * Two writers each add a thing to one job at the same moment (merge-outside.ts), and both number it from the same
 * job: two cameras come out as C-1-07, two Layers as "Layer 1", two Typicals as N1. Each has an id of its own, so
 * the merge kept both and the job had one tag, name or code twice, with no word. The saved one keeps its own; the
 * new thing on this desk, which no file holds yet, takes the next free one before the two are put together.
 */
import { deviceTagBuilding, formatDeviceName, nextSequence, sequenceInName, sheetBuildingsOf, withTagBuildings, type Device, type TagCounters } from "./device.ts";
import { nextLayerName } from "./layer-actions.ts";
import type { PlotDocument } from "./model.ts";
import { tagTakenBy } from "./tag-buildings.ts";
import { withTypeRefs } from "./typical-numbers.ts";
import { nextTypicalNumber, typicalCode, type Typical } from "./typicals.ts";

export type SettledNames = {
  readonly document: PlotDocument;
  /** What this desk's new things are called now: "C-1-07" to "C-1-08". */
  readonly changed: readonly { readonly from: string; readonly to: string }[];
};

type Named = { readonly id: string; readonly name: string };

const fold = (name: string): string => name.trim().toLowerCase();

const idsOf = (list: readonly { readonly id: string }[]): Set<string> => new Set(list.map((item) => item.id));

/** The highest number either side gave: a number once given is never given again. */
export function higherCounters(a: TagCounters | undefined, b: TagCounters | undefined): TagCounters {
  const out: Record<string, number> = { ...a };
  for (const [key, count] of Object.entries(b ?? {})) out[key] = Math.max(out[key] ?? 0, count);
  return out;
}

/** "Fire" to "Fire 2", within the 60 letters a name may have. */
function nextName(name: string, taken: ReadonlySet<string>): string {
  for (let n = 2; ; n += 1) {
    const next = `${name.slice(0, 60 - ` ${n}`.length).trimEnd()} ${n}`;
    if (!taken.has(fold(next))) return next;
  }
}

/** This desk's new items whose name the other side gave to something else meanwhile, renamed. */
function settleNames<T extends Named>(base: readonly Named[], mine: readonly T[], theirs: readonly Named[], changed: { from: string; to: string }[]): readonly T[] {
  const known = idsOf(base);
  const theirIds = idsOf(theirs);
  const theirNames = new Set(theirs.map((item) => fold(item.name)));
  const taken = new Set([...theirNames, ...mine.map((item) => fold(item.name))]);
  let moved = false;
  const next = mine.map((item) => {
    if (known.has(item.id) || theirIds.has(item.id) || !theirNames.has(fold(item.name))) return item;
    const plain = /^layer \d+$/i.test(item.name) ? nextLayerName([...taken].map((name) => ({ name }))) : nextName(item.name, taken);
    taken.add(fold(plain));
    changed.push({ from: item.name, to: plain });
    moved = true;
    return { ...item, name: plain };
  });
  return moved ? next : mine;
}

/**
 * One value, as a file holds it: the order of a record's fields does not count (a job read from its file has them in
 * another order than one still on the desk), and a field with nothing in it is no field.
 */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key of Object.keys(left)) if (!sameValue(left[key], right[key])) return false;
  for (const key of Object.keys(right)) if (right[key] !== undefined && left[key] === undefined) return false;
  return true;
}

/**
 * Each side dropped the same Block for the first time, so each copied its Typical out of the library: one Typical under
 * two ids. This desk takes the saved one's id, or the job would hold it twice and the Block's own Typical would clash.
 */
function shareTypicals(base: PlotDocument, mine: PlotDocument, theirs: PlotDocument): PlotDocument {
  const known = idsOf(base.typicals);
  const mineIds = idsOf(mine.typicals);
  const fresh = theirs.typicals.filter((item) => !known.has(item.id) && !mineIds.has(item.id));
  if (fresh.length === 0) return mine;
  const theirIds = idsOf(theirs.typicals);
  const twins = new Map<string, string>();
  for (const item of mine.typicals) {
    if (known.has(item.id) || theirIds.has(item.id) || !item.library) continue;
    const twin = fresh.find((other) => sameValue({ ...other, id: item.id }, item) && ![...twins.values()].includes(other.id));
    if (twin) twins.set(item.id, twin.id);
  }
  if (twins.size === 0) return mine;
  return withIds(mine, twins) as PlotDocument;
}

/** Longer than any id or list of ids: a plan's picture, which is never read through. */
const ID_TEXT_MAX = 400;

/** The same value with each id swapped wherever it stands. A part with none of them stays the very same object. */
function withIds(value: unknown, ids: ReadonlyMap<string, string>): unknown {
  if (typeof value === "string") {
    if (value.length > ID_TEXT_MAX) return value;
    let text = value;
    for (const [from, to] of ids) if (text.includes(from)) text = text.replaceAll(from, to);
    return text;
  }
  if (Array.isArray(value)) {
    const next = value.map((item) => withIds(item, ids));
    return next.some((item, index) => item !== value[index]) ? next : value;
  }
  if (typeof value !== "object" || value === null) return value;
  let moved = false;
  const next: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const now = withIds(item, ids);
    const name = withIds(key, ids) as string;
    if (now !== item || name !== key) moved = true;
    next[name] = now;
  }
  return moved ? next : value;
}

function settleTypicals(base: PlotDocument, mine: PlotDocument, theirs: PlotDocument, changed: { from: string; to: string }[]): readonly Typical[] {
  const known = idsOf(base.typicals);
  const theirIds = idsOf(theirs.typicals);
  const theirCodes = new Set(theirs.typicals.map(typicalCode));
  const codes = new Map<string, string>();
  let next: Typical[] = [...mine.typicals];
  for (const item of mine.typicals) {
    if (known.has(item.id) || theirIds.has(item.id) || !theirCodes.has(typicalCode(item))) continue;
    const number = nextTypicalNumber([...theirs.typicals, ...next], item.family);
    const now = { ...item, number };
    next = next.map((each) => (each.id === item.id ? now : each));
    codes.set(typicalCode(item), typicalCode(now));
    changed.push({ from: typicalCode(item), to: typicalCode(now) });
  }
  return codes.size === 0 ? mine.typicals : withTypeRefs(next, codes);
}

function settleTags(base: PlotDocument, mine: PlotDocument, theirs: PlotDocument, changed: { from: string; to: string }[]): readonly Device[] {
  const known = idsOf(base.devices);
  const theirIds = idsOf(theirs.devices);
  const fresh = theirs.devices.filter((device) => base.devices.find((old) => old.id === device.id)?.name !== device.name);
  if (fresh.length === 0) return mine.devices;
  const sections = [...theirs.sections, ...mine.sections];
  const counters = higherCounters(theirs.tagCounters, mine.tagCounters);
  let next: Device[] = [...mine.devices];
  for (const device of mine.devices) {
    if (known.has(device.id) || theirIds.has(device.id) || !tagTakenBy(fresh, device, device.name, sections)) continue;
    const series = mine.stencil.series.find((item) => item.id === device.seriesId);
    // A tag typed by hand is his word for it, not Plot's count: the merge asks him instead.
    if (!series || sequenceInName(device.name, series, device.buildingFloor) !== device.sequence) continue;
    const moved = withTagBuildings(sheetBuildingsOf(sections), () => {
      const all = [...theirs.devices, ...next.filter((item) => !theirIds.has(item.id))];
      const sequence = nextSequence(all, series.id, device.buildingFloor, series, counters, deviceTagBuilding(device));
      return { ...device, sequence, name: formatDeviceName(series, device.buildingFloor, sequence) };
    });
    next = next.map((item) => (item.id === device.id ? moved : item));
    changed.push({ from: device.name, to: moved.name });
  }
  return next;
}

/** `mine` with a name of its own for each thing it added that the other side's new things took the name of. */
export function settleNewNames(base: PlotDocument, own: PlotDocument, theirs: PlotDocument): SettledNames {
  const mine = shareTypicals(base, own, theirs);
  const changed: { from: string; to: string }[] = [];
  const layers = settleNames(base.layers, mine.layers, theirs.layers, changed);
  const layerSets = settleNames(base.layerSets ?? [], mine.layerSets ?? [], theirs.layerSets ?? [], changed);
  const typicals = settleTypicals(base, mine, theirs, changed);
  const devices = settleTags(base, mine, theirs, changed);
  if (changed.length === 0) return { document: mine, changed };
  return { document: { ...mine, layers, ...(mine.layerSets ? { layerSets } : {}), typicals, devices }, changed };
}

/** A tag typed by hand on both sides at once: two Devices, one tag, and no way to say which was meant. */
export function sameNewTag(base: PlotDocument, mine: PlotDocument, theirs: PlotDocument, merged: PlotDocument): string | null {
  const was = new Map(base.devices.map((device) => [device.id, device.name]));
  const mineBy = new Map(mine.devices.map((device) => [device.id, device.name]));
  const theirBy = new Map(theirs.devices.map((device) => [device.id, device.name]));
  const news = merged.devices.filter((device) => was.get(device.id) !== device.name && mineBy.get(device.id) === device.name && theirBy.get(device.id) !== device.name);
  for (const device of news) {
    const twin = tagTakenBy(merged.devices, device, device.name, merged.sections);
    // Twins this desk already had are his own business: only one the other side brought in is new.
    if (twin && mineBy.get(twin.id) !== twin.name) return device.name;
  }
  return null;
}

/** "C-1-07 was taken on another computer, so yours is C-1-08 now." */
export function settledWords(changed: SettledNames["changed"]): string {
  const first = changed[0];
  if (!first) return "";
  const more = changed.length - 1;
  return `${first.from} was added somewhere else too, so yours is ${first.to} now.${more > 0 ? ` ${more} more changed the same way.` : ""}`;
}
