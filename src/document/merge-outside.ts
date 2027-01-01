/**
 * Two writers, one job file. The desk holds edits made since it last read the file (`mine`), and
 * the `plot` command line has written the file meanwhile (`theirs`). Both started from `base`.
 *
 * A three-way merge, as git does for text, on the job's own shape: a field one side changed takes
 * that side's value; lists of things with ids (Devices, Sheets, Shapes, cables) merge thing by
 * thing. Where both sides changed the same field to different values there is no safe answer, and
 * the merge gives null: the desk then asks him, as it always has.
 */
import { higherCounters, sameNewTag, sameValue as same, settleNewNames, type SettledNames } from "./merge-names.ts";
import type { PlotDocument } from "./model.ts";

type Json = unknown;

class Clash extends Error {}

/** Where the last merge clashed, for tests and logs: a path like sections/B/sheets/B1/name. */
let clashAt: string[] = [];
export const lastClashAt = (): string => clashAt.join("/");

/** The new things the last merge gave another name, because the other side had added one of that name. */
let settled: SettledNames["changed"] = [];
export const lastSettledNames = (): SettledNames["changed"] => settled;

/** What the tab shows, not what the job is: the desk's own always wins, and never clashes. */
const VIEW_KEYS = new Set(["selection", "lastOpenSheetId", "viewportViews", "scheduleView"]);

const isRecord = (value: Json): value is Record<string, Json> => typeof value === "object" && value !== null && !Array.isArray(value);

const isPlain = (record: Record<string, Json>): boolean => Object.values(record).every((value) => value === null || typeof value !== "object");

