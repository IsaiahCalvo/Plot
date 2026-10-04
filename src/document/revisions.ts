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

/* Revisions in one place (BUILD-PLAN slice 14): a title block reads its rows
 * from the set's issues; a row set by hand on one Sheet layers over them. */

/** What a title block needs of an issue. */
export type IssueLike = {
  readonly id: string;
  readonly number: string;
  readonly date: string;
  readonly description: string;
  readonly by: string;
  readonly sheetIds: readonly string[];
};

type SheetLike = { readonly id: string; readonly titleBlock: { readonly revisionsFrom?: "set" | "hand"; readonly revisions: readonly RevisionRow[] } };

/**
 * One row as this Sheet prints it. `issue`: read from the set's issue.
 * `override`: this Sheet's row for that issue says something else.
 * `hand`: a row only this Sheet has (no issue lists it here, or a whole hand copy).
 */
export type SheetRevision = {
  readonly row: RevisionRow;
  readonly source: "issue" | "override" | "hand";
  /** The set's issue with this number, when there is one. */
  readonly issueId: string | null;
  /** The row's slot in `titleBlock.revisions`, for an override or hand row. */
  readonly handSlot: number | null;
};

export function issueRow(issue: IssueLike): RevisionRow {
  return { number: issue.number, date: issue.date, description: issue.description, by: issue.by };
}

const numberOf = (row: RevisionRow): string => row.number.trim();

/** True when the Sheet prints its own copy rather than the set's issues. */
export function revisionsByHand(sheet: SheetLike): boolean {
  return sheet.titleBlock.revisionsFrom !== "set";
}

/** Every row this Sheet carries, oldest first, before the strip keeps the newest five. */
export function allSheetRevisions(sheet: SheetLike, issues: readonly IssueLike[] | undefined): SheetRevision[] {
  const list = issues ?? [];
  const hand = usedRevisions(sheet.titleBlock.revisions);
  const byNumber = new Map(list.map((issue) => [issue.number.trim(), issue]));
  if (revisionsByHand(sheet)) {
    return hand.map(({ slot, row }) => ({ row, source: "hand" as const, issueId: byNumber.get(numberOf(row))?.id ?? null, handSlot: slot }));
  }
  const rows: SheetRevision[] = list
    .filter((issue) => issue.sheetIds.includes(sheet.id))
    .map((issue) => ({ row: issueRow(issue), source: "issue" as const, issueId: issue.id, handSlot: null }));
  for (const { slot, row } of hand) {
    const at = numberOf(row) ? rows.findIndex((item) => item.source === "issue" && numberOf(item.row) === numberOf(row)) : -1;
    if (at >= 0) rows[at] = { row, source: "override", issueId: rows[at]!.issueId, handSlot: slot };
    else rows.push({ row, source: "hand", issueId: byNumber.get(numberOf(row))?.id ?? null, handSlot: slot });
  }
  // The set's order: a row takes its issue's place; a row with no issue keeps its own order after them.
  const rank = new Map(list.map((issue, index) => [issue.id, index]));
  const place = (item: SheetRevision): number => (item.issueId !== null ? rank.get(item.issueId)! : list.length);
  return rows.map((item, index) => ({ item, index })).sort((a, b) => place(a.item) - place(b.item) || a.index - b.index).map(({ item }) => item);
}

/** The rows the strip prints: the newest five this Sheet carries. */
export function sheetRevisions(sheet: SheetLike, issues: readonly IssueLike[] | undefined): SheetRevision[] {
  return allSheetRevisions(sheet, issues).slice(-REVISION_ROW_COUNT);
}

/** The strip's five slots, rows first, blanks after. */
export function sheetRevisionRows(sheet: SheetLike, issues: readonly IssueLike[] | undefined): RevisionRow[] {
  const rows = sheetRevisions(sheet, issues).map((item) => item.row);
  return [...rows, ...Array.from({ length: Math.max(0, REVISION_ROW_COUNT - rows.length) }, emptyRevisionRow)];
}

const sameRow = (a: RevisionRow, b: RevisionRow): boolean => a.number === b.number && a.date === b.date && a.description === b.description && a.by === b.by;

/**
 * A PLT from before slice 14 kept a copy of the rows on every Sheet. On open,
 * rows that match the set's issues are dropped from the copy and read from the
 * issues; rows that differ stay as this Sheet's own. When the rows can't be
 * read back the same that way (rows moved by hand, an issue's row deleted on
 * one Sheet), the Sheet keeps its whole copy, set by hand, so it prints as before.
 */
export function migrateSheetRevisions<T extends SheetLike["titleBlock"]>(sheet: { readonly id: string; readonly titleBlock: T }, issues: readonly IssueLike[] | undefined): T {
  const tb = sheet.titleBlock;
  if (tb.revisionsFrom === "set" || tb.revisionsFrom === "hand") return tb;
  const stored = usedRevisions(tb.revisions).map((item) => item.row);
  const mine = (issues ?? []).filter((issue) => issue.sheetIds.includes(sheet.id)).map(issueRow);
  const hand = stored.filter((row) => !mine.some((fromSet) => sameRow(fromSet, row)));
  const blanks = Array.from({ length: Math.max(0, REVISION_ROW_COUNT - hand.length) }, emptyRevisionRow);
  const candidate = { ...tb, revisionsFrom: "set" as const, revisions: [...hand, ...blanks] };
  const reads = sheetRevisions({ id: sheet.id, titleBlock: candidate }, issues).map((item) => item.row);
  const same = reads.length === stored.length && reads.every((row, index) => sameRow(row, stored[index]!));
  return same ? candidate : { ...tb, revisionsFrom: "hand" as const };
}

/** The open step: every Sheet of a PLT from before reads its rows from the set. */
export function withRevisionsRead<S extends { readonly sheets: readonly SheetLike[] }>(sections: readonly S[], issues: readonly IssueLike[] | undefined): S[] {
  return sections.map((section) => {
    let changed = false;
    const sheets = section.sheets.map((sheet) => {
      const titleBlock = migrateSheetRevisions(sheet, issues);
      if (titleBlock === sheet.titleBlock) return sheet;
      changed = true;
      return { ...sheet, titleBlock };
    });
    return changed ? { ...section, sheets } : section;
  });
}
