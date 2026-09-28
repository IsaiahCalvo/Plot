import { drawingNumber } from "../document/sheet.ts";
import type { PlotDocument } from "../document/model.ts";
import { icon } from "../shell/icons.ts";

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * The Sheets panel, on Rayon's canvas list: a 12/600 group title per Section,
 * then 28 px rows (radius 7, padding 0 12 0 8). The open Sheet gets the fill
 * and 12/500 text; the right side carries the drawing title in muted ink.
 *
 * Rows reuse `data-open-sheet` and the `+` reuses `data-add-sheet`, which
 * `main.ts` already binds, so this is a drop-in body for W1's left panel.
 */
export function renderSheetsListHtml(input: { document: PlotDocument; selectedSheetId: string | null; busy?: boolean }): string {
  const groups = input.document.sections
    .filter((section) => section.sheets.length > 0 || section.title.length > 0)
    .map((section) => {
      const rows = section.sheets
        .map((sheet) => {
          const current = sheet.id === input.selectedSheetId;
          const title = sheet.titleBlock.drawingTitle || sheet.name;
          return `
          <button type="button" class="sl-row" data-open-sheet="${esc(sheet.id)}" aria-current="${current}" title="${esc(`${drawingNumber(sheet.id)}, ${title}`)}">
            <span class="sl-id num">${esc(drawingNumber(sheet.id))}</span>
            <span class="sl-title">${esc(title)}</span>
          </button>`;
        })
        .join("");
      const add = section.title.length === 0 ? "" : `<button type="button" class="p-btn is-icon sl-add" data-add-sheet="${esc(section.letter)}" ${input.busy ? "disabled" : ""} aria-label="Add a Sheet to Section ${esc(section.letter)}" title="Add a Sheet to Section ${esc(section.letter)}">${icon("plus", 14)}</button>`;
      const empty = "";
      return `
        <div class="sl-group">
          <div class="sl-head"><span class="sl-letter">${esc(section.letter)}</span><span class="sl-name">${esc(section.title || `Section ${section.letter}`)}</span>${add}</div>
          ${rows}${empty}
        </div>`;
    })
    .join("");
  return `<div class="sl" data-sheets-list>${groups || `<p class="sl-empty">This Project has no Sheets yet.</p>`}</div>`;
}
