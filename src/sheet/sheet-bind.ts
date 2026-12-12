import type { SectionLetter } from "../document/model.ts";
import { sheetMoveRefusal } from "../document/sheet-actions.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { repaintApp } from "../shell/contracts.ts";
import { matchesShortcut } from "../shell/keymap.ts";
import { cancelSheetRename } from "../shell/sheet-rename.ts";
import { openLeftPanel, setChromeState } from "../shell/chrome-state.ts";
import { closeAddSheet, openAddSheet } from "./sheet-add.ts";
import { closeDeleteSheet, openDeleteSheet } from "./sheet-delete.ts";
import { closeDxfPreview } from "./dxf-preview.ts";
import { bindSheetDrag } from "./sheet-drag.ts";
import { moveSheetTo, renameSheet, sectionOfSheet, sheetHost } from "./sheet-manage.ts";
import { closeSheetMenu, openSectionMenu, openSheetMenu } from "./sheet-menu.ts";

/**
 * The Sheet edits' listeners, installed once and delegated from the window so
 * a repaint of `#app` never loses them: the right-click menu on rows and tabs,
 * the row's `...` button, the Add Sheet popover, drag to reorder, and the
 * keys on a focused row or tab (Delete, F2, Alt with an arrow, the menu key).
 */

function sheetOf(from: Element | null): { id: string; anchor: HTMLElement } | null {
  const row = from?.closest<HTMLElement>("[data-sheet-row]");
  if (row?.dataset.sheetRow) return { id: row.dataset.sheetRow, anchor: row.querySelector<HTMLElement>(".sl-row") ?? row };
  const tab = from?.closest<HTMLElement>("[data-sheet-tab]");
  if (tab?.dataset.sheetTab) return { id: tab.dataset.sheetTab, anchor: tab };
  return null;
}

/** After a keyboard move, keep focus on the Sheet at its new place. */
function refocus(kind: "row" | "tab", letter: SectionLetter, index: number): void {
  requestAnimationFrame(() => {
    const group = document.querySelector(kind === "row" ? `.sl-group[data-section="${letter}"]` : `.tab-section[data-section="${letter}"]`);
    const items = group?.querySelectorAll<HTMLElement>(kind === "row" ? "[data-sheet-row] .sl-row" : "[data-sheet-tab]");
    items?.[index]?.focus({ preventScroll: false });
  });
}

/**
 * The tab strip is one Tab stop (the open Sheet's tab), and the arrows move
 * between tabs, Home and End to the ends: the WAI-ARIA tabs pattern
 * (w3.org/WAI/ARIA/apg/patterns/tabs). Enter or Space opens the focused tab,
 * so an arrow never loads a Sheet on its own (manual activation).
 */
function moveTabFocus(tab: HTMLElement, event: KeyboardEvent): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const tabs = [...document.querySelectorAll<HTMLElement>("[data-sheet-tabs] [data-sheet-tab]")].filter((item) => !item.hidden);
  const at = tabs.indexOf(tab);
  if (at < 0) return false;
  const to = event.key === "ArrowRight" ? at + 1 : event.key === "ArrowLeft" ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
  if (to === null) return false;
  event.preventDefault();
  event.stopImmediatePropagation();
  const next = tabs[(to + tabs.length) % tabs.length];
  if (!next) return true;
  tabs.forEach((item) => item.setAttribute("tabindex", item === next ? "0" : "-1"));
  next.focus();
  next.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

