import { openMenuAt } from "../sheet/context-menu-bind.ts";
import { modalShown } from "./modal-trap.ts";
import type { Row } from "../sheet/context-menu.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { cameraApi } from "./contracts.ts";
import { matchesShortcut } from "./keymap.ts";

/**
 * The Sheet tab strip on a big job (critique 5, finding 5). Sixty Sheets do
 * not fit, so, as in Excel and Chrome:
 *  - the mouse wheel scrolls the strip sideways;
 *  - a cut edge fades, and a list button names every Sheet;
 *  - Ctrl+PageUp and Ctrl+PageDown open the previous and next Sheet;
 *  - the open Sheet's tab is scrolled into view when it changes.
 * Everything is delegated from the document, so a repaint of the strip needs
 * no new binding; `syncSheetStrip` runs after each paint.
 */

let strip: { left: number; open: string | null } = { left: 0, open: null };

function railOf(node: Element | null): HTMLElement | null {
  return node?.closest<HTMLElement>("[data-sheet-tab-rail]") ?? null;
}

function tabs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>("[data-sheet-tabs] [data-sheet-tab]")];
}

/** Fades, the list button and where the end fade stops, from the strip's scroll. */
function paintEdges(rail: HTMLElement): void {
  const scroller = rail.querySelector<HTMLElement>("[data-sheet-tabs]");
  if (!scroller) return;
  const max = scroller.scrollWidth - scroller.clientWidth;
  const over = max > 1;
  rail.classList.toggle("is-overflow", over);
  rail.classList.toggle("is-cut-start", over && scroller.scrollLeft > 1);
  rail.classList.toggle("is-cut-end", over && scroller.scrollLeft < max - 1);
  const end = rail.getBoundingClientRect().right - scroller.getBoundingClientRect().right;
  rail.style.setProperty("--tab-fade-end", `${Math.max(3, Math.round(end))}px`);
}

/** Below this many pixels of tabs the strip shows about one tab, cut and faded: fold it into the page picker. */
const PICKER_BELOW_PX = 140;

/**
 * A narrow split pane (docs/ui/split-view/DESIGN.md) left the strip a sliver
 * and the card a bare "+". When the tabs would show less than about three,
 * the card becomes one page picker: the open Sheet's number and name, which
 * opens the list of every Sheet, then + and Views. Measured with the strip
 * shown, so the choice does not flip back and forth.
 */
function foldIntoPicker(rail: HTMLElement, scroller: HTMLElement): void {
  const host = rail.closest<HTMLElement>("[data-sheet-tabs-host]");
  rail.classList.remove("is-picker");
  host?.classList.remove("is-picker");
  const shown = scroller.clientWidth;
  const fold = scroller.scrollWidth - shown > 1 && shown < PICKER_BELOW_PX;
  rail.classList.toggle("is-picker", fold);
  host?.classList.toggle("is-picker", fold);
}

/** After a paint: the strip keeps its scroll, and a newly opened Sheet's tab comes into view. */
export function syncSheetStrip(): void {
  const rail = document.querySelector<HTMLElement>("[data-sheet-tab-rail]");
  const scroller = rail?.querySelector<HTMLElement>("[data-sheet-tabs]");
  if (!rail || !scroller) return;
  foldIntoPicker(rail, scroller);
  watchStripWidth(rail);
  if (rail.classList.contains("is-picker")) return;
  // A fresh paint has no is-overflow yet, so the list button is hidden and the
  // strip is wider than it will be. Settle that first, or the last tab scrolls
  // to an end that the list button then covers (Rayon parity 4).
  paintEdges(rail);
  const current = scroller.querySelector<HTMLElement>('[data-sheet-tab][aria-selected="true"]');
  const open = current?.dataset.sheetTab ?? null;
  if (Math.abs(scroller.scrollLeft - strip.left) > 1) scroller.scrollLeft = strip.left;
  if (current && open !== strip.open) {
    const box = current.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    if (box.left < view.left + 24) scroller.scrollLeft -= view.left + 24 - box.left;
    else if (box.right > view.right - 24) scroller.scrollLeft += box.right - (view.right - 24);
    // The first or last tab takes the strip to its end, so no fade covers it.
    const all = tabs();
    if (current === all[0]) scroller.scrollLeft = 0;
    if (current === all[all.length - 1]) scroller.scrollLeft = scroller.scrollWidth;
  }
  strip = { left: scroller.scrollLeft, open };
  paintEdges(rail);
  watchStripWidth(rail);
}

