/**
 * First and last name for Settings > General > Profile (KAL-907), Survey's
 * profileNameParts.js: the Kal Voe account keeps them in its user metadata
 * (first_name, last_name). Accounts made with Google, and older ones, keep only
 * full_name or name, so the full name is split: the first word, then the rest.
 */
export type ProfileName = { readonly first: string; readonly last: string };

export function profileNameParts(meta: Record<string, unknown> | null | undefined): ProfileName {
  const first = String(meta?.first_name || "").trim();
  const last = String(meta?.last_name || "").trim();
  if (first || last) return { first, last };
  const full = String(meta?.full_name || meta?.name || "").trim().replace(/\s+/g, " ");
  if (!full) return { first: "", last: "" };
  const space = full.indexOf(" ");
  return space < 0 ? { first: full, last: "" } : { first: full.slice(0, space), last: full.slice(space + 1) };
}

/** The metadata Survey writes when a name is saved (AccountSettings handleSaveChanges). */
export function profileNameMetadata(first: string, last: string): { first_name: string; last_name: string; full_name: string } {
  const a = first.trim();
  const b = last.trim();
  return { first_name: a, last_name: b, full_name: `${a} ${b}` };
}

/** Survey's check before a save: both parts, after trimming. */
export function profileNameProblem(first: string, last: string): string {
  return first.trim() && last.trim() ? "" : "Enter a first and last name.";
}
