import type { PlotDocument } from "../document/model.ts";
import { SAVE_WORD, saveState } from "./contracts.ts";
import { chromeState } from "./chrome-state.ts";
import { icon } from "./icons.ts";

/**
 * §2.2 — the 44px title bar. Plot mark, File, the Project name you click to
 * rename, the sheet tabs grouped by Section with a `+`, the save state, and the
 * one filled `Issue` button on the whole surface.
 *
 * Version 1 put the sheet tabs at the bottom of the page and the save state in a
 * green toast that landed on the toolbar. Both are closed here: CH-6, CH-11.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderSaveStateHtml(): string {
  const value = saveState.get();
  const word = SAVE_WORD[value];
  const shape =
    value === "saving"
      ? `<span class="save-spin" aria-hidden="true"></span>`
      : `<span class="save-dot ${value === "unsaved" ? "is-unsaved" : "is-saved"}" aria-hidden="true"></span>`;
  const why =
    value === "unsaved"
      ? "The last write to the .plt has not landed yet. Ctrl+S writes it again."
      : value === "saving"
        ? "Writing the .plt now"
        : "Every action is already written to the .plt";
  return `<span class="save-state" data-save-state="${value}" title="${escapeAttr(why)}">${shape}<span>${word}</span></span>`;
}

/** §2.2 — tabs grouped under their Section letter, never collapsed into a menu. */
export function renderSheetTabStripHtml(input: {
  document: PlotDocument;
  selectedSheetId: string | null;
  busy: boolean;
}): string {
  const groups = input.document.sections
    .filter((section) => section.sheets.length > 0)
    .map((section) => {
      const tabs = section.sheets
        .map((sheet) => {
          const current = sheet.id === input.selectedSheetId;
          const title = sheet.titleBlock.drawingTitle || sheet.name;
          return `<button type="button" class="sheet-tab" role="tab" data-open-sheet="${escapeAttr(sheet.id)}" data-sheet-tab="${escapeAttr(sheet.id)}" aria-selected="${current}" aria-current="${current}" title="${escapeAttr(`${sheet.id} · ${title}`)}">${escapeAttr(sheet.id)}</button>`;
        })
        .join("");
      return `<span class="tab-section"><span class="tab-section-letter">${escapeAttr(section.letter)}</span>${tabs}</span>`;
    })
    .join("");
  const addLetter = input.document.sections.find((section) => section.letter === "B" && section.title.length > 0)
    ?? input.document.sections.find((section) => section.title.length > 0);
  const add = addLetter
    ? `<button type="button" class="tab-add" data-add-sheet="${escapeAttr(addLetter.letter)}" ${input.busy ? "disabled" : ""} title="Add a Sheet to Section ${escapeAttr(addLetter.letter)}" aria-label="Add Sheet">${icon("plus", 14)}</button>`
    : "";
  return `
    <div class="sheet-tab-strip" data-sheet-tabs role="tablist" aria-label="Sheets">
      ${groups || `<span class="tab-empty">No Sheets yet</span>`}
      ${add}
    </div>`;
}

/**
 * Right-click the open tab: Duplicate… and the building floor. Feature map 9
 * and 10.
 *
 * It is always in the DOM for the open Sheet, hidden, because `main.ts` binds
 * `[data-duplicate-sheet]` and `desk.ts` binds `[data-building-floor]` at paint.
 * Showing it later is a class change, not a second render.
 */
export function renderSheetTabMenuHtml(input: { document: PlotDocument; sheetId: string }): string {
  const sheet = input.document.sections.flatMap((section) => section.sheets).find((item) => item.id === input.sheetId);
  if (!sheet) {
    return "";
  }
  const open = chromeState().tabMenuSheetId === sheet.id;
  return `
    <div class="popover tab-menu" data-tab-menu="${escapeAttr(sheet.id)}" role="menu" aria-label="Sheet ${escapeAttr(sheet.id)}" ${open ? "" : "hidden"}>
      <p class="popover-head">Sheet ${escapeAttr(sheet.id)}</p>
      <button type="button" class="menu-item" data-duplicate-sheet role="menuitem">Duplicate…</button>
      <label class="menu-field">Floor in the building
        <input data-building-floor type="number" min="1" step="1" inputmode="numeric" value="${sheet.buildingFloor}" />
      </label>
      <p class="menu-note">The Sheet's title is in the title block. Double-click it on the paper.</p>
    </div>`;
}

export function renderTitleBarHtml(input: {
  document: PlotDocument;
  selectedSheetId: string | null;
  busy: boolean;
  fileHtml: string;
}): string {
  const name = input.document.project.name;
  const tabMenu = input.selectedSheetId
    ? renderSheetTabMenuHtml({ document: input.document, sheetId: input.selectedSheetId })
    : "";
  return `
    <header class="title-bar">
      <span class="plot-mark">${icon("plot", 20)}<b>Plot</b></span>
      ${input.fileHtml}
      <button type="button" class="title-project" data-toggle-chrome="file" title="Rename this Project in the File menu">${escapeAttr(name)}</button>
      <button type="button" class="phone-chooser" data-phone-stop="sheets" title="Choose a Sheet">${escapeAttr(input.selectedSheetId ?? "No Sheet")}${icon("chev", 12)}</button>
      ${renderSheetTabStripHtml(input)}
      ${renderSaveStateHtml()}
      <button type="button" class="btn-primary" id="print-set" ${input.busy ? "disabled" : ""} title="Issue a PDF of this set — Ctrl+P">${icon("print")}Issue</button>
      ${tabMenu}
    </header>`;
}
