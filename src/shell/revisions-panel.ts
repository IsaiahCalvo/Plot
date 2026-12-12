import type { PlotAction } from "../document/model.ts";
import type { SetIssue } from "../document/front-matter.ts";
import { REVISION_ROW_COUNT, type RevisionColumn, type Sheet } from "../document/sheet.ts";
import { allSheetRevisions, issueRow, revisionsByHand, revisionSummary, sheetRevisions, type SheetRevision } from "../document/revisions.ts";
import { GRIP } from "../sheet/sheets-panel.ts";
import { icon } from "./icons.ts";
import { keyText } from "./keymap.ts";
import { ppKit } from "./selection-panel.ts";

/**
 * The revision rows in the Title block panel (critique 7). Revisions belong to
 * the set (BUILD-PLAN slice 14): each row is read from an issue in the Drawing
 * List, so typing in a row changes every Sheet that went out in it; the bin
 * takes this Sheet out of that issue (its X on the Drawing List); Add revision
 * adds the next revision to every Sheet. A row set by hand on this Sheet shows
 * "By hand" and goes back to the set's row in one click. Each change
 * is one undo step.
 */

const COLUMNS: readonly { column: RevisionColumn; label: string }[] = [
  { column: "number", label: "#" },
  { column: "date", label: "Date" },
  { column: "description", label: "Description" },
  { column: "by", label: "By" },
];

/** The row whose fields are open, by its place in the list, per Sheet. */
let open: { sheetId: string; index: number } | null = null;
let shown: { sheet: Sheet; issues: readonly SetIssue[] } | null = null;

export function openRevision(sheetId: string, index: number | null): void {
  open = index === null ? null : { sheetId, index };
}

export function openRevisionIndex(sheetId: string): number | null {
  return open && open.sheetId === sheetId ? open.index : null;
}

/** The Sheet the list last showed, for a repaint of the list alone. */
export function revisionsSheet(): Sheet | null {
  return shown?.sheet ?? null;
}