let watched: { rail: HTMLElement; width: number; observer: ResizeObserver } | null = null;

/**
 * When the strip gets narrower or wider (the left panel opens or is dragged
 * wider, the window changes), the open Sheet's tab comes back into view
 * (bughunt 6: dragging the panel wide left T01 off the strip's end).
 */
function watchStripWidth(rail: HTMLElement): void {
  if (watched?.rail === rail || typeof ResizeObserver === "undefined") return;
  watched?.observer.disconnect();
  const observer = new ResizeObserver(() => {
    if (!watched || watched.rail !== rail) return;
    const pane = rail.closest<HTMLElement>("[data-sheet-tabs-host]")?.parentElement;
    const width = Math.round(rail.getBoundingClientRect().width) * 100000 + Math.round(pane?.getBoundingClientRect().width ?? 0);
    if (width === watched.width) return;
    watched.width = width;
    strip = { ...strip, open: null };
    syncSheetStrip();
  });
  const paneNow = rail.closest<HTMLElement>("[data-sheet-tabs-host]")?.parentElement;
  watched = { rail, width: Math.round(rail.getBoundingClientRect().width) * 100000 + Math.round(paneNow?.getBoundingClientRect().width ?? 0), observer };
  observer.observe(rail);
  // Folded into the picker, the card keeps its width while the pane grows: watch the pane too.
  const pane = rail.closest<HTMLElement>("[data-sheet-tabs-host]")?.parentElement;
  if (pane) observer.observe(pane);
}

function onWheel(event: WheelEvent): void {
  const scroller = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sheet-tabs]") : null;
  if (!scroller || event.ctrlKey || event.metaKey) return;
  // A mouse wheel only turns vertically; the strip only scrolls sideways.
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  const px = event.deltaMode === 1 ? delta * 32 : event.deltaMode === 2 ? delta * scroller.clientWidth : delta;
  if (scroller.scrollWidth <= scroller.clientWidth) return;
  event.preventDefault();
  scroller.scrollLeft += px;
}

function onScroll(event: Event): void {
  const scroller = event.target instanceof Element && event.target.matches("[data-sheet-tabs]") ? (event.target as HTMLElement) : null;
  const rail = railOf(scroller);
  if (!scroller || !rail) return;
  strip = { ...strip, left: scroller.scrollLeft };
  paintEdges(rail);
}

/** Whether a Page comes after this one, or before it. */
export function sheetThatWay(direction: 1 | -1): boolean {
  const list = tabs();
  const at = list.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
  return at >= 0 && list[at + direction] !== undefined;
}

/** Open the next or previous Sheet, in the order the tabs show them. */
export function stepSheet(direction: 1 | -1): boolean {
  const list = tabs();
  const at = list.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
  const next = list[at + direction];
  if (at < 0 || !next) return false;
  next.click();
  return true;
}

/**
 * Survey's Page Down and Up, Home, End and Ctrl+M (PdfjsViewerContainer.jsx).
 * A field, a list, a menu, a schedule or anything that scrolls keeps its own.
 */