/** A list whose every item is a thing with its own name in the job, so it can merge item by item. */
function idsOf(list: Json): string[] | null {
  if (!Array.isArray(list)) return null;
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    // A Section is known by its letter; every other thing by its id.
    const id = isRecord(item) ? (typeof item.id === "string" ? item.id : typeof item.letter === "string" ? `letter ${item.letter}` : null) : null;
    if (id === null || seen.has(id)) return null;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

function mergeLists(base: Json[], mine: Json[], theirs: Json[], baseIds: string[], mineIds: string[], theirIds: string[]): Json[] {
  const byId = (list: Json[], ids: string[]): Map<string, Json> => new Map(ids.map((id, index) => [id, list[index]]));
  const b = byId(base, baseIds);
  const m = byId(mine, mineIds);
  const t = byId(theirs, theirIds);
  const kept = (ids: string[], other: Map<string, Json>): string[] => ids.filter((id) => b.has(id) && other.has(id));
  // The order both sides still share: a side that moved things about wins if the other left the order alone.
  const baseOrder = baseIds.filter((id) => m.has(id) && t.has(id));
  const mineOrder = kept(mineIds, t);
  const theirOrder = kept(theirIds, m);
  const mineMoved = !same(mineOrder, baseOrder);
  const theirsMoved = !same(theirOrder, baseOrder);
  if (mineMoved && theirsMoved && !same(mineOrder, theirOrder)) throw new Clash();

  const out: Json[] = [];
  const done = new Set<string>();
  const take = (id: string): void => {
    if (done.has(id)) return;
    done.add(id);
    const inBase = b.has(id);
    const inMine = m.has(id);
    const inTheirs = t.has(id);
    if (inMine && inTheirs) {
      out.push(inBase ? merge(b.get(id), m.get(id), t.get(id), id) : same(m.get(id), t.get(id)) ? m.get(id) : clash());
    } else if (inMine) {
      // Theirs has no such thing: new on the desk, or deleted outside. A delete of a thing the desk changed is a clash.
      if (!inBase) out.push(m.get(id));
      else if (!same(b.get(id), m.get(id))) throw new Clash();
    } else if (inTheirs) {
      if (!inBase) out.push(t.get(id));
      else if (!same(b.get(id), t.get(id))) throw new Clash();
    }
  };
  // Walk the side whose order stands; the other side's new things go in after the thing they followed there.
  const lead = mineMoved ? mineIds : theirIds;
  const follow = mineMoved ? theirIds : mineIds;
  const leadHas = mineMoved ? m : t;
  const after = new Map<string | null, string[]>();
  let anchor: string | null = null;
  for (const id of follow) {
    if (leadHas.has(id)) anchor = id;
    else if (!b.has(id)) after.set(anchor, [...(after.get(anchor) ?? []), id]);
  }
  for (const id of after.get(null) ?? []) take(id);
  for (const id of lead) {
    take(id);
    for (const added of after.get(id) ?? []) take(added);
  }
  for (const id of follow) if (b.has(id) && !leadHas.has(id)) take(id);
  return out;
}

function clash(): never {
  throw new Clash();
}

function merge(base: Json, mine: Json, theirs: Json, at: string): Json {
  clashAt.push(at);
  const out = mergeAt(base, mine, theirs);
  clashAt.pop();
  return out;
}

function mergeAt(base: Json, mine: Json, theirs: Json): Json {
  if (same(mine, theirs)) return mine;
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  // A record of plain values (a spot's x and y, a size, a color) is one value: x from one side and
  // y from the other would be a place neither of them chose.
  if (isRecord(mine) && isRecord(theirs) && !(isPlain(mine) && isPlain(theirs))) {
    const from = isRecord(base) ? base : {};
    const out: Record<string, Json> = {};
    // Mine's keys first, in mine's order, so a merged file reads like the desk's own.
    for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const value = merge(from[key], mine[key], theirs[key], key);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  const mineIds = idsOf(mine);
  const theirIds = idsOf(theirs);
  const baseIds = base === undefined ? [] : idsOf(base);
  if (mineIds && theirIds && baseIds) return mergeLists((base as Json[] | undefined) ?? [], mine as Json[], theirs as Json[], baseIds, mineIds, theirIds);
  throw new Clash();
}

/**
 * The job with both the desk's edits and the outside edit in it, or null when the two changed the
 * same thing. `base` is the job as the desk last read or wrote it.
 */
export function mergeOutsideEdit(base: PlotDocument, own: PlotDocument, theirs: PlotDocument): PlotDocument | null {
  clashAt = [];
  settled = [];
  try {
    const { document: mine, changed } = settleNewNames(base, own, theirs);
    const b = base as unknown as Record<string, Json>;
    const m = mine as unknown as Record<string, Json>;
    const t = theirs as unknown as Record<string, Json>;
    const out: Record<string, Json> = {};
    for (const key of new Set([...Object.keys(m), ...Object.keys(t)])) {
      if (VIEW_KEYS.has(key)) {
        if (m[key] !== undefined) out[key] = m[key];
        continue;
      }
      if (key === "project" && isRecord(m.project) && isRecord(t.project)) {
        // Each save stamps the time: the later stamp stands, and is no clash.
        const stamp = [m.project.updatedAt, t.project.updatedAt].filter((at): at is string => typeof at === "string").sort().pop();
        const strip = (project: Json): Json => (isRecord(project) ? { ...project, updatedAt: null } : project);
        const merged = merge(strip(b.project), strip(m.project), strip(t.project), "project") as Record<string, Json>;
        out.project = { ...merged, updatedAt: stamp ?? merged.updatedAt };
        continue;
      }
      if (key === "tagCounters" && !same(m[key], b[key]) && !same(t[key], b[key])) {
        out[key] = higherCounters(m[key] as PlotDocument["tagCounters"], t[key] as PlotDocument["tagCounters"]);
        continue;
      }
      const value = merge(b[key], m[key], t[key], key);
      if (value !== undefined) out[key] = value;
    }
    const twin = sameNewTag(base, mine, theirs, out as unknown as PlotDocument);
    if (twin !== null) {
      clashAt = ["devices", twin];
      return null;
    }
    settled = changed;
    return out as unknown as PlotDocument;
  } catch (error) {
    if (error instanceof Clash) return null;
    throw error;
  }
}

/** Whether the file differs from what this tab last knew only in where it is shared: his own Share, not somebody's edit. */
export function onlyShareMoved(known: PlotDocument, file: PlotDocument): boolean {
  if (same(known.project.suite, file.project.suite)) return false;
  const work = (document: PlotDocument) => ({ ...document, activity: null, selection: null, project: { ...document.project, suite: null, updatedAt: "" } });
  return same(work(known), work(file));
}
