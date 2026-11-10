import { placeFreeOverrides, type Overrides } from "./overrides.ts";

/**
 * What a job is made of, for the caches that read the whole job (the set's
 * printed words, the Cable Schedule's runs, the set schedules): every field
 * of the job, less the ones that only say what is on screen. The pick, the
 * Sheet last open, the main Viewports' views, the Schedule open in the dock
 * and the Project's saved-at stamp change nothing these read, nor does where
 * he dragged a riser label or a wall box, and a key that
 * held them made each pick, Sheet switch or Schedule open work the whole job
 * out again (2026-10-21). The model is never changed in place, so the same
 * parts are the same job.
 */
export function jobKey(host: object): unknown[] {
  const out: unknown[] = [];
  for (const [name, value] of Object.entries(host)) {
    if (name === "selection" || name === "lastOpenSheetId" || name === "viewportViews" || name === "scheduleView") continue;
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

/** Two job keys with the same parts. */
export function sameJob(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}
