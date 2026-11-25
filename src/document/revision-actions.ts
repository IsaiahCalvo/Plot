import type { SetIssue } from "./front-matter.ts";
import { isBlankRevision, issueRow, revisionDate, revisionsByHand, sheetRevisions, usedRevisions, type SheetRevision } from "./revisions.ts";
import { authoredSheets, setSheets, drawingNumber, emptyRevisionRow, REVISION_ROW_COUNT, type RevisionColumn, type RevisionRow, type Sheet } from "./sheet.ts";

/**
 * Revisions in one place (BUILD-PLAN slice 14). A title block reads its rows
 * from the set's issues, so an edit to a row is an edit to its issue, and
 * taking a row off one Sheet takes that Sheet out of the issue (its X on the
 * Drawing List). A row set by hand on one Sheet stays that Sheet's own.
 */

export type RevisionAction =
  /** `slot` counts the rows the strip prints, top to bottom. */
  | { readonly type: "editSheetRevision"; readonly sheetId: string; readonly slot: number; readonly column: RevisionColumn; readonly value: string; readonly thisSheetOnly?: boolean }
  | { readonly type: "deleteSheetRevision"; readonly sheetId: string; readonly slot: number }
  | { readonly type: "addSheetRevision"; readonly sheetId?: string }
  | { readonly type: "editIssue"; readonly number: string; readonly patch: Partial<Record<RevisionColumn | "basis", string>> }
  | { readonly type: "setIssueSheet"; readonly number: string; readonly sheetId: string; readonly on: boolean }
  | { readonly type: "useSetRevisions"; readonly sheetId: string; readonly number?: string }
  /** Take back the latest revision recorded by mistake: off the Drawing List and every title block (Rutgers Prep gap 7). */
  | { readonly type: "deleteIssue"; readonly number: string };

export const REVISION_ACTION_TYPES = ["editSheetRevision", "deleteSheetRevision", "addSheetRevision", "editIssue", "setIssueSheet", "useSetRevisions", "deleteIssue"] as const;

export class RevisionError extends Error {
  readonly name = "RevisionError";
}

type Section = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
export type RevisionHost<S extends Section> = {
  readonly sections: readonly S[];
  readonly issues?: readonly SetIssue[];
  readonly front?: { readonly basisLine: string };
};
export type RevisionChange<S extends Section> = { sections?: S[]; issues?: SetIssue[] };

/**
 * The number the next issue takes: one past the last, else 0. A set whose last issue went out under a letter
 * ("A", Issued for Customer Review) takes the next letter: after A the box offered 0, as if nothing had gone out
 * (Davion week-two walk, 2026-11-09). He types 0 himself when the set goes to construction.
 */
export function nextIssueNumber(host: { readonly issues?: readonly SetIssue[] }): string {
  const used = new Set((host.issues ?? []).map((issue) => issue.number.trim().toUpperCase()));
  const last = (host.issues ?? []).at(-1)?.number.trim() ?? "";
  if (/^[A-Ya-y]$/.test(last)) {
    for (let code = last.toUpperCase().charCodeAt(0) + 1; code <= 90; code += 1) {
      // ASME Y14.35 leaves out the letters read as numbers or other letters: I, O, Q, S, X, Z.
      if (!used.has(String.fromCharCode(code)) && !"IOQSXZ".includes(String.fromCharCode(code))) return String.fromCharCode(code);
    }
  }
  const numbers = (host.issues ?? []).map((issue) => Number.parseInt(issue.number, 10)).filter(Number.isFinite);
  return numbers.length > 0 ? String(Math.max(...numbers) + 1) : "0";
}

/** A blank description takes the words the desk's Issue box starts with (bughunt 10): never an empty row on every Sheet. */
export function blankIssueWords(host: { readonly issues?: readonly SetIssue[] }, number: string): string {
  return (host.issues ?? []).length === 0 ? "Submittal" : `Revision ${number}`;
}

