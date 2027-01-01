import { isReadOnlyTab } from "../shell/read-only.ts";
import { floorAbove, isRoof } from "../document/floor-label.ts";
import "../styles/sheets-history.css";
import { nextSheetId, SECTION_LETTERS, type PlotAction, type PlotDocument, type SectionLetter } from "../document/model.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { renumberPlan } from "../document/sheet-actions.ts";
import { drawingNumber, findSheet, type Sheet } from "../document/sheet.ts";
import { icon } from "../shell/icons.ts";
import { startSheetRename } from "../shell/sheet-rename.ts";
import { createSlot } from "../shell/store.ts";

/**
 * Add, delete, move, rename and duplicate Sheets from the Sheets panel and the
 * sheet tabs. A right-click on a row or a tab opens one menu with all of them;
 * Delete on a focused row asks first; dragging a row or a tab reorders the set
 * (`sheet-drag.ts`). `main.ts` provides the one door the edits go through, so
 * each is one undo step.
 */
export type SheetHostApi = {
  document(): PlotDocument | null;
  current(): string | null;
  /**
   * Run the actions as one undo step named `label`, then say `done`. The desk
   * stays on the Sheet it was on, or moves to `open` when given, following a
   * Sheet through any renumbering.
   */
  run(actions: readonly PlotAction[], label: string, done: string, open?: string | null): boolean;
  open(sheetId: string): void;
  /** The duplicate dialog, for the open Sheet. */
  duplicate(): void;
  say(text: string, tone?: "error"): void;
  /** A toast that offers one step, such as "Renumber". */
  offer?(text: string, label: string, run: () => void): void;
};

export const sheetHost = createSlot<SheetHostApi>("sheetHost");

export function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * The Section list in a Sheet's menu and in Add a Sheet: "D · Schedules", or
 * "Section E" for a Section with no title, as the Sheets panel names it, so no
 * row reads as a bare letter (UI audit 32).
 */
export function sectionOptions(document: PlotDocument, selected: SectionLetter): string {
  const option = (letter: SectionLetter): string => {
    const title = document.sections.find((item) => item.letter === letter)?.title ?? "";
    return `<option value="${letter}" ${letter === selected ? "selected" : ""}>${title ? `${letter} · ${esc(title)}` : `Section ${letter}`}</option>`;
  };
  // The Sections in use come first; the 20-odd empty letters wait in their own
  // group under them, so the list doesn't read as a run of meaningless rows (KAL-798).
  const used = (letter: SectionLetter): boolean => {
    const section = document.sections.find((item) => item.letter === letter);
    return Boolean(section && (section.title || section.sheets.length > 0)) || letter === selected;
  };
  const inUse = SECTION_LETTERS.filter(used);
  const empty = SECTION_LETTERS.filter((letter) => !used(letter));
  return inUse.map(option).join("") + (empty.length ? `<optgroup label="Empty Sections">${empty.map(option).join("")}</optgroup>` : "");
}

export function sheetTitle(sheet: Sheet): string {
  return sheet.titleBlock.drawingTitle || sheet.name || drawingNumber(sheet.id);
}

export function sectionOfSheet(document: PlotDocument, sheetId: string): { letter: SectionLetter; index: number; count: number } | null {
  for (const section of document.sections) {
    const index = section.sheets.findIndex((sheet) => sheet.id === sheetId);
    if (index >= 0) return { letter: section.letter, index, count: section.sheets.filter((sheet) => !isPatchingSheet(sheet)).length };
  }
  return null;
}

/** Move a Sheet to a place in a Section: one step, the desk follows it. */
export function moveSheetTo(sheetId: string, letter: SectionLetter, index: number): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  if (!host || !sheet) return;
  if (!host.run([{ type: "moveSheet", sheetId, section: letter, index }], `Move Page ${drawingNumber(sheetId)}`, `Moved ${sheetTitle(sheet)}`)) return;
  // Pages keep their numbers when they move, so the strip can read B03, B01,
  // B02. Say so, and offer the renumber that lives in the Section's menu (KAL-798).
  const after = host.document();
  if (!after || !host.offer || renumberPlan(after.sections, new Set([letter])).size === 0) return;
  host.offer(`Moved ${sheetTitle(sheet)}. Pages keep their numbers, so ${letter} is out of order.`, "Renumber", () => {
    host.run([{ type: "renumberSheets", section: letter }], `Renumber Pages in ${letter}`, `Renumbered Section ${letter} by position`);
  });
}

/** Add a Sheet in `letter` on `floor`, placed at `index` (the end when absent), and open it. */
export function addSheetAt(letter: SectionLetter, floor: number, index?: number, name?: string): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  const actions: PlotAction[] = [{ type: "createSheet", section: letter, buildingFloor: floor, ...(name ? { name } : {}) }];
  // The new Sheet's id is the one createSheet gives it; placing it is part of the same step,
  // and in Section D it goes before the Patching Schedule's Sheets.
  const id = nextSheetId(doc, letter);
  const plain = doc.sections.find((item) => item.letter === letter)?.sheets.filter((sheet) => !isPatchingSheet(sheet)).length ?? 0;
  const at = Math.min(index ?? plain, plain);
  actions.push({ type: "moveSheet", sheetId: id, section: letter, index: at });
  const number = drawingNumber(id);
  host.run(actions, `Add Page ${number}`, `Added ${number}`, id);
}

/** The floor a new Sheet in a Section most likely is: one above the highest there. */
export function nextFloor(document: PlotDocument, letter: SectionLetter): number {
  const floors = document.sections.find((item) => item.letter === letter)?.sheets.filter((sheet) => !isPatchingSheet(sheet)).map((sheet) => sheet.buildingFloor) ?? [];
  const plain = floors.filter((floor) => !isRoof(floor));
  return plain.length > 0 ? floorAbove(Math.max(...plain)) : 1;
}

/** Rename in place over the row or tab that was clicked. */
export function renameSheet(sheetId: string, anchor: HTMLElement | null): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  const target = anchor ?? document.querySelector<HTMLElement>(`[data-sheet-tab="${CSS.escape(sheetId)}"]`) ?? document.querySelector<HTMLElement>(`.sl-row[data-open-sheet="${CSS.escape(sheetId)}"]`);
  if (!host || !sheet || !target || isReadOnlyTab()) return;
  if (!target.dataset.sheetTab) target.dataset.sheetTab = sheetId;
  startSheetRename(target, sheetTitle(sheet), (name) => {
    host.run([{ type: "editTitleBlockField", sheetId, edit: { field: "drawingTitle", value: name } }], `Rename Page ${drawingNumber(sheetId)}`, "Page renamed");
  });
}

export function menuButton(id: string, label: string, glyph: string, off = false, key = "", why: string | null = null): string {
  const hint = key ? `<kbd class="menu-key">${esc(key)}</kbd>` : "";
  return `<button type="button" class="menu-item" role="menuitem" data-sheet-item="${id}" ${off ? "disabled" : ""}${off && why ? ` title="${esc(why)}"` : ""}>${glyph}<span>${esc(label)}</span>${hint}</button>`;
}

export { icon };
