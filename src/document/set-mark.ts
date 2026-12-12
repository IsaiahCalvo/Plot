/**
 * A short mark of everything in a job that can change what prints, kept on an issue when it goes out. The Next
 * card reads it to say "Revision N is out" or "Issue the changes": Device marks alone missed a typed schedule
 * cell or a note (2026-11-10). It is a hash, so it says that the set changed, never what changed.
 */

/** Left out: the issues themselves and what an issue writes, and working state that prints nothing. */
/** Also `tagKept`: the desk's own memory of where it last set a bubble, written outside undo (a rename and its undo left 37 of them behind on Sample School). */
const SKIP = new Set(["issues", "revisions", "revisionsFrom", "basisLine", "selection", "lastOpenSheetId", "scheduleView", "project", "views", "tagCounters", "updatedAt", "tagKept", "lockedSources"]);

/** A plan's own bytes: the picture does not change under a job, and hashing megabytes per edit is slow. */
const LONG = 4000;

function empty(item: unknown): boolean {
  if (item === undefined || item === null || item === false || item === "") return true;
  if (Array.isArray(item)) return item.length === 0;
  return typeof item === "object" && Object.keys(item as object).length === 0;
}

/** One text for one job state: keys in order, since a Sheet built again on open lists the same keys another way. */
function canon(value: unknown, out: string[]): void {
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > LONG) out.push(`"long:${value.length}"`);
    else out.push(JSON.stringify(value) ?? "null");
    return;
  }
  if (Array.isArray(value)) {
    out.push("[");
    for (const item of value) {
      canon(item, out);
      out.push(",");
    }
    out.push("]");
    return;
  }
  out.push("{");
  for (const key of Object.keys(value).sort()) {
    const item = (value as Record<string, unknown>)[key];
    // A saved job drops a `false` or an empty slot the job in hand still carries (a terminal's blockStart), and
    // opening one fills in empty lists (the riser's hiddenSystems): nothing is the same thing however it is spelled.
    if (SKIP.has(key) || empty(item)) continue;
    out.push(JSON.stringify(key), ":");
    // "Lock the pages that go out" runs after the issue is recorded and writes each page's lock here: the set
    // that went out is the same set, so only which page Plot draws counts (hard walk 2026-11-10: a job read
    // "Issue the changes" the moment it was issued).
    if (key === "generated" && item !== null && typeof item === "object" && !Array.isArray(item)) {
      const { state: _state, lock: _lock, ...mark } = item as Record<string, unknown>;
      canon(mark, out);
      out.push(",");
      continue;
    }
    canon(item, out);
    out.push(",");
  }
  out.push("}");
}

export function setMark(document: object): string {
  const parts: string[] = [];
  canon(document, parts);
  const text = parts.join("");
  // FNV-1a, twice with two seeds: 64 bits is plenty to tell one job state from the next.
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}
