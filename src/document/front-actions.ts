import { cableTagSnapshot } from "./cable-tag-changes.ts";
import { deviceMarksOf, planMarksOf } from "./new-device-clouds.ts";
import { typicalMarksOf } from "./typical-marks.ts";
import { legendCounts, legendRows, legendSymbolRows, legendSymbols, placedCounts, type FrontHost } from "./front-data.ts";
import { cleanLegendWords, legendLineWordsKey, legendOrderKey, legendWordsKey, legendOrderWrites } from "./legend-overrides.ts";
import { applyFrontEdit, frontOf, statusWord, type FrontEdit, type FrontMatter, type SetIssue } from "./front-matter.ts";
import { withCombinedFront, withFrontSheets, withListSheet } from "./front-sheets.ts";
import { markFrontPages } from "./recipes/front-marks.ts";
import { applyRevisionAction, recordIssueChange, REVISION_ACTION_TYPES, type IssueRecord, type RevisionAction } from "./revision-actions.ts";
import { isBlankRevision } from "./revisions.ts";
import { legendRowKey, withOverride, type Overrides } from "./overrides.ts";
import type { RevisionRow, Sheet } from "./sheet.ts";
import { doorPortSnapshot } from "./panel-layout/issued.ts";
import { setMark } from "./set-mark.ts";
import type { PanelHost } from "./panel-layout/index.ts";

/**
 * The front-of-set edits: add the front Sheets, fold the Drawing List onto the
 * Legend, change a cover or Legend fact, and record an issue of the set.
 */

export type { IssueRecord } from "./revision-actions.ts";
export { nextIssueNumber } from "./revision-actions.ts";

export type FrontAction =
  | { readonly type: "createFrontSheets" }
  | { readonly type: "setFrontCombine"; readonly combine: boolean }
  | { readonly type: "addListSheet" }
  | { readonly type: "editFront"; readonly edit: FrontEdit }
  | { readonly type: "recordIssue"; readonly issue: IssueRecord; readonly id?: string }
  | RevisionAction;

/** The longest status word the strip has room for beside REVISION. */
export const STAMP_MAX = 18;

export class FrontActionError extends Error {
  readonly name = "FrontActionError";
}

const TYPES = new Set<string>(["createFrontSheets", "setFrontCombine", "addListSheet", "editFront", "recordIssue", ...REVISION_ACTION_TYPES]);

export function isFrontAction(action: { readonly type: string }): action is FrontAction {
  return TYPES.has(action.type);
}

type Section = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
type Host = FrontHost & { readonly sections: readonly Section[] };

/** What a front action changes; the caller spreads it over the document. */
export type FrontChange<S extends Section> = { sections?: S[]; front?: FrontMatter; issues?: SetIssue[]; overrides?: Overrides };

function mapSheets<S extends Section>(sections: readonly S[], change: (sheet: Sheet) => Sheet): S[] {
  return sections.map((section) => ({ ...section, sheets: section.sheets.map(change) }));
}

