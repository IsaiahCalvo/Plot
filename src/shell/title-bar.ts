import { sheetFloorLabel } from "../document/floor-label.ts";
import { platformKeys } from "./keymap.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { drawingNumber } from "../document/sheet.ts";
import type { PlotDocument } from "../document/model.ts";
import { slot } from "./paint-slots.ts";
import { SAVED_HERE, notYetOnline, savedHereWhy, saveDotClass, saveState, saveWord, type SaveState } from "./contracts.ts";
import { KEEPS_NOTHING_WHY, keepsNothing } from "./keeps-nothing.ts";
import { chromeState } from "./chrome-state.ts";
import { bannerWhy } from "./save-banner.ts";
import { icon } from "./icons.ts";
import { keyText } from "./keymap.ts";
import { splitButtonHtml } from "./split-button.ts";
import { isGeneratedPage } from "../document/page-sources.ts";
import { isLocked } from "../document/recipes/page-state.ts";
import { pageOutOfDate } from "../document/recipes/out-of-date.ts";

/**
 * Version 3 has no title bar. What it carried moved: the save state and Issue
 * to the properties panel header, File to the rail's Menu, and the sheet tabs
 * to the top-left of the canvas. This file keeps those pieces.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The details card's sentence for each state (Survey's compact sync message). */
const SAVE_WHY: Record<SaveState, string> = {
  saved: "Plot saves every change to the job file as you work.",
  saving: "Plot is saving your changes to the job file now.",
  unsaved: platformKeys("Your changes save to the job file in a moment. Press Ctrl+S to save now."),
  failed: "Plot can't save the job file. It keeps your changes on this page and keeps trying.",
  conflict: "The job file changed in another window. Plot saves nothing here until you choose.",
  readonly: "This job is open in another tab. Take over editing to change it here.",
};

/** Whether the save chip's details card is open. Opens in every state, including "Up to date" (SUITE-RULES, #601). */
let saveDetailsOpen = false;

export function saveDetailsShown(): boolean {
  return saveDetailsOpen;
}

export function setSaveDetailsOpen(open: boolean): void {
  saveDetailsOpen = open;
}

/**
 * Survey's sync chip (src/components/SyncStatusChip.jsx) as the dot on your
 * picture (owner 2026-12-08, Survey's `badge`): the dot alone, amber while it
 * saves, and the word as its tooltip. The header has no room for the word. Clicking the
 * dot opens or shuts the titled Save status details dialog in every state
 * (with Retry when the save failed).
 */
