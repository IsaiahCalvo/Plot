import type { SectionLetter } from "../document/model.ts";
import { repaintApp } from "../shell/contracts.ts";
import { cancelSheetRename } from "../shell/sheet-rename.ts";
import { openLeftPanel, setChromeState } from "../shell/chrome-state.ts";
import { closeAddSheet, openAddSheet } from "./sheet-add.ts";
import { closeDeleteSheet, openDeleteSheet } from "./sheet-delete.ts";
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

function onKey(event: KeyboardEvent): void {
  // Esc closes this module's question, card or menu before the chrome closes
  // a phone drawer under it. Installed before the chrome's keys, so it is first.
  if (event.key === "Escape") {
    const menu = document.querySelector(".sheet-menu") !== null;
    if (cancelSheetRename() || closeDeleteSheet() || closeAddSheet() || menu) {
      if (menu) closeSheetMenu();
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
  }
  const target = event.target instanceof Element ? event.target : null;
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
  if ((event.key === "Delete" || event.key === "Backspace") && !event.ctrlKey && !event.metaKey) {
    stop();
    openDeleteSheet(found.id);
  } else if (event.key === "F2") {
    stop();
    renameSheet(found.id, found.anchor);
  } else if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
    stop();
    const box = found.anchor.getBoundingClientRect();
    openSheetMenu({ sheetId: found.id, x: box.left + 12, y: box.bottom + 2, anchor: found.anchor });
  } else if (event.altKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
    const where = sectionOfSheet(doc, found.id);
    if (!where) return;
    stop();
    const step = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
    const index = Math.max(0, Math.min(where.count - 1, where.index + step));
    if (index === where.index) return;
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