const pack = (rows: readonly RevisionRow[]): RevisionRow[] => {
  const used = rows.filter((row) => !isBlankRevision(row));
  return [...used, ...Array.from({ length: Math.max(0, REVISION_ROW_COUNT - used.length) }, emptyRevisionRow)];
};

/** A hand copy's rows with this issue's row last; the oldest drops off when all five are used. */
export function withIssueRow(rows: readonly RevisionRow[], row: RevisionRow): RevisionRow[] {
  const used = usedRevisions(rows).map((item) => item.row).filter((item) => item.number.trim() !== row.number.trim());
  return pack([...used, row].slice(-REVISION_ROW_COUNT));
}

const withoutNumber = (rows: readonly RevisionRow[], number: string): RevisionRow[] => pack(rows.filter((row) => row.number.trim() !== number.trim()));

function withRows(sheet: Sheet, rows: readonly RevisionRow[]): Sheet {
  return { ...sheet, titleBlock: { ...sheet.titleBlock, revisions: rows } };
}

/** A new issue lands on the Sheets it lists: a hand copy gets the row; a Sheet that reads the set drops its own row with that number. */
export function withIssueOnSheet(sheet: Sheet, row: RevisionRow, inIssue: boolean): Sheet {
  if (revisionsByHand(sheet)) return inIssue ? withRows(sheet, withIssueRow(sheet.titleBlock.revisions, row)) : sheet;
  if (!inIssue || !sheet.titleBlock.revisions.some((item) => item.number.trim() === row.number.trim() && row.number.trim())) return sheet;
  return withRows(sheet, withoutNumber(sheet.titleBlock.revisions, row.number));
}

function mapSheets<S extends Section>(sections: readonly S[], change: (sheet: Sheet) => Sheet): S[] {
  return sections.map((section) => {
    let changed = false;
    const sheets = section.sheets.map((sheet) => {
      const next = change(sheet);
      if (next !== sheet) changed = true;
      return next;
    });
    return changed ? { ...section, sheets } : section;
  });
}

function sheetOf<S extends Section>(host: RevisionHost<S>, sheetId: string): Sheet {
  const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
  if (!sheet) throw new RevisionError(`Page ${sheetId} is not in this job.`);
  return sheet;
}

function issueOf<S extends Section>(host: RevisionHost<S>, number: string): SetIssue {
  const issue = (host.issues ?? []).find((item) => item.number.trim() === number.trim());
  if (!issue) throw new RevisionError(`There is no revision ${number} in the Drawing List.`);
  return issue;
}

function rowAt(sheet: Sheet, issues: readonly SetIssue[] | undefined, slot: number): SheetRevision | null {
  return sheetRevisions(sheet, issues)[slot] ?? null;
}

export type IssueRecord = {
  readonly number: string;
  readonly date: string;
  readonly description: string;
  readonly basis: string;
  readonly by: string;
  /** The Sheets that went out; absent means every Sheet of the set. */
  readonly sheetIds?: readonly string[];
};

/** Record an issue: a Drawing List column, and the row every Sheet it lists reads. */
export function recordIssueChange<S extends Section>(host: RevisionHost<S>, record: IssueRecord, id: string | undefined, now: Date): { issue: SetIssue; issues: SetIssue[]; sections: S[] } {
  const number = record.number.trim();
  if (!number) throw new RevisionError("Type a revision number for this issue");
  // A revision added by hand and not issued yet is the one this Issue sends out: it takes its place and its id.
  const waiting = (host.issues ?? []).find((issue) => issue.pending && issue.number.trim() === number);
  if (waiting) {
    const rest = { ...host, issues: (host.issues ?? []).filter((issue) => issue.id !== waiting.id) };
    const made = recordIssueChange(rest, record, id ?? waiting.id, now);
    const at = (host.issues ?? []).indexOf(waiting);
    const issues = [...made.issues.slice(0, at), made.issue, ...made.issues.slice(at, -1)];
    return { issue: made.issue, issues, sections: made.sections };
  }
  if ((host.issues ?? []).some((issue) => issue.number === number)) throw new RevisionError(`Revision ${number} is already in the Drawing List. Use ${nextIssueNumber(host)}.`);
  const set = setSheets(host).map((sheet) => sheet.id);
  const sheetIds = record.sheetIds ? set.filter((sheetId) => record.sheetIds!.includes(sheetId)) : set;
  if (sheetIds.length === 0) throw new RevisionError("Pick at least one Page for this issue");
  const issue: SetIssue = { id: id ?? `issue-${number}-${now.getTime()}`, number, date: record.date.trim() || revisionDate(now), description: record.description.trim() || blankIssueWords(host, number), basis: record.basis.trim(), by: record.by.trim(), sheetIds };
  // The title blocks read the row from the issue; only a Sheet set by hand keeps a copy.
  const listed = new Set(sheetIds);
  const sections = mapSheets(host.sections, (sheet) => withIssueOnSheet(sheet, issueRow(issue), listed.has(sheet.id)));
  return { issue, issues: [...(host.issues ?? []), issue], sections };
}

