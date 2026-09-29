import type { PlotAction } from "../document/model.ts";
import { REVISION_ROW_COUNT, type RevisionColumn, type Sheet } from "../document/sheet.ts";
import { revisionSummary, usedRevisions } from "../document/revisions.ts";
import { GRIP } from "../sheet/sheets-panel.ts";
import { icon } from "./icons.ts";
import { keyText } from "./keymap.ts";
import { ppKit } from "./selection-panel.ts";

/**
 * The revision rows in the Title block panel (critique 7). On the paper they
 * are a rotated strip 7 px tall at Fit, and one row was three History steps.
 * Here they are the Sheets panel's list rows: one per revision, number,
 * description, date and initials; a click opens its four fields under it; the
 * grip drags it (Alt ↑ and Alt ↓ move it); the bin deletes it; Add revision
 * writes the next number, today's date and the last initials, as the strip
 * does on its first keystroke. Each is one undo step. The strip prints them
 * as before, top to bottom.
 */

const COLUMNS: readonly { column: RevisionColumn; label: string }[] = [
  { column: "number", label: "#" },
  { column: "date", label: "Date" },
  { column: "description", label: "Description" },
  { column: "by", label: "By" },
];

/** The row whose fields are open, by its place in the list, per Sheet. */
let open: { sheetId: string; index: number } | null = null;
let shown: Sheet | null = null;

export function openRevision(sheetId: string, index: number | null): void {
  open = index === null ? null : { sheetId, index };
}

export function openRevisionIndex(sheetId: string): number | null {
  return open && open.sheetId === sheetId ? open.index : null;
}

/** The Sheet the list last showed, for a repaint of the list alone. */
export function revisionsSheet(): Sheet | null {
  return shown;
}

function fields(sheet: Sheet, slot: number, number: string): string {
  const esc = ppKit.esc;
  const row = sheet.titleBlock.revisions[slot]!;
  return `<div class="rev-fields" data-rev-fields="${slot}">${COLUMNS.map(({ column, label }) =>
    ppKit.row(label, ppKit.input({
      edit: "tb-rev",
      value: row[column],
      label: `Revision ${number || slot + 1} ${label === "#" ? "number" : label}`,
      data: `data-rev-slot="${slot}" data-rev-col="${column}" data-sheet-id="${esc(sheet.id)}"`,
    }))).join("")}</div>`;
}

export function revisionsSectionHtml(sheet: Sheet): string {
  shown = sheet;
  const esc = ppKit.esc;
  const used = usedRevisions(sheet.titleBlock.revisions);
  const openAt = openRevisionIndex(sheet.id);
  const edit = ppKit.canEdit();
  const keys = [keyText("delete"), keyText("sheet-earlier"), keyText("sheet-later")].join(", ");
  const items = used.map(({ slot, row }, index) => {
    const isOpen = openAt === index && edit;
    const meta = [row.date, row.by].filter(Boolean).join(" · ");
    return `
      <div class="sl-item rev-item" data-rev-item="${index}" role="listitem">
        <span class="sl-grip" aria-hidden="true" title="Drag to reorder">${GRIP}</span>
        <button type="button" class="sl-row" data-rev-open="${index}" aria-current="${isOpen}" aria-expanded="${isOpen}"
          aria-label="${esc(revisionSummary(row))}" title="${esc(`${revisionSummary(row)}. ${keys}`)}" ${edit ? "" : "disabled"}>
          <span class="sl-id num">${esc(row.number || "–")}</span>
          <span class="sl-title">${esc(row.description || "No description")}</span>
          <span class="rev-meta num">${esc(meta)}</span>
        </button>
        <button type="button" class="sl-more" data-rev-delete="${index}" aria-label="Delete ${esc(revisionSummary(row))}" title="Delete" ${edit ? "" : "disabled"}>${icon("trash", 14)}</button>
      </div>${isOpen ? fields(sheet, slot, row.number) : ""}`;
  }).join("");
  const full = used.length >= REVISION_ROW_COUNT;
  const empty = used.length === 0 ? `<p class="pp-note">No revisions yet. Each one prints in the title block's revision strip.</p>` : "";
  const add = `<div class="pp-actions"><button type="button" class="pp-btn" data-rev-add data-sheet-id="${esc(sheet.id)}" ${edit && !full ? "" : "disabled"}
    title="${full ? `The strip holds ${REVISION_ROW_COUNT}. Delete one first.` : "The next number, today's date and the last initials"}">${icon("plus", 14)}Add revision</button></div>`;
  const list = `<div class="sl rev-list" role="list" aria-label="Revisions" data-rev-list data-sheet-id="${esc(sheet.id)}">${items}</div>`;
  return `<div data-rev-section>${ppKit.section("revisions", "Revisions", `${list}${empty}${add}`, `<span class="pp-kind num">${used.length} of ${REVISION_ROW_COUNT}</span>`)}</div>`;
}

/** The panel's edit for one revision field, or null when the input is not one. */
export function revisionFieldEdit(field: HTMLInputElement): { action: PlotAction; done: string } | null {
  const slot = Number(field.dataset.revSlot);
  const column = field.dataset.revCol as RevisionColumn | undefined;
  const sheetId = field.dataset.sheetId ?? "";
  if (!Number.isInteger(slot) || !column || !sheetId) return null;
  return { action: { type: "editTitleBlockField", sheetId, edit: { field: "revision", row: slot, column, value: field.value.trim() } }, done: "Revision changed" };
}