export function applyFrontAction<S extends Section>(document: Host & { readonly sections: readonly S[] }, action: FrontAction, now: Date = new Date()): FrontChange<S> {
  const front = frontOf(document);
  switch (action.type) {
    // Each front page carries its recipe and key, so it locks, compares and detaches (recipes/front-marks.ts).
    case "createFrontSheets":
      return { sections: markFrontPages(withFrontSheets(document.sections, document.project.name, front.combineLegendAndList), front.combineLegendAndList) };
    case "addListSheet":
      if (front.combineLegendAndList) throw new FrontActionError("The Drawing List is on the Legend. Give it its own Sheet first");
      return { sections: markFrontPages(withListSheet(document.sections, document.project.name), false) };
    case "setFrontCombine": {
      if (action.combine === front.combineLegendAndList) return {};
      const next: FrontMatter = { ...front, combineLegendAndList: action.combine };
      return { front: next, sections: markFrontPages(withCombinedFront(document.sections, document.project.name, action.combine), action.combine) };
    }
    case "editFront": {
      if (action.edit.field === "legendRow") {
        // Plot shows a row once its symbol is placed; a different choice is his, kept in the overrides store.
        const placed = (legendCounts(document).get(action.edit.blockId) ?? 0) > 0;
        const hidden = action.edit.shown === placed ? undefined : !action.edit.shown;
        const after = withOverride(document, legendRowKey(action.edit.blockId), hidden, action.edit.by ?? "desk", now);
        return after.overrides === document.overrides ? {} : { overrides: after.overrides };
      }
      if (action.edit.field === "legendWords" || action.edit.field === "legendOrder") {
        const after = legendRowChange(document, action.edit, now);
        return after === document.overrides ? {} : { overrides: after };
      }
      let next: FrontMatter;
      try {
        next = applyFrontEdit(front, action.edit, new Set(placedCounts(document).keys()));
      } catch (error) {
        throw new FrontActionError(error instanceof Error ? error.message : "That change could not be made");
      }
      if (action.edit.field === "customStatus" && action.edit.value.trim().length > STAMP_MAX) {
        throw new FrontActionError(`The status stamp has room for ${STAMP_MAX} letters. "${action.edit.value.trim()}" has ${action.edit.value.trim().length}: shorten it.`);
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
      let made;
      try {
        made = recordIssueChange(document, action.issue, action.id, now);
      } catch (error) {
        throw new FrontActionError(error instanceof Error ? error.message : "That issue could not be recorded");
      }
      // The issue keeps the cable tags it went out with, so the next one lists any that changed.
      const cableTags = cableTagSnapshot(document as unknown as Parameters<typeof cableTagSnapshot>[0]);
      // And the panel port each door went out on, so a later change keeps the doors where they were wired (bughunt 38).
      const doorPorts = doorPortSnapshot(document as unknown as PanelHost);
      // And where each Device sat, so the next issue can cloud one moved, changed or deleted. Only the latest issue is
      // compared against, so older ones give theirs up.
      const deviceMarks = deviceMarksOf(document.devices);
      // The mark reads the job as this step leaves it: a job's first issue makes its front matter, and without it
      // the job read "Issue the changes" the moment it went out (hard walk 2026-11-10).
      const nextFront = { ...front, basisLine: made.issue.basis };
      const issues = made.issues.map((issue) => {
        if (issue.id === made.issue.id) return { ...issue, cableTags, doorPorts, deviceIds: document.devices.map((device) => device.id), deviceMarks, planMarks: planMarksOf({ ...document, sections: made.sections }), typicalMarks: typicalMarksOf({ typicals: document.typicals ?? [], devices: document.devices }), setMark: setMark({ ...document, front: nextFront, sections: made.sections }) };
        if (!issue.deviceMarks && !issue.setMark && !issue.planMarks && !issue.typicalMarks) return issue;
        const { deviceMarks: _old, setMark: _mark, planMarks: _plans, typicalMarks: _typicals, ...rest } = issue;
        return rest;
      });
      return { issues, front: nextFront, sections: made.sections };
    }
    default:
      try {
        return applyRevisionAction(document, action, now);
      } catch (error) {
        throw new FrontActionError(error instanceof Error ? error.message : "That revision change could not be made");
      }
  }
}

type RowEdit = Extract<FrontEdit, { field: "legendWords" | "legendOrder" }>;

/** His words or his place for one Legend row, as the overrides store after (legend-overrides.ts). */
function legendRowChange(document: Host, edit: RowEdit, now: Date): Overrides | undefined {
  const row = legendRows(document).find((item) => item.blockId === edit.blockId);
  if (!row) throw new FrontActionError("That symbol is not in the Stencil");
  const by = edit.by ?? "desk";
  if (edit.field === "legendWords") {
    let words: string | undefined;
    try {
      words = cleanLegendWords(edit.words);
    } catch (error) {
      throw new FrontActionError(error instanceof Error ? error.message : "Plot can't keep those words");
    }
    // His words go where the sheet prints them: the Block's row, or one of the rows it prints. Plot's own
    // words for that row are no change: it goes back to following the Block.
    const printed = legendSymbolRows(document).rows.filter((item) => item.blockId === edit.blockId);
    const line = edit.symbol !== undefined && printed.length > 1 ? printed.find((item) => item.figure === edit.symbol) : undefined;
    if (line) {
      const value = words === undefined || words === line.plotName ? undefined : words;
      return withOverride(document, legendLineWordsKey(edit.blockId, line.figure), value, by, now).overrides;
    }
    const plotName = printed.length === 1 ? printed[0]!.plotName : row.plotName;
    const value = words === undefined || words === plotName ? undefined : words;
    return withOverride(document, legendWordsKey(edit.blockId), value, by, now).overrides;
  }
  if (row.hidden) throw new FrontActionError(`${row.name} is hidden on the Legend. Show it first, then move it`);
  if (!Number.isFinite(edit.to)) throw new FrontActionError("Say where the row goes, like 1 for the top");
  const index = new Map(document.stencil.blocks.map((block, at) => [block.id, at]));
  const shown = legendSymbols(document).map((item) => ({ blockId: item.blockId, key: item.order ?? index.get(item.blockId) ?? 0 }));
  let host: Host = document;
  for (const [id, key] of legendOrderWrites(shown, edit.blockId, edit.to)) host = withOverride(host, legendOrderKey(id), key, by, now);
  return host.overrides;
}

/** True when the revision rows hold nothing at all, as on a new Sheet. */
export function noRevisions(rows: readonly RevisionRow[]): boolean {
  return rows.every(isBlankRevision);
}