/** Change a recorded issue everywhere at once: the Drawing List, the Revision Log and every title block that reads it. */
function editIssueChange<S extends Section>(host: RevisionHost<S>, issue: SetIssue, patch: Partial<Record<RevisionColumn | "basis", string>>): RevisionChange<S> {
  let next: SetIssue = { ...issue, ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) };
  if (patch.number !== undefined) {
    const number = patch.number.trim();
    if (!number) throw new RevisionError("Type a revision number. The Drawing List names each revision by it.");
    if ((host.issues ?? []).some((other) => other.id !== issue.id && other.number.trim() === number)) throw new RevisionError(`Revision ${number} is already in the Drawing List.`);
    next = { ...next, number };
  }
  const before = issueRow(issue);
  const after = issueRow(next);
  const same = (row: RevisionRow): boolean => row.number === before.number && row.date === before.date && row.description === before.description && row.by === before.by;
  const sections = mapSheets(host.sections, (sheet) => {
    const rows = sheet.titleBlock.revisions;
    if (revisionsByHand(sheet)) {
      // A hand copy that agreed with the issue follows it.
      return issue.sheetIds.includes(sheet.id) && rows.some(same) ? withRows(sheet, rows.map((row) => (same(row) ? after : row))) : sheet;
    }
    // A Sheet's own row for this issue keeps pointing at it under its new number.
    if (after.number === before.number || !rows.some((row) => row.number.trim() === before.number.trim())) return sheet;
    return withRows(sheet, rows.map((row) => (row.number.trim() === before.number.trim() ? { ...row, number: after.number } : row)));
  });
  return { issues: (host.issues ?? []).map((item) => (item.id === issue.id ? next : item)), sections };
}

/** Put a Sheet in an issue, or take it out: its X on the Drawing List and its title block row. */
function setIssueSheetChange<S extends Section>(host: RevisionHost<S>, issue: SetIssue, sheet: Sheet, on: boolean): RevisionChange<S> {
  const has = issue.sheetIds.includes(sheet.id);
  if (has === on) return {};
  if (!on && issue.sheetIds.length === 1) throw new RevisionError(`Revision ${issue.number} went out on this Page alone, so it stays. Every revision goes out on at least one Page.`);
  const order = authoredSheets(host).map((item) => item.id);
  const wanted = new Set(on ? [...issue.sheetIds, sheet.id] : issue.sheetIds.filter((sheetId) => sheetId !== sheet.id));
  const sheetIds = [...order.filter((sheetId) => wanted.has(sheetId)), ...issue.sheetIds.filter((sheetId) => wanted.has(sheetId) && !order.includes(sheetId))];
  // His pick of Sheets is the record now: what the pages showed is read again at the next change.
  const issues = (host.issues ?? []).map((item) => {
    if (item.id !== issue.id) return item;
    const { pageKeys: _keys, ...rest } = item;
    return { ...rest, sheetIds };
  });
  const rows = sheet.titleBlock.revisions;
  // Out: this Sheet's own row for the issue goes with it. In: a hand copy gets the row.
  const nextSheet = on
    ? revisionsByHand(sheet) ? withRows(sheet, withIssueRow(rows, issueRow(issue))) : sheet
    : rows.some((row) => row.number.trim() === issue.number.trim()) ? withRows(sheet, withoutNumber(rows, issue.number)) : sheet;
  return { issues, ...(nextSheet !== sheet ? { sections: mapSheets(host.sections, (item) => (item.id === sheet.id ? nextSheet : item)) } : {}) };
}