function onViewKey(event: KeyboardEvent): void {
  const down = matchesShortcut(event, "page-down");
  const first = matchesShortcut(event, "first-sheet");
  const last = matchesShortcut(event, "last-sheet");
  const keep = matchesShortcut(event, "keep-zoom");
  if (!down && !matchesShortcut(event, "page-up") && !first && !last && !keep) return;
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const camera = cameraApi.peek();
  if (event.defaultPrevented || !desk || !camera || desk.getClientRects().length === 0) return;
  if (document.querySelector('[aria-modal="true"], dialog[open]') || isTextEntryTarget(event.target) || isTextEntryTarget(document.activeElement)) return;
  const at = event.target instanceof Element ? event.target : null;
  if (!keep && at && at !== document.body && at !== document.documentElement && !desk.contains(at)) {
    if (at.closest('[role="menu"], [role="listbox"], [role="slider"], [role="dialog"], [role="tree"], [role="grid"]')) return;
    if ((first || last) && at.closest('[role="toolbar"], [role="tablist"], [role="radiogroup"], [role="menubar"], [role="spinbutton"]')) return;
    for (let node: Element | null = at; node && node !== document.body; node = node.parentElement) {
      const flow = getComputedStyle(node).overflowY;
      if ((flow === "auto" || flow === "scroll") && node.scrollHeight > node.clientHeight + 1) return;
    }
  }
  event.preventDefault();
  if (keep) camera.keepZoom?.();
  else if (first || last) {
    const list = tabs();
    const to = first ? list[0] : list.at(-1);
    if (to && to.getAttribute("aria-selected") !== "true") to.click();
  } else if (camera.pageBy?.(down ? 1 : -1) === false) stepSheet(down ? 1 : -1);
}

function onKey(event: KeyboardEvent): void {
  const next = matchesShortcut(event, "next-sheet");
  if (!next && !matchesShortcut(event, "prev-sheet")) return;
  if (tabs().length === 0 || modalShown()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  stepSheet(next ? 1 : -1);
}

/** Every Sheet, grouped by Section, in the canvas menu's dress; the open one is ticked. */
function openSheetList(button: HTMLElement): void {
  const rows: Row[] = [];
  let section = "";
  for (const tab of tabs()) {
    const letter = tab.closest<HTMLElement>("[data-section]")?.dataset.section ?? "";
    if (section && letter !== section) rows.push({ kind: "rule" });
    section = letter;
    const id = tab.dataset.sheetTab ?? "";
    // The title only when it says more than "Page B03" (or the old "Sheet B03").
    const number = tab.textContent?.trim() ?? id;
    const tip = tab.dataset.tip ?? "";
    const title = tip && tip !== number && tip !== `Page ${number}` && tip !== `Sheet ${number}` ? ` · ${tip}` : "";
    rows.push({
      kind: "item",
      id: `sheet-${id}`,
      label: `${number}${title}`,
      ...(tab.getAttribute("aria-selected") === "true" ? { icon: "check" as const } : {}),
      run: () => document.querySelector<HTMLElement>(`[data-sheets-list] [data-open-sheet="${CSS.escape(id)}"], [data-sheet-tabs] [data-sheet-tab="${CSS.escape(id)}"]`)?.click(),
    });
  }
  const box = button.getBoundingClientRect();
  button.setAttribute("aria-expanded", "true");
  // Wide, as the Typical list is: a Page's whole name shows, not "C01 · Security Systems…" (polish 3).
  // Its right edge under the button's, so it drops down below the strip's end (edit.css: 360 wide).
  openMenuAt(Math.max(8, box.right - 360), box.bottom + 4, rows, false, "sheet-list-menu");
  const menu = document.querySelector<HTMLElement>("[data-canvas-menu]");
  // Start the list at the open Sheet.
  menu?.querySelector<HTMLElement>(".menu-item .ic")?.closest<HTMLElement>(".menu-item")?.scrollIntoView({ block: "center" });
  menu?.querySelector<HTMLElement>(".menu-item .ic")?.closest<HTMLElement>(".menu-item")?.focus({ preventScroll: true });
  const done = new MutationObserver(() => {
    if (!menu?.isConnected) {
      button.setAttribute("aria-expanded", "false");
      done.disconnect();
    }
  });
  done.observe(document.body, { childList: true });
}

function onClick(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sheets-menu]") : null;
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  openSheetList(button);
}

let installed = false;

export function installSheetStrip(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  document.addEventListener("click", onClick);
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keydown", onViewKey);
  window.addEventListener("resize", () => syncSheetStrip());
}
