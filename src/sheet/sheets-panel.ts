import { drawingNumber, isInSet } from "../document/sheet.ts";
import type { PlotDocument } from "../document/model.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { pagePictureHtml, pagePicturesOn } from "./page-pictures.ts";
import { icon } from "../shell/icons.ts";

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Lucide grip-vertical: the drag handle Survey's rearrange lists carry. */
export const GRIP = `<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>`;

/**
 * The Sheets panel, on Rayon's canvas list: a 12/600 group title per Section,
 * then 28 px rows (radius 7, padding 0 12 0 8). The open Sheet gets the fill
 * and 12/500 text; the right side carries the drawing title in muted ink.
 *
 * Each row is draggable (Survey's page panel: grip on hover, the whole row on
 * a mouse, the grip on a finger) and has a `...` for the Sheet menu, which a
 * right-click opens too. `sheet-bind.ts` owns those; `main.ts` still binds
 * `data-open-sheet` and the per-Section `data-add-sheet`.
 */
export function renderSheetsListHtml(input: { document: PlotDocument; selectedSheetId: string | null; busy?: boolean }): string {
  const sections = input.document.sections;
  const pictures = pagePicturesOn();
  // An empty Section that shares its name with one that has Pages hides: two "Schedules" groups read as a mistake (KAL-614).
  const named = new Set(sections.filter((section) => section.sheets.length > 0).map((section) => section.title.trim().toLowerCase()));
  const groups = sections
    .filter((section) => section.sheets.length > 0 || (section.title.length > 0 && !named.has(section.title.trim().toLowerCase())))
    .map((section) => {
      const rows = section.sheets
        .map((sheet) => {
          const current = sheet.id === input.selectedSheetId;
          const title = sheet.titleBlock.drawingTitle || sheet.name;
          const patching = isPatchingSheet(sheet);
          const grip = patching ? `<span class="sl-grip is-fixed" aria-hidden="true"></span>` : `<span class="sl-grip" aria-hidden="true" title="Drag to reorder">${GRIP}</span>`;
          // A draft (slice 19) says so on its row; the row's ... menu puts it back in the set.
          const draft = !isInSet(sheet);
          const tip = draft ? `${drawingNumber(sheet.id)}, ${title}. Draft, not in the set: Issue leaves it out.` : `${drawingNumber(sheet.id)}, ${title}`;
          return `
          <div class="sl-item${draft ? " is-draft" : ""}" data-sheet-row="${esc(sheet.id)}" data-patching="${patching}"${draft ? " data-draft" : ""}>
            ${grip}
            <button type="button" class="sl-row" data-open-sheet="${esc(sheet.id)}" aria-current="${current}" title="${esc(tip)}" aria-keyshortcuts="Delete F2 Alt+ArrowUp Alt+ArrowDown">
              ${pictures ? pagePictureHtml(sheet) : ""}<span class="sl-id num">${esc(drawingNumber(sheet.id))}</span>
              <span class="sl-title">${esc(title)}</span>${draft ? `<span class="sl-draft">Draft</span>` : ""}
            </button>
            <button type="button" class="sl-more" data-sheet-more aria-haspopup="menu" aria-label="More for ${esc(drawingNumber(sheet.id))}" title="Rename, move, duplicate, delete">${icon("more", 14)}</button>
          </div>`;
        })
        .join("");
      const add = section.title.length === 0 ? "" : `<button type="button" class="p-btn is-icon sl-add" data-add-sheet="${esc(section.letter)}" ${input.busy ? "disabled" : ""} aria-label="Add a Page to Section ${esc(section.letter)}" title="Add a Page to Section ${esc(section.letter)}">${icon("plus", 16)}</button>`;
      const more = section.sheets.some((sheet) => !isPatchingSheet(sheet)) ? `<button type="button" class="sl-more is-section" data-section-more="${esc(section.letter)}" aria-haspopup="menu" aria-label="More for Section ${esc(section.letter)}" title="Renumber Pages in this Section">${icon("more", 14)}</button>` : "";
      const empty = section.sheets.length === 0 ? `<p class="sl-drop-hint">No Pages. Drag one here.</p>` : "";
      return `
        <div class="sl-group" data-section="${esc(section.letter)}">
          <div class="sl-head"><span class="sl-letter">${esc(section.letter)}</span><span class="sl-name">${esc(section.title || `Section ${section.letter}`)}</span>${add}${more}</div>
          ${rows}${empty}
        </div>`;
    })
    .join("");
  return `<div class="sl${pictures ? " has-pictures" : ""}" data-sheets-list>${groups || `<p class="sl-empty">This Project has no Pages yet.</p>`}</div>`;
}