const onlySheet = <S extends Section>(host: RevisionHost<S>, sheet: Sheet, rows: readonly RevisionRow[]): RevisionChange<S> => ({
  sections: mapSheets(host.sections, (item) => (item.id === sheet.id ? withRows(item, rows) : item)),
});

/** The initials a new row starts with: the newest issue's. */
const lastBy = (host: { readonly issues?: readonly SetIssue[] }): string => [...(host.issues ?? [])].reverse().find((issue) => issue.by.trim())?.by ?? "";

function newIssue<S extends Section>(host: RevisionHost<S>, now: Date, typed: Partial<Record<RevisionColumn, string>> = {}): RevisionChange<S> {
  const record: IssueRecord = { number: typed.number ?? nextIssueNumber(host), date: typed.date ?? "", description: typed.description ?? "", by: typed.by ?? lastBy(host), basis: host.front?.basisLine ?? "" };
  const { issue, issues, sections } = recordIssueChange(host, record, undefined, now);
  // Not out of the door yet: the next Issue fills this one in (A#15).
  return { issues: issues.map((item) => (item.id === issue.id ? { ...item, pending: true as const } : item)), sections };
}

const COLUMN_WORD: Record<RevisionColumn | "basis", string> = { number: "#", date: "Date", description: "Description", by: "By", basis: "Basis" };

/** History's name for a revision step: "Add revision 2", "Edit revision 1: Date", "Leave B01 out of revision 1". */
export function revisionStepName<S extends Section>(action: { readonly type: string }, before: RevisionHost<S>, after: RevisionHost<S>): string | null {
  if (!(REVISION_ACTION_TYPES as readonly string[]).includes(action.type)) return null;
  const act = action as RevisionAction;
  const sheetWord = drawingNumber;
  const added = (after.issues ?? []).find((issue) => !(before.issues ?? []).some((old) => old.id === issue.id));
  if (added) return `Add revision ${added.number}`;
  switch (act.type) {
    case "editIssue":
      return `Edit revision ${act.number}: ${Object.keys(act.patch).map((key) => COLUMN_WORD[key as RevisionColumn]).join(", ")}`;
    case "setIssueSheet":
      return act.on ? `Put ${sheetWord(act.sheetId)} in revision ${act.number}` : `Leave ${sheetWord(act.sheetId)} out of revision ${act.number}`;
    case "useSetRevisions":
      return `Use the set's revisions on ${sheetWord(act.sheetId)}`;
    case "deleteIssue":
      return `Delete revision ${act.number}`;
    case "editSheetRevision":
    case "deleteSheetRevision": {
      const sheet = before.sections.flatMap((section) => section.sheets).find((item) => item.id === act.sheetId);
      const row = sheet ? sheetRevisions(sheet, before.issues)[act.slot]?.row : undefined;
      const name = `revision ${row?.number.trim() || act.slot + 1}`;
      if (act.type === "deleteSheetRevision") return `Take ${name} off ${sheetWord(act.sheetId)}`;
      return `Edit ${name}: ${COLUMN_WORD[act.column]}${act.thisSheetOnly ? ` on ${sheetWord(act.sheetId)} only` : ""}`;
    }
    default:
      return null;
  }
}

const FULL = `This Page has ${REVISION_ROW_COUNT} rows of its own already. Use the set's row for one of them first.`;