export function renderSaveStateHtml(): string {
  const value = saveState.get();
  const word = saveWord(value);
  // A Wi-Fi with no internet still counts as online to the computer; a shared job's word knows better.
  const online = word === "Offline" ? false : globalThis.navigator?.onLine;
  const why = value === "saved" && keepsNothing() ? KEEPS_NOTHING_WHY
    : value === "saved" && online === false
    ? `${globalThis.navigator?.onLine === false ? "You are offline." : "Plot can't reach the server."} Changes still save to the job file on this computer.`
    : value === "saved" && word === SAVED_HERE ? savedHereWhy()
    : value === "readonly" ? bannerWhy() ?? SAVE_WHY.readonly : SAVE_WHY[value];
  const busy = value === "saving" || value === "unsaved";
  const dotClass = value === "saved" && notYetOnline(word) ? "is-unsaved" : saveDotClass(value, online);
  const shape = busy
    ? `<span class="save-spin" aria-hidden="true"></span>`
    : `<span class="save-dot ${dotClass}" aria-hidden="true"></span>`;
  // Owner 2026-12-08: the chip is a dot on your picture, so no spinner there:
  // saving shows as the amber dot. The details card keeps the spinner.
  const dot = `<span class="save-dot ${busy ? "is-unsaved" : dotClass}" aria-hidden="true"></span>`;
  const open = saveDetailsShown();
  const tip = open ? "" : ` data-tip="${escapeAttr(word)}" data-tip-side="right"`;
  const controls = open ? ` aria-controls="save-details"` : "";
  const label = `${word.replace(/\.\.\.$/, "")}. ${why}`;
  const actions = value === "failed"
    ? `<div class="save-details-actions"><button type="button" class="save-retry" data-save-retry>Retry now</button></div>`
    : "";
  const details = open
    ? `<div class="save-details" id="save-details" role="dialog" aria-label="Save status details" aria-labelledby="save-details-title"><div class="save-details-head"><h2 class="save-details-title" id="save-details-title">Save status details</h2><button type="button" class="p-btn is-icon save-details-close" data-save-close aria-label="Close">${icon("x", 14)}</button></div><div class="save-details-body"><div class="save-details-status">${shape}<span class="save-details-word">${escapeAttr(word)}</span></div><p class="save-details-why">${escapeAttr(why)}</p>${actions}</div></div>`
    : "";
  return slot(
    "save",
    `<span class="save-state" data-save-state="${value}"><button type="button" class="save-chip" data-save-chip aria-live="polite" aria-label="${escapeAttr(label)}" aria-expanded="${open}"${controls}${tip}>${dot}</button>${details}</span>`,
  );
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
          const named = sheet.titleBlock.drawingTitle || sheet.name || sheet.id;
          // A draft (slice 19): marked on the tab, and the tip says it is out of the set.
          const draft = sheet.inSet === false;
          // A locked page (slice 13): a lock on the tab, amber once the job has moved on.
          const locked = isLocked(sheet);
          const stale = locked && pageOutOfDate(input.document, sheet);
          const state = stale ? " (locked, out of date)" : locked ? " (locked)" : "";
          const title = `${draft ? `${named} (draft, not in the set)` : named}${state}`;
          // The number sits in .tab-num, whose hidden twin at 600 holds the chosen width, so a
          // tab never grows when it is chosen (chrome.css .tab-num, Survey's name-fit).
          const mark = locked ? `<span class="tab-lock${stale ? " is-stale" : ""}" aria-hidden="true">${icon("lock", 10)}</span>` : "";
          return `<button type="button" class="sheet-tab${draft ? " is-draft" : ""}${locked ? " is-locked" : ""}${stale ? " is-stale" : ""}"${locked ? ` data-locked="${stale ? "stale" : "current"}"` : ""} role="tab" tabindex="${current ? 0 : -1}" data-open-sheet="${escapeAttr(sheet.id)}" data-sheet-tab="${escapeAttr(sheet.id)}" data-patching="${isPatchingSheet(sheet)}"${draft ? " data-draft" : ""} aria-selected="${current}" aria-current="${current}" aria-label="${escapeAttr(`${drawingNumber(sheet.id)} ${title}`)}" data-tip="${escapeAttr(title)}" data-tip-key="${escapeAttr(drawingNumber(sheet.id))}" data-tip-side="bottom"><span class="tab-num" data-value="${escapeAttr(drawingNumber(sheet.id))}">${escapeAttr(drawingNumber(sheet.id))}</span>${mark}</button>`;
        })
        .join("");
      return `<span class="tab-section" data-section="${escapeAttr(section.letter)}"><span class="tab-section-letter">${escapeAttr(section.letter)}</span>${tabs}</span>`;
    })
    .join("");
  const addLetter = input.document.sections.find((section) => section.letter === "B" && section.title.length > 0)
    ?? input.document.sections.find((section) => section.title.length > 0);
  const add = addLetter
    ? `<button type="button" class="tab-add" data-add-sheet="${escapeAttr(addLetter.letter)}" data-add-sheet-menu ${input.busy ? "disabled" : ""} data-tip="Add a Page to Section ${escapeAttr(addLetter.letter)}" data-tip-side="bottom" aria-label="Add Page">${icon("plus", 14)}</button>`
    : "";
  const count = input.document.sections.reduce((sum, section) => sum + section.sheets.length, 0);
  // Sixty Sheets outgrow the strip (critique 5, finding 5). It scrolls with the
  // wheel, fades where it is cut (sheet-strip.ts), and the list button names
  // every Sheet, as Excel's sheet list and Chrome's tab search do.
  // "All 1 Sheets" read wrong on a one-Sheet job (critique 6).
  const allWord = count === 1 ? "All Pages" : `All ${count} Pages`;
  // In a narrow split pane the tabs fold into this one page picker (sheet-strip.ts): the open Sheet's
  // number and name, and a chevron that opens the same list of every Sheet.
  const open = input.document.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === input.selectedSheetId);
  const openName = open ? open.titleBlock.drawingTitle || open.name || "" : "";
  const picker = `<button type="button" class="tab-picker" data-sheets-menu data-tab-picker aria-haspopup="menu" aria-label="${escapeAttr(open ? `${drawingNumber(open.id)} ${openName}, pick another Page` : allWord)}" data-tip="Pick a Page" data-tip-side="bottom"><span class="tab-picker-number">${escapeAttr(open ? drawingNumber(open.id) : "Pages")}</span>${openName ? `<span class="tab-picker-name">${escapeAttr(openName)}</span>` : ""}${icon("chev", 12)}</button>`;
  return `
    <div class="sheet-tab-rail" data-sheet-tab-rail>
      ${picker}
      <div class="sheet-tab-strip" data-sheet-tabs role="tablist" aria-label="Pages">${slot("sheet-tab-groups", groups)}</div>
      <span class="tab-fade is-start" aria-hidden="true"></span>
      <span class="tab-fade is-end" aria-hidden="true"></span>
      ${add}
      <button type="button" class="tab-all" data-sheets-menu aria-haspopup="menu" aria-label="${allWord}" data-tip="${allWord}" data-tip-key="${keyText("prev-sheet")}, ${keyText("next-sheet")}" data-tip-side="bottom">${icon("caret", 14)}</button>
      ${splitButtonHtml()}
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
  // A generated Sheet keeps the item in the DOM (main.ts binds it), hidden: a copy of it means nothing.
  // Its note is always there too, hidden on a plan, so a switch between the two
  // kinds of Sheet stays a desk swap rather than a whole repaint (sheet-paint.ts).
  const generated = isGeneratedPage(input.document, sheet);
  return `
    <div class="popover tab-menu" data-tab-menu="${escapeAttr(sheet.id)}" role="menu" aria-label="Page ${escapeAttr(drawingNumber(sheet.id))}" ${open ? "" : "hidden"}>
      <p class="menu-group">Page ${escapeAttr(drawingNumber(sheet.id))}</p>
      <button type="button" class="menu-item" data-rename-sheet role="menuitem">${icon("text")}<span>Rename</span></button>
      <button type="button" class="menu-item" data-duplicate-sheet role="menuitem" ${generated ? "hidden" : ""}>${icon("duplicate")}<span>Duplicate…</span></button>
      <p class="menu-group" ${generated ? "" : "hidden"}>Plot draws this Page, so it has no copy.</p>
      <label class="menu-field"><span>Floor</span>
        <input data-building-floor data-kind="floor" type="text" spellcheck="false" autocomplete="off" value="${escapeAttr(sheetFloorLabel(sheet))}" />
      </label>
    </div>`;
}

/**
 * The sheet tabs, top-left of the canvas area: Plot's layouts, which Rayon has
 * no answer for. A small floating card of 24px tabs grouped by Section letter,
 * a `+`, and the right-click menu for the open Sheet.
 */
export function renderSheetTabsHtml(input: { document: PlotDocument; selectedSheetId: string | null; busy: boolean; modeStripHtml?: string }): string {
  const tabMenu = input.selectedSheetId ? renderSheetTabMenuHtml({ document: input.document, sheetId: input.selectedSheetId }) : "";
  // Viewport, Title block and Move plan drop a strip down out of the card (edit-mode.ts).
  // One card holds both and clips them to its round corners, so the strip opens
  // and closes inside one shape with no seam (Isaiah, 2026-10-06).
  return `<div class="sheet-tabs" data-sheet-tabs-host><div class="sheet-tab-card" data-sheet-tab-card>${renderSheetTabStripHtml(input)}${input.modeStripHtml ?? ""}</div>${tabMenu}</div>`;
}
