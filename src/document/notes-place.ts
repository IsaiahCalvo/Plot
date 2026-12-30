import { countedShapes, sameJob } from "./job-key.ts";

/**
 * Where a Sheet's notes list sits is no part of what the set says. Plot finds each list a clear corner on the first
 * look at its Sheet (sheet/notes-settle.ts), which makes a new Sheet, a new Section and a new job: whatever is kept
 * for a job must not be worked out again for that.
 */

/** Where the list sits and how big its box is: what Plot settles, and he drags. The schedules read its words alone. */
const NOTES_PLACE = new Set(["xIn", "yIn", "widthIn", "heightIn", "manualHeight", "placed"]);

/** Two Sheets that differ only in where their notes list sits, or in marks that are ink only (countedShapes). */
export function sameButNotesPlace(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const names = Object.keys(a);
  if (names.length !== Object.keys(b).length) return false;
  for (const name of names) {
    if (a[name] === b[name]) continue;
    if (name === "shapes" && Array.isArray(a[name]) && Array.isArray(b[name])) {
      // A line or a pen stroke is no part of any schedule.
      if (sameJob(countedShapes(a[name]), countedShapes(b[name]))) continue;
      return false;
    }
    if (name !== "notes") return false;
    const was = a[name] as Record<string, unknown> | null;
    const now = b[name] as Record<string, unknown> | null;
    if (!was || !now || typeof was !== "object" || typeof now !== "object") return false;
    // A list Plot has just found a corner for gains its "placed": asked of either list's parts.
    if (![...new Set([...Object.keys(was), ...Object.keys(now)])].every((part) => NOTES_PLACE.has(part) || was[part] === now[part])) return false;
  }
  return true;
}

type SectionLike = { readonly sheets: readonly object[] };

/** Two jobs' Sections with nothing but notes lists moved between them. */
export function sameButNotesPlaces(a: readonly SectionLike[], b: readonly SectionLike[]): boolean {
  if (a === b) return true;
  return a.length === b.length && a.every((was, at) => {
    const now = b[at]!;
    if (was === now) return true;
    const names = Object.keys(was) as (keyof SectionLike)[];
    return names.length === Object.keys(now).length
      && names.every((name) => name === "sheets" || was[name] === now[name])
      && was.sheets.length === now.sheets.length
      && was.sheets.every((sheet, i) => sheet === now.sheets[i] || sameButNotesPlace(sheet as Record<string, unknown>, now.sheets[i] as Record<string, unknown>));
  });
}

/** The first Sections seen of each run that differs in notes places alone, so a cache can compare them with ===. */
let stands: { last: readonly SectionLike[]; readonly stand: readonly SectionLike[] } | null = null;
export function sectionsBarNotesPlace<T extends readonly SectionLike[]>(sections: T): T {
  if (stands && sameButNotesPlaces(stands.last, sections)) stands.last = sections;
  else stands = { last: sections, stand: sections };
  return stands.stand as T;
}