export function applyRevisionAction<S extends Section>(host: RevisionHost<S>, action: RevisionAction, now: Date): RevisionChange<S> {
  switch (action.type) {
    case "addSheetRevision":
      // A revision added on one title block is a revision of the whole set: every Sheet reads it.
      return newIssue(host, now);
    case "editIssue":
      return editIssueChange(host, issueOf(host, action.number), action.patch);
    case "deleteIssue": {
      // Only the latest: an older revision has later ones built on its record (the tags and ports they compare against).
      const issue = issueOf(host, action.number);
      const last = (host.issues ?? []).at(-1);
      if (last?.id !== issue.id) throw new RevisionError(`Revision ${issue.number} has later revisions after it. Only the latest, ${last?.number ?? ""}, can be deleted.`);
      const sections = mapSheets(host.sections, (sheet) => {
        const rows = sheet.titleBlock.revisions;
        return rows.some((row) => row.number.trim() === issue.number.trim()) ? withRows(sheet, withoutNumber(rows, issue.number)) : sheet;
      });
      return { issues: (host.issues ?? []).filter((item) => item.id !== issue.id), sections };
    }
    case "setIssueSheet":
      return setIssueSheetChange(host, issueOf(host, action.number), sheetOf(host, action.sheetId), action.on);
    case "useSetRevisions": {
      const sheet = sheetOf(host, action.sheetId);
      if (revisionsByHand(sheet)) return { sections: mapSheets(host.sections, (item) => (item.id === sheet.id ? { ...item, titleBlock: { ...item.titleBlock, revisionsFrom: "set", revisions: pack([]) } } : item)) };
      const rows = sheet.titleBlock.revisions;
      const next = action.number === undefined ? pack([]) : withoutNumber(rows, action.number);
      return next.every((row, index) => row === rows[index]) && next.length === rows.length ? {} : onlySheet(host, sheet, next);
    }
    case "deleteSheetRevision": {
      const sheet = sheetOf(host, action.sheetId);
      const entry = rowAt(sheet, host.issues, action.slot);
      if (!entry) throw new RevisionError("That revision is not in the table");
      if (entry.source === "hand") return onlySheet(host, sheet, pack(sheet.titleBlock.revisions.filter((_, index) => index !== entry.handSlot)));
      // A row read from the set: taking it off this Sheet takes this Sheet out of that issue.
      const issue = (host.issues ?? []).find((item) => item.id === entry.issueId)!;
      return setIssueSheetChange(host, issue, sheet, false);
    }
    case "editSheetRevision": {
      const sheet = sheetOf(host, action.sheetId);
      const { column, value } = action;
      const rows = sheet.titleBlock.revisions;
      const used = usedRevisions(rows).map((item) => item.row);
      const entry = rowAt(sheet, host.issues, action.slot);
      if (!entry) {
        if (!value.trim()) return {};
        if (!revisionsByHand(sheet) && !action.thisSheetOnly) return newIssue(host, now, { [column]: value });
        if (used.length >= REVISION_ROW_COUNT) throw new RevisionError(FULL);
        return onlySheet(host, sheet, pack([...used, { ...emptyRevisionRow(), [column]: value }]));
      }
      if (entry.source === "issue" && !action.thisSheetOnly) {
        return editIssueChange(host, (host.issues ?? []).find((item) => item.id === entry.issueId)!, { [column]: value });
      }
      if (entry.source === "issue") {
        if (used.length >= REVISION_ROW_COUNT) throw new RevisionError(FULL);
        return onlySheet(host, sheet, pack([...used, { ...entry.row, [column]: value }]));
      }
      const slot = entry.handSlot!;
      const edited = { ...rows[slot]!, [column]: value };
      const issue = entry.source === "override" ? (host.issues ?? []).find((item) => item.id === entry.issueId) : undefined;
      const fromSet = issue ? issueRow(issue) : null;
      const agrees = fromSet !== null && (["number", "date", "description", "by"] as const).every((key) => fromSet[key] === edited[key]);
      // A row of his own that comes to say what the set says stops being his own.
      return onlySheet(host, sheet, agrees ? pack(rows.filter((_, index) => index !== slot)) : rows.map((row, index) => (index === slot ? edited : row)));
    }
  }
}
