import { emptyRevisionRow, REVISION_ROW_COUNT, type RevisionRow } from "./sheet.ts";

/**
 * The title block's revision rows as a list (critique 7): add, delete and
 * reorder, each one step. The strip keeps its five slots and prints them top
 * to bottom as before; a list edit writes the rows he has, in his order, into
 * the first slots and leaves the rest blank.
 */

export function isBlankRevision(row: RevisionRow): boolean {
  return !row.number.trim() && !row.date.trim() && !row.description.trim() && !row.by.trim();
}

/** The rows with anything in them, with the slot each sits in. */
export function usedRevisions(rows: readonly RevisionRow[]): { slot: number; row: RevisionRow }[] {
  return rows.flatMap((row, slot) => (isBlankRevision(row) ? [] : [{ slot, row }]));
}

/** Rows packed into the strip's slots, blanks after. */
export function packRevisions(rows: readonly RevisionRow[]): RevisionRow[] {
  const used = rows.filter((row) => !isBlankRevision(row));
  if (used.length > REVISION_ROW_COUNT) throw new Error(`The title block holds ${REVISION_ROW_COUNT} revisions`);
  return [...used, ...Array.from({ length: REVISION_ROW_COUNT - used.length }, emptyRevisionRow)];
}

/** 09/28/26: the date as revision rows are written by hand, as the strip fills it. */
export function revisionDate(now: Date): string {
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${two(now.getMonth() + 1)}/${two(now.getDate())}/${two(now.getFullYear() % 100)}`;
}

/**
 * A new row after the last: the next number, today's date and the last
 * initials, the way the strip fills a row on the first keystroke.
 */
export function addRevision(rows: readonly RevisionRow[], now: Date): RevisionRow[] {
  const used = usedRevisions(rows).map((item) => item.row);
  if (used.length >= REVISION_ROW_COUNT) throw new Error(`The title block holds ${REVISION_ROW_COUNT} revisions. Delete one first`);
  const numbers = used.map((row) => Number.parseInt(row.number, 10)).filter(Number.isFinite);
  const last = numbers.length > 0 ? numbers[numbers.length - 1]! : null;
  const by = [...used].reverse().find((row) => row.by.trim())?.by ?? "";
  const next: RevisionRow = { number: String(last === null ? 0 : last + 1), date: revisionDate(now), description: "", by };
  return packRevisions([...used, next]);
}

/** `index` counts the used rows, as the list shows them. */
export function deleteRevision(rows: readonly RevisionRow[], index: number): RevisionRow[] {
  const used = usedRevisions(rows).map((item) => item.row);
  if (!used[index]) throw new Error("That revision is not in the list");
  return packRevisions(used.filter((_, i) => i !== index));
}

export function moveRevision(rows: readonly RevisionRow[], from: number, to: number): RevisionRow[] {
  const used = usedRevisions(rows).map((item) => item.row);
  if (!used[from]) throw new Error("That revision is not in the list");
  const target = Math.max(0, Math.min(used.length - 1, to));
  const next = [...used];
  const [moved] = next.splice(from, 1);
  next.splice(target, 0, moved!);
  return packRevisions(next);
}

/** Plain text for one row's list line and its label. */
export function revisionSummary(row: RevisionRow): string {
  return [row.number && `Revision ${row.number}`, row.date, row.description, row.by].filter(Boolean).join(", ") || "Revision";
}
