import { placedCounts, type FrontHost } from "./front-data.ts";
import { applyFrontEdit, frontOf, statusWord, type FrontEdit, type FrontMatter, type SetIssue } from "./front-matter.ts";
import { withCombinedFront, withFrontSheets, withListSheet } from "./front-sheets.ts";
import { isBlankRevision, revisionDate, usedRevisions } from "./revisions.ts";
import { authoredSheets, emptyRevisionRow, REVISION_ROW_COUNT, type RevisionRow, type Sheet } from "./sheet.ts";

/**
 * The front-of-set edits: add the front Sheets, fold the Drawing List onto the
 * Legend, change a cover or Legend fact, and record an issue of the set.
 */

export type IssueRecord = {
  readonly number: string;
  readonly date: string;
  readonly description: string;
  readonly basis: string;
  readonly by: string;
  /** The Sheets that went out; absent means every Sheet of the set. */
  readonly sheetIds?: readonly string[];
};

export type FrontAction =
  | { readonly type: "createFrontSheets" }
  | { readonly type: "setFrontCombine"; readonly combine: boolean }
  | { readonly type: "addListSheet" }
  | { readonly type: "editFront"; readonly edit: FrontEdit }
  | { readonly type: "recordIssue"; readonly issue: IssueRecord; readonly id?: string };

/** The longest status word the strip has room for beside REVISION. */
export const STAMP_MAX = 18;

export class FrontActionError extends Error {
  readonly name = "FrontActionError";
}

const TYPES = new Set(["createFrontSheets", "setFrontCombine", "addListSheet", "editFront", "recordIssue"]);

export function isFrontAction(action: { readonly type: string }): action is FrontAction {
  return TYPES.has(action.type);
}

type Section = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
type Host = FrontHost & { readonly sections: readonly Section[] };

/** What a front action changes; the caller spreads it over the document. */
export type FrontChange<S extends Section> = { sections?: S[]; front?: FrontMatter; issues?: SetIssue[] };

/** The number the next issue takes: one past the last, else 0. */
export function nextIssueNumber(host: Pick<FrontHost, "issues">): string {
  const numbers = (host.issues ?? []).map((issue) => Number.parseInt(issue.number, 10)).filter(Number.isFinite);
  return numbers.length > 0 ? String(Math.max(...numbers) + 1) : "0";
}

/** The title block rows with this issue last; the oldest drops off when all five are used. */
function withIssueRow(rows: readonly RevisionRow[], row: RevisionRow): RevisionRow[] {
  const used = usedRevisions(rows).map((item) => item.row).filter((item) => item.number !== row.number);
  const kept = [...used, row].slice(-REVISION_ROW_COUNT);
  return [...kept, ...Array.from({ length: REVISION_ROW_COUNT - kept.length }, emptyRevisionRow)];
}

function mapSheets<S extends Section>(sections: readonly S[], change: (sheet: Sheet) => Sheet): S[] {
  return sections.map((section) => ({ ...section, sheets: section.sheets.map(change) }));
}

export function applyFrontAction<S extends Section>(document: Host & { readonly sections: readonly S[] }, action: FrontAction, now: Date = new Date()): FrontChange<S> {
  const front = frontOf(document);
  switch (action.type) {
    case "createFrontSheets":
      return { sections: withFrontSheets(document.sections, document.project.name, front.combineLegendAndList) };
    case "addListSheet":
      if (front.combineLegendAndList) throw new FrontActionError("The Drawing List is on the Legend. Give it its own Sheet first");
      return { sections: withListSheet(document.sections, document.project.name) };
    case "setFrontCombine": {
      if (action.combine === front.combineLegendAndList) return {};
      const next: FrontMatter = { ...front, combineLegendAndList: action.combine };
      return { front: next, sections: withCombinedFront(document.sections, document.project.name, action.combine) };
    }
    case "editFront": {
      let next: FrontMatter;
      try {
        next = applyFrontEdit(front, action.edit, new Set(placedCounts(document).keys()));
      } catch (error) {
        throw new FrontActionError(error instanceof Error ? error.message : "That change could not be made");
      }
      if (action.edit.field !== "status" && !(action.edit.field === "customStatus" && next.status === "Custom")) return { front: next };
      // The status is the set's: every Sheet's strip prints its word in red, or nothing for None.
      const word = statusWord(next).slice(0, STAMP_MAX);
      const on = word !== "";
      const stamp = on ? word : undefined;
      return {
        front: next,
        sections: mapSheets(document.sections, (sheet) => {
          const tb = sheet.titleBlock;
          if (tb.forRecord === on && tb.stamp === stamp) return sheet;
          const { stamp: _old, ...rest } = tb;
          return { ...sheet, titleBlock: { ...rest, forRecord: on, ...(stamp ? { stamp } : {}) } };
        }),
      };
    }
    case "recordIssue": {
      const record = action.issue;
      const number = record.number.trim();
      if (!number) throw new FrontActionError("Type a revision number for this issue");
      if ((document.issues ?? []).some((issue) => issue.number === number)) throw new FrontActionError(`Revision ${number} is already in the Drawing List. Use ${nextIssueNumber(document)}.`);
      const set = authoredSheets(document).map((sheet) => sheet.id);
      const sheetIds = record.sheetIds ? set.filter((id) => record.sheetIds!.includes(id)) : set;
      if (sheetIds.length === 0) throw new FrontActionError("Pick at least one Sheet for this issue");
      const issue: SetIssue = { id: action.id ?? `issue-${number}-${now.getTime()}`, number, date: record.date.trim() || revisionDate(now), description: record.description.trim() || blankIssueWords(document, number), basis: record.basis.trim(), by: record.by.trim(), sheetIds };
      // Revisions belong to the whole set (decision 4): every Sheet's title block gets the row.
      const row: RevisionRow = { number, date: issue.date, description: issue.description, by: issue.by };
      const ids = new Set(set);
      const sections = mapSheets(document.sections, (sheet) => (ids.has(sheet.id) ? { ...sheet, titleBlock: { ...sheet.titleBlock, revisions: withIssueRow(sheet.titleBlock.revisions, row) } } : sheet));
      return { issues: [...(document.issues ?? []), issue], front: { ...front, basisLine: issue.basis }, sections };
    }
  }
}

/** A blank description takes the words the desk's Issue box starts with (bughunt 10): never an empty row on every Sheet. */
function blankIssueWords(document: Pick<FrontHost, "issues">, number: string): string {
  return (document.issues ?? []).length === 0 ? "Submittal" : `Revision ${number}`;
}

/** True when the revision rows hold nothing at all, as on a new Sheet. */
export function noRevisions(rows: readonly RevisionRow[]): boolean {
  return rows.every(isBlankRevision);
}
