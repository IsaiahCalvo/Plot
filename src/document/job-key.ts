import { placeFreeOverrides, type Overrides } from "./overrides.ts";

/**
 * What a job is made of, for the caches that read the whole job (the set's
 * printed words, the Cable Schedule's runs, the set schedules): every field
 * of the job, less the ones that only say what is on screen. The pick, the
 * Sheet last open, the main Viewports' views, the Schedule open in the dock
 * and the Project's saved-at stamp change nothing these read, nor does the
 * list of who did what (each edit adds a line to it), nor where
 * he dragged a riser label or a wall box, and a key that
 * held them made each pick, Sheet switch or Schedule open work the whole job
 * out again (2026-10-21). The model is never changed in place, so the same
 * parts are the same job.
 */
export function jobKey(host: object): unknown[] {
  const out: unknown[] = [];
  const project = (host as { readonly project?: { readonly name?: unknown } }).project;
  for (const [name, value] of Object.entries(host)) {
    // The job as the pages Plot makes take it, with its Project's name beside it (model.ts `withPatchingSheets`): the
    // same job. Read as another one, every Device's closet was worked out again in each save after an edit.
    if (name === "projectName" && project && project.name === value) continue;
    if (name === "selection" || name === "lastOpenSheetId" || name === "viewportViews" || name === "scheduleView" || name === "activity") continue;
    if (name === "project" && value && typeof value === "object") {
      for (const [field, part] of Object.entries(value)) if (field !== "updatedAt") out.push(field, part);
      continue;
    }
    if (name === "overrides") {
      // Where he put a riser label or a wall box is no part of what these read (overrides.ts): none left is no part at all.
      const free = placeFreeOverrides(value as Overrides);
      if (free) out.push(name, free);
      continue;
    }
    out.push(name, value);
  }
  return out;
}

/**
 * The list as it was when an edit left every item in it alone. A new list of the same things reads as a changed job
 * to every cache keyed on the job: a pick handed back a new, empty Groups list, and each first click worked out every
 * cable of the set again (200 ms on 1,825 Devices).
 */
export function keptList<T>(before: readonly T[], after: readonly T[]): T[] {
  return (before.length === after.length && before.every((item, at) => item === after[at]) ? before : after) as T[];
}

/** Two job keys with the same parts. */
export function sameJob(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/**
 * The kinds of mark no schedule, cable run or closet reads: ink on the plan, and nothing more. A line drawn on a
 * Sheet worked every schedule and cable of the job out again, 150 ms after each stroke on the 24-page sample.
 * A kind left out of this list counts, so a new one is safe until someone looks (test/drawn-marks-keep-schedules.test.ts).
 */
const INK_ONLY: ReadonlySet<string> = new Set(["line", "arrow", "polyline", "rectangle", "circle", "arc", "pen", "curve", "cloud", "image"]);
const counted = new WeakMap<readonly unknown[], readonly unknown[]>();

/** A Sheet's marks less those that are ink only: what the answers worked out from the whole job read of them. */
export function countedShapes(shapes: readonly unknown[]): readonly unknown[] {
  let out = counted.get(shapes);
  if (!out) {
    out = shapes.filter((shape) => !INK_ONLY.has((shape as { readonly geom?: { readonly kind?: string } } | null)?.geom?.kind ?? ""));
    counted.set(shapes, out);
  }
  return out;
}

const drawnSheets = new WeakMap<object, readonly unknown[]>();

/**
 * The job's key for an answer that reads the Sheets he drew and never a page Plot lays out (the cable
 * runs): the Sections stand as their Sheets that are not Plot's own pages. An edit lays the schedule,
 * wall and riser pages out again, which made new Sections, so the runs the settle had just worked out
 * were worked out once more for the Next card's paint: 110 ms of every release and undo on Watchung's
 * 537 Devices.
 */
export function jobKeyLessPlotPages(host: object): unknown[] {
  const key = jobKey(host);
  const at = key.indexOf("sections");
  if (at < 0 || at % 2 !== 0 || !Array.isArray(key[at + 1])) return key;
  const sections = key[at + 1] as readonly { readonly sheets?: readonly { readonly generated?: unknown }[] }[];
  let sheets = drawnSheets.get(sections);
  if (!sheets) {
    sheets = sections.flatMap((section) => (section.sheets ?? []).filter((sheet) => !sheet.generated));
    drawnSheets.set(sections, sheets);
  }
  key.splice(at, 2);
  return [...key, "sheets", ...sheets.flatMap(partsLessNotes)];
}

/**
 * A drawn Sheet's parts but its Notes, which no shared answer reads: a plan's notes find their corner on its
 * first visit, and keyed on the whole Sheet the Next card worked the cable runs out again for it, 39 ms of
 * opening a plan Sheet on Watchung (2026-11-15).
 */
function partsLessNotes(sheet: unknown): readonly unknown[] {
  if (!sheet || typeof sheet !== "object") return [sheet];
  // Asked once per cable: a Sheet never changes in place, so its parts are listed once.
  const known = sheetParts.get(sheet);
  if (known) return known;
  const out: unknown[] = ["sheet"];
  for (const [name, value] of Object.entries(sheet)) {
    if (name === "notes") continue;
    if (name === "shapes" && Array.isArray(value)) out.push(name, ...countedShapes(value));
    else out.push(name, value);
  }
  sheetParts.set(sheet, out);
  return out;
}
const sheetParts = new WeakMap<object, readonly unknown[]>();