function onKey(event: KeyboardEvent): void {
  // Esc closes this module's question, card or menu before the chrome closes
  // a phone drawer under it. Installed before the chrome's keys, so it is first.
  if (event.key === "Escape") {
    const menu = document.querySelector(".sheet-menu") !== null;
    if (cancelSheetRename() || closeDeleteSheet() || closeDxfPreview() || closeAddSheet() || menu) {
      if (menu) closeSheetMenu();
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
  }
  const target = event.target instanceof Element ? event.target : null;
  if (target?.matches("[data-sheet-tab]") && moveTabFocus(target as HTMLElement, event)) return;
  if (!target?.matches(".sl-row, [data-sheet-tab]") || !sheetHost.peek()) return;
  const found = sheetOf(target);
  const doc = sheetHost.peek()?.document();
  if (!found || !doc) return;
  const kind = target.matches("[data-sheet-tab]") ? "tab" : "row";
  // Immediate: the desk's own Delete (on picked Shapes) listens on the window too.
  const stop = (): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  if (matchesShortcut(event, "delete")) {
    stop();
    openDeleteSheet(found.id);
  } else if (matchesShortcut(event, "rename-sheet")) {
    stop();
    renameSheet(found.id, found.anchor);
  } else if (matchesShortcut(event, "open-menu")) {
    stop();
    const box = found.anchor.getBoundingClientRect();
    openSheetMenu({ sheetId: found.id, x: box.left + 12, y: box.bottom + 2, anchor: found.anchor });
  } else if (matchesShortcut(event, "sheet-earlier") || matchesShortcut(event, "sheet-later")) {
    const where = sectionOfSheet(doc, found.id);
    if (!where) return;
    stop();
    const step = matchesShortcut(event, "sheet-earlier") ? -1 : 1;
    const index = Math.max(0, Math.min(where.count - 1, where.index + step));
    // At a Section's end, or on a Sheet Plot keeps in place, the key did nothing and said nothing
    // (round four, fault 90). The menu greys these out and says why; the key says the same.
    const sheet = findSheet(doc, found.id);
    const refusal = sheet ? sheetMoveRefusal(sheet) : null;
    if (refusal) {
      sheetHost.peek()?.say(refusal);
      return;
    }
    if (index === where.index) {
      sheetHost.peek()?.say(`${drawingNumber(found.id)} is already the ${step < 0 ? "first" : "last"} Page in Section ${where.letter}. Its menu moves it to another Section.`);
      return;
    }
    moveSheetTo(found.id, where.letter, index);
    refocus(kind, where.letter, index);
  }
}

export function installSheetManage(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotSheetManage) return;
  marks.__plotSheetManage = true;
  bindSheetDrag();
  // Capture, so the tab strip's older menu (Duplicate and Floor only) never opens under this one.
  window.addEventListener("contextmenu", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const head = target?.closest<HTMLElement>(".sl-group[data-section] > .sl-head");
    const letter = head?.parentElement?.dataset.section as SectionLetter | undefined;
    if (head && letter && sheetHost.peek()) {
      event.preventDefault();
      event.stopPropagation();
      openSectionMenu({ letter, x: event.clientX, y: event.clientY, anchor: head });
      return;
    }
    const found = sheetOf(target);
    if (!found || !sheetHost.peek() || target?.closest("input")) return;
    event.preventDefault();
    event.stopPropagation();
    openSheetMenu({ sheetId: found.id, x: event.clientX, y: event.clientY, anchor: found.anchor });
  }, true);
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const more = target?.closest<HTMLElement>("[data-sheet-more]");
    if (more) {
      event.preventDefault();
      event.stopPropagation();
      const found = sheetOf(more);
      const box = more.getBoundingClientRect();
      if (found) openSheetMenu({ sheetId: found.id, x: box.right - 200, y: box.bottom + 4, anchor: found.anchor });
      return;
    }
    const sectionMore = target?.closest<HTMLElement>("[data-section-more]");
    if (sectionMore?.dataset.sectionMore) {
      event.preventDefault();
      event.stopPropagation();
      const box = sectionMore.getBoundingClientRect();
      openSectionMenu({ letter: sectionMore.dataset.sectionMore as SectionLetter, x: box.right - 240, y: box.bottom + 4, anchor: sectionMore });
      return;
    }
    const pane = target?.closest<HTMLElement>("[data-show-pane]")?.dataset.showPane;
    if (pane === "history" || pane === "markups") {
      // The phone's File drawer: the same panel, in the drawer the Layers stop uses.
      event.preventDefault();
      event.stopPropagation();
      openLeftPanel(pane);
      setChromeState({ phoneStop: "layers" });
      repaintApp.peek()?.();
      return;
    }
    const add = target?.closest<HTMLElement>("[data-add-sheet-menu]");
    if (add) {
      event.preventDefault();
      event.stopPropagation();
      openAddSheet(add);
    }
  }, true);
}