/** The set's issues the list last read. */
export function revisionsIssues(): readonly SetIssue[] {
  return shown?.issues ?? [];
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

/** What the open row is and what typing in it changes. */
function rowNote(item: SheetRevision, issues: readonly SetIssue[], sheet: Sheet): string {
  const esc = ppKit.esc;
  const issue = issues.find((one) => one.id === item.issueId);
  const edit = ppKit.canEdit() ? "" : "disabled";
  const number = esc(item.row.number);
  if (revisionsByHand(sheet)) return "";
  if (item.source === "issue" && issue) {
    const out = issue.pending ? `<p class="pp-note">Revision ${number} goes out with your next Issue.</p>` : "";
    return `${out}<p class="pp-note">Typing here changes revision ${number} on all ${plural(issue.sheetIds.length, "Page")} it lists.</p>
      <div class="pp-actions"><button type="button" class="pp-btn" data-rev-own data-sheet-id="${esc(sheet.id)}" ${edit}
        title="Keep a different row for revision ${number} on this Page; the other Pages keep the set's row">Change on this Page only</button></div>`;
  }
  if (item.source === "override" && issue) {
    return `<p class="pp-note rev-own-note">Set by hand on this Page. The other Pages say: ${esc(revisionSummary(issueRow(issue)))}.</p>
      <div class="pp-actions"><button type="button" class="pp-btn" data-rev-use-set="${number}" data-sheet-id="${esc(sheet.id)}" ${edit}>Use the set's row</button></div>`;
  }
  return `<p class="pp-note rev-own-note">Only this Page has this row. The Drawing List doesn't list it.</p>`;
}

function fields(sheet: Sheet, item: SheetRevision, index: number, issues: readonly SetIssue[]): string {
  const esc = ppKit.esc;
  const number = item.row.number;
  const inputs = COLUMNS.map(({ column, label }) =>
    ppKit.row(label, ppKit.input({
      edit: "tb-rev",
      kind: column === "date" ? "date" : column === "number" ? "code" : "name",
      value: item.row[column],
      label: `Revision ${number || index + 1} ${label === "#" ? "number" : label}`,
      data: `data-rev-slot="${index}" data-rev-col="${column}" data-sheet-id="${esc(sheet.id)}"`,
    }))).join("");
  return `<div class="rev-fields" data-rev-fields="${index}">${inputs}${rowNote(item, issues, sheet)}</div>`;
}

/** Why Add revision is off on a Sheet set by hand with a full strip, in the panel's words. */
export function revisionsFullWhy(): string {
  return `The title block holds ${REVISION_ROW_COUNT} revisions. Delete one to add another. When you issue the set and record it, Plot keeps the newest ${REVISION_ROW_COUNT}.`;
}

/** At five rows on a Sheet that reads the set: the strip shows the newest five, the Drawing List keeps them all. */
export function revisionsNewestWhy(): string {
  return `The title block shows the newest ${REVISION_ROW_COUNT}. The Drawing List keeps every revision.`;
}

function itemHtml(sheet: Sheet, item: SheetRevision, index: number, issues: readonly SetIssue[], byHand: boolean): string {
  const esc = ppKit.esc;
  const edit = ppKit.canEdit();
  const isOpen = openRevisionIndex(sheet.id) === index && edit;
  const keys = (byHand ? [keyText("delete"), keyText("sheet-earlier"), keyText("sheet-later")] : [keyText("delete")]).join(", ");
  const summary = revisionSummary(item.row);
  const own = !byHand && item.source !== "issue" ? `<span class="rev-own" title="Set by hand on this Page only">By hand</span>` : "";
  // A row read from the set leaves this Sheet; a row of his own is deleted.
  const fromSet = !byHand && item.source !== "hand";
  const bin = fromSet ? `Take this Page out of revision ${item.row.number}` : `Delete ${summary}`;
  return `
      <div class="sl-item rev-item${own ? " is-own" : ""}" data-rev-item="${index}" role="listitem">
        ${byHand ? `<span class="sl-grip" aria-hidden="true" title="Drag to reorder">${GRIP}</span>` : `<span class="sl-grip rev-no-grip" aria-hidden="true"></span>`}
        <button type="button" class="sl-row" data-rev-open="${index}" aria-current="${isOpen}" aria-expanded="${isOpen}"
          aria-label="${esc(summary)}${own ? ", this Page only" : ""}" title="${esc(`${summary}. ${keys}`)}" ${edit ? "" : "disabled"}>
          <span class="sl-id num">${esc(item.row.number || "–")}</span>
          <span class="sl-title">${esc(item.row.description || "No description")}</span>${own}
        </button>
        <button type="button" class="sl-more" data-rev-delete="${index}" aria-label="${esc(bin)}" title="${esc(bin)}" ${edit ? "" : "disabled"}>${icon(fromSet ? "x" : "trash", 14)}</button>
      </div>${isOpen ? fields(sheet, item, index, issues) : ""}`;
}

export function revisionsSectionHtml(sheet: Sheet, issues: readonly SetIssue[] = []): string {
  shown = { sheet, issues };
  const esc = ppKit.esc;
  const edit = ppKit.canEdit();
  const byHand = revisionsByHand(sheet);
  const rows = sheetRevisions(sheet, issues);
  const items = rows.map((item, index) => itemHtml(sheet, item, index, issues, byHand)).join("");
  const older = allSheetRevisions(sheet, issues).length - rows.length;
  const full = byHand && rows.length >= REVISION_ROW_COUNT;
  const lead = byHand
    ? `<p class="pp-note rev-own-note" data-rev-by-hand>This Page's revisions are set by hand, so a change to the set doesn't reach it.</p>
       <div class="pp-actions"><button type="button" class="pp-btn" data-rev-use-set="" data-sheet-id="${esc(sheet.id)}" ${edit ? "" : "disabled"}>Use the set's revisions</button></div>`
    : `<p class="pp-note" data-rev-set>Revisions belong to the set. A change here changes every Page in that revision.</p>`;
  const empty = rows.length === 0 ? `<p class="pp-note">No revisions yet. Each one prints in the title block's revision strip and the Drawing List.</p>` : "";
  // The revisions this Sheet didn't go out in: one click puts it in (its X on the Drawing List).
  const missing = byHand ? [] : issues.filter((issue) => !issue.sheetIds.includes(sheet.id)).slice(-3);
  const putIn = missing.length === 0 ? "" : `<p class="pp-note" data-rev-missing>Not on this Page: ${missing.map((issue) => `revision ${esc(issue.number)}`).join(", ")}.</p>
    <div class="pp-actions">${missing.map((issue) => `<button type="button" class="pp-btn" data-rev-put-in="${esc(issue.number)}" data-sheet-id="${esc(sheet.id)}" ${edit ? "" : "disabled"}
      title="Put this Page in revision ${esc(issue.number)}, as an X on the Drawing List">Put in revision ${esc(issue.number)}</button>`).join("")}</div>`;
  const fullWhy = revisionsFullWhy();
  const newest = !byHand && rows.length >= REVISION_ROW_COUNT ? `<p class="pp-note" data-rev-newest>${esc(revisionsNewestWhy())}${older > 0 ? ` ${plural(older, "older revision")} ${older === 1 ? "isn't" : "aren't"} shown here.` : ""}</p>` : "";
  // Full on a hand copy: the button stays hoverable (aria-disabled, not disabled) so its tip
  // shows, and the same words sit under it (bughunt 10, left item 2).
  const state = !edit ? "disabled" : full ? `aria-disabled="true" aria-describedby="rev-full-why"` : "";
  const tip = full ? fullWhy : byHand ? "Add the next number, today's date and the last initials" : "Add the next revision to every Page, with today's date";
  const add = `<div class="pp-actions"><button type="button" class="pp-btn" data-rev-add data-sheet-id="${esc(sheet.id)}" ${state}
    title="${esc(tip)}">${icon("plus", 14)}Add revision</button></div>${full && edit ? `<p class="pp-note" id="rev-full-why" data-rev-full>${esc(fullWhy)}</p>` : ""}`;
  const list = `<div class="sl rev-list" role="list" aria-label="Revisions" data-rev-list data-sheet-id="${esc(sheet.id)}">${items}</div>`;
  return `<div data-rev-section>${ppKit.section("revisions", "Revisions", `${lead}${list}${empty}${newest}${add}${putIn}`, `<span class="pp-kind num">${rows.length} of ${REVISION_ROW_COUNT}</span>`)}</div>`;
}

/** The panel's edit for one revision field, or null when the input is not one. */
export function revisionFieldEdit(field: HTMLInputElement): { action: PlotAction; done: string } | null {
  const slot = Number(field.dataset.revSlot);
  const column = field.dataset.revCol as RevisionColumn | undefined;
  const sheetId = field.dataset.sheetId ?? "";
  if (!Number.isInteger(slot) || !column || !sheetId) return null;
  const sheet = revisionsSheet();
  const item = sheet && sheet.id === sheetId ? sheetRevisions(sheet, revisionsIssues())[slot] : undefined;
  const everywhere = sheet !== null && !revisionsByHand(sheet) && item?.source === "issue";
  return {
    action: { type: "editSheetRevision", sheetId, slot, column, value: field.value.trim() },
    done: everywhere ? `Revision ${item!.row.number} changed on every Page in it` : "Revision changed",
  };
}
