import { FLOOR_IN_TAG, parseFloor } from "./floor-label.ts";
import { deviceTagBuilding, tagCounterKey, type Device, type Series, type SheetBuildings, type Stencil, type TagCounters } from "./device.ts";

/**
 * Tags are never reused (critique 8, owner's rule). The PLT keeps the highest
 * number ever given per Series and floor; deleting C-1-106 leaves it at 106,
 * so the next drop is C-1-107. It is only ever raised: by a drop, a copy, an
 * Excel row, or a tag typed by hand. Undo restores it because it lives in the
 * document snapshot.
 */

function escapeTagText(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type SeriesPattern = { readonly re: RegExp; readonly floorGroup: number; readonly sequenceGroup: number } | null;

/** One compiled pattern per Series object: every edit reads every Device's tag against every Series. */
const patterns = new WeakMap<Series, SeriesPattern>();

function seriesPattern(series: Series): SeriesPattern {
  if (patterns.has(series)) return patterns.get(series)!;
  let floorGroup = -1;
  let sequenceGroup = -1;
  let group = 0;
  const parts = series.pieces.map((piece) => {
    if (piece.kind === "text") return escapeTagText(piece.value);
    group += 1;
    if (piece.kind === "floor") {
      floorGroup = group;
      return `(${FLOOR_IN_TAG})`;
    }
    sequenceGroup = group;
    return "(\\d+)";
  });
  const pattern = sequenceGroup < 0 || floorGroup < 0 ? null : { re: new RegExp(`^${parts.join("-")}$`, "i"), floorGroup, sequenceGroup };
  patterns.set(series, pattern);
  return pattern;
}

/** The floor and number a tag reads as in this Series ("C-2-07" is floor 2, 7), else null. */
export function tagInSeries(name: string, series: Series): { floor: number; sequence: number } | null {
  const pattern = seriesPattern(series);
  if (!pattern) return null;
  const match = pattern.re.exec(name.trim());
  if (!match) return null;
  const floor = parseFloor(match[pattern.floorGroup]);
  const sequence = Number(match[pattern.sequenceGroup]);
  if (floor === null || !Number.isInteger(sequence) || sequence < 1) return null;
  return { floor, sequence };
}

/**
 * The counters raised to cover every Device that exists now. Returns the same
 * object when nothing rose, so an unchanged document stays unchanged.
 */
export function raiseTagCounters(stencil: Stencil, devices: readonly Device[], counters: TagCounters | undefined, buildings?: SheetBuildings): TagCounters {
  const base = counters ?? {};
  let next: Record<string, number> | null = null;
  const raise = (key: string, value: number): void => {
    if (!Number.isInteger(value) || value < 1) return;
    const have = (next ?? base)[key] ?? 0;
    if (value <= have) return;
    next ??= { ...base };
    next[key] = value;
  };
  for (const device of devices) {
    // The whole floor's mark rises as before; a Device in a building also raises its building's own (job 150 gap 3).
    const building = deviceTagBuilding(device, buildings);
    raise(tagCounterKey(device.seriesId, device.buildingFloor), device.sequence);
    if (building) raise(tagCounterKey(device.seriesId, device.buildingFloor, building), device.sequence);
    for (const series of stencil.series) {
      const typed = tagInSeries(device.name, series);
      if (!typed) continue;
      raise(tagCounterKey(series.id, typed.floor), typed.sequence);
      if (building) raise(tagCounterKey(series.id, typed.floor, building), typed.sequence);
    }
  }
  return next ?? base;
}

/** A saved counter set, or empty; anything unreadable is dropped, never trusted. */
export function parseTagCounters(value: unknown): TagCounters {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [key, count] of Object.entries(value as Record<string, unknown>)) {
    if (typeof count === "number" && Number.isInteger(count) && count >= 1 && /^.+@\d+$/.test(key)) out[key] = count;
  }
  return out;
}

/**
 * The counters after a delete that closed its gap (resequence): the Devices after the deleted one moved down a number,
 * so the top number of the run is empty, and the next new Device takes it, as `device grid`, `device along` and a drop
 * all read the counter. Simon & Schuster (blind test set 3, job 03 bug 2) deleted HRN-1-28 to 39 of 71, the rest moved
 * to 28 to 59, and the next grid's copies began at HRN-1-72, so the tags skipped 60 to 71. Deleting the highest tag
 * still retires its number (critique 8), and so does a number a gap delete retired above the run.
 */
export function countersAfterResequence(stencil: Stencil, before: readonly Device[], after: readonly Device[], deleted: Device, counters: TagCounters | undefined): TagCounters | undefined {
  const series = stencil.series.find((one) => one.id === deleted.seriesId);
  if (!counters || !series || series.acrossJob) return counters;
  const building = deviceTagBuilding(deleted);
  const floor = deleted.buildingFloor;
  const high = (list: readonly Device[], only: string): number => {
    let top = 0;
    for (const device of list) {
      if (only && deviceTagBuilding(device) !== only && deviceTagBuilding(device) !== "") continue;
      if (device.seriesId === series.id && device.buildingFloor === floor) top = Math.max(top, device.sequence);
      const typed = tagInSeries(device.name, series);
      if (typed && typed.floor === floor) top = Math.max(top, typed.sequence);
    }
    return top;
  };
  let next: Record<string, number> | null = null;
  for (const only of building ? ["", building] : [""]) {
    const key = tagCounterKey(series.id, floor, only);
    const have = counters[key];
    if (have === undefined) continue;
    const was = high(before, only);
    const now = high(after, only);
    if (deleted.sequence >= was || have > was || now >= have || now < 1) continue;
    next ??= { ...counters };
    next[key] = now;
  }
  return next ?? counters;
}
