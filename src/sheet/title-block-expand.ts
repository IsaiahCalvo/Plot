import { deskFocus, saveState } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { placeCaret } from "./title-block-fields.ts";
import { expandDuration, fly, type Flight } from "./title-block-expand-motion.ts";
import { buildHost, cardOf, cardPose, floatStrip, innerOf, placeHost, sheetPose, sheetStrip } from "./title-block-expand-view.ts";
import { mirrorFromSheet } from "./title-block-expand-sync.ts";
import { bindCardCamera, type CardCamera } from "./title-block-expand-gestures.ts";

/**
 * Title block Expand (Isaiah, 2026-10-07). The title block runs up the Sheet's
 * right edge, turned on its side and small. Expand, on the blue Title block
 * strip, dims and blurs the Sheet and lifts a big, level copy of the title
 * block to the middle of the canvas to type in. It is the same fields: typing
 * in the copy writes the same model and shows on the Sheet at once, and an
 * undo or a change from the right panel shows in the copy after the paint.
 * Typing straight on the Sheet still works without it.
 *
 * Collapse (the same button), Esc, a click on the dim, or Done put it back,
 * flying the other way. Done also leaves the mode. Nothing is saved about it:
 * a reload comes back on the Sheet with the words he typed.
 */

let expanded = false;
let host: HTMLElement | null = null;
/** The big copy's zoom and pan (title-block-expand-gestures.ts), while it is up. */
let lens: CardCamera | null = null;
/** The flight under way, whose card it is, and the Sheet's strip it hides. */
let flight: { run: Flight; ms: number; host: HTMLElement; strip: HTMLElement } | null = null;

/** The open Sheet's strip, in any mode (main.ts reads it the same way). */
const SHEET_STRIP = ".desk .title-strip[data-title-block]:not(.tb-float-strip)";

const scrimOf = (mine: HTMLElement): HTMLElement | null => mine.querySelector<HTMLElement>("[data-tb-expand-scrim]");

/** Stop the flight under way; returns how far the other way it already is, so the next one starts there. */
function endFlight(): number {
  if (!flight) return 0;
  const { run, ms, host: flown, strip } = flight;
  const since = Math.max(0, ms - run.now());
  flight = null;
  run.cancel();
  flown.classList.remove("is-flying");
  strip.classList.remove("is-away");
  return since;
}

function startFlight(mine: HTMLElement, strip: HTMLElement, inner: HTMLElement, way: "up" | "home", since: number): boolean {
  const ms = expandDuration();
  const run = fly(cardOf(mine), scrimOf(mine), { sheet: sheetPose(inner, mine), card: cardPose(mine) }, way, ms, since);
  if (!run) return false;
  const own = { run, ms, host: mine, strip };
  flight = own;
  mine.classList.add("is-flying");
  // The Sheet's own strip is out of sight until the card is home, also when Done has taken the mode off it.
  strip.classList.add("is-away");
  void run.over.then(() => {
    if (flight !== own) return;
    endFlight();
    if (host !== mine) mine.remove();
  });
  return true;
}

export function isTitleBlockExpanded(): boolean {
  return expanded;
}

/** The Title block strip's line: what the mode means, or, expanded, what the big copy does. */
export function titleBlockLine(open = expanded): string {
  if (saveState.get() === "readonly") return "You can read the title block here, not change it.";
  return open ? "Type here. The Page changes as you type." : "Type in the title block. Done goes back to the Page.";
}

/** Expand or Collapse, just before Done on the Title block strip (edit-mode.ts). */
export function titleBlockExpandToolHtml(open = expanded): string {
  const word = open ? "Collapse" : "Expand";
  const tip = open ? "Put the title block back on the Page" : saveState.get() === "readonly" ? "Show the title block big and level" : "Show the title block big and level to type in";
  return `<button type="button" class="mode-tool" data-tb-expand aria-label="${word}" aria-pressed="${open}" data-tip="${tip}">${icon(open ? "collapse" : "expand", 14)}<span>${word}</span></button>`;
}

/** The strip is chrome the app paints; flip its button and line in place, as Move plan's lock does. */
function refreshStrip(): void {
  for (const button of document.querySelectorAll<HTMLElement>("[data-tb-expand]")) {
    if (button.getAttribute("aria-pressed") !== String(expanded)) button.outerHTML = titleBlockExpandToolHtml();
  }
  for (const line of document.querySelectorAll<HTMLElement>('[data-edit-crumbs="titleBlock"] .mode-line')) {
    if (line.textContent !== titleBlockLine()) line.textContent = titleBlockLine();
  }
}

/** The field of the copy he was last in, so a paint that takes the caret can give it back. */
let lastInCopy: { name: string; caret: number | null } | null = null;

/** Only when the caret fell to nowhere (the page or the desk): never off a control he picked. */
function giveCaretBack(mine: HTMLElement): void {
  const active = document.activeElement;
  if (!lastInCopy || mine.contains(active)) return;
  if (active && active !== document.body && !(active instanceof HTMLElement && active.matches("[data-desk]"))) return;
  focusIn(floatStrip(mine), lastInCopy, false);
}

/** The field he is in and where his caret is in it, if it is in `root`. */
function caretIn(root: Element | null): { name: string; caret: number | null } | null {
  const active = document.activeElement;
  const field = active instanceof HTMLElement && root?.contains(active) ? active.closest<HTMLElement>("[data-field]") : null;
  if (!field?.dataset.field) return null;
  const selection = window.getSelection();
  let caret: number | null = null;
  if (selection && selection.rangeCount > 0 && field.contains(selection.focusNode)) {
    const range = document.createRange();
    range.selectNodeContents(field);
    range.setEnd(selection.focusNode!, selection.focusOffset);
    caret = range.toString().length;
  }
  return { name: field.dataset.field, caret };
}

function focusIn(root: Element | null, at: { name: string; caret: number | null } | null, fallback: boolean): HTMLElement | null {
  const named = at ? root?.querySelector<HTMLElement>(`[data-field="${CSS.escape(at.name)}"]`) : null;
  const field = named?.isContentEditable ? named : fallback ? (root?.querySelector<HTMLElement>("[data-field][contenteditable]") ?? null) : null;
  if (!field) return null;
  field.focus({ preventScroll: true });
  placeCaret(field, named ? (at?.caret ?? null) : null);
  return field;
}

export function expandTitleBlock(): void {
  const strip = sheetStrip();
  const inner = innerOf(strip);
  if (expanded || deskFocus.get() !== "titleBlock" || !strip || !inner) return;
  const at = caretIn(strip);
  expanded = true;
  lastInCopy = null;
  // Still on its way home? The new one starts from where it is.
  const old = flight?.host;
  const since = endFlight();
  old?.remove();
  host?.remove();
  host = buildHost(inner);
  const mine = host;
  document.body.append(mine);
  placeHost(mine);
  lens = bindCardCamera(mine);
  refreshStrip();
  focusIn(floatStrip(mine), at, true);
  mine.classList.add("is-open");
  startFlight(mine, strip, inner, "up", since);
}

/** Put it back. `toSheet` carries the caret back to the same field on the Sheet. */
export function collapseTitleBlock(toSheet = false): void {
  if (!expanded) return;
  expanded = false;
  lastInCopy = null;
  refreshStrip();
  const mine = host;
  host = null;
  // The readout goes back to the Sheet; the copy flies home from where the camera left it.
  lens?.release();
  lens = null;
  if (!mine) return;
  const at = caretIn(mine);
  const strip = sheetStrip();
  const inner = innerOf(strip);
  if (toSheet) focusIn(strip, at, false);
  else if (mine.contains(document.activeElement) && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  const since = endFlight();
  mine.classList.add("is-closing");
  mine.classList.remove("is-open");
  if (!strip || !inner || inner.getClientRects().length === 0 || !startFlight(mine, strip, inner, "home", since)) mine.remove();
}

export function toggleTitleBlockExpand(): void {
  if (expanded) collapseTitleBlock(true);
  else expandTitleBlock();
}

/**
 * After every paint (bind-chrome.ts applyChromeState): leave with the mode,
 * follow the canvas if it moved, and show in the copy what the paint wrote on
 * the Sheet (an undo, the right panel, another Sheet's words).
 */
export function syncTitleBlockExpand(): void {
  // Done paints the Sheet as the card flies home: the strip may be a new one, and it stays out of sight too.
  if (flight) {
    if (!flight.strip.isConnected) flight.strip = document.querySelector<HTMLElement>(SHEET_STRIP) ?? flight.strip;
    flight.strip.classList.add("is-away");
  }
  if (!expanded) return;
  const strip = sheetStrip();
  if (deskFocus.get() !== "titleBlock" || !strip || !host) {
    collapseTitleBlock();
    return;
  }
  refreshStrip();
  placeHost(host);
  lens?.refresh();
  mirrorFromSheet(strip, host);
  giveCaretBack(host);
}

function install(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotTbExpand) return;
  marks.__plotTbExpand = true;
  deskFocus.onChange((focus) => {
    if (focus !== "titleBlock") collapseTitleBlock();
  });
  // A press on Expand leaves the caret in the field he is in, so it can follow him up.
  document.addEventListener(
    "mousedown",
    (event) => {
      if (event.target instanceof Element && event.target.closest("[data-tb-expand]")) event.preventDefault();
    },
    true,
  );
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-tb-expand]")) {
      event.preventDefault();
      toggleTitleBlockExpand();
    } else if (target?.closest("[data-tb-expand-scrim]") && host?.classList.contains("is-open")) {
      collapseTitleBlock(true);
    }
  });
  document.addEventListener("focusout", (event) => {
    const field = event.target instanceof HTMLElement && host?.contains(event.target) ? event.target.closest<HTMLElement>("[data-field]") : null;
    if (field) lastInCopy = caretIn(host);
  }, true);
  // Esc puts the copy back first; the next Esc leaves the mode, as on the Sheet.
  window.addEventListener(
    "keydown",
    (event) => {
      // The zoom keys are the card's while it is up, caret in a field or not.
      if (expanded && !event.defaultPrevented && lens?.key(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.key !== "Escape" || !expanded || event.defaultPrevented) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      collapseTitleBlock(true);
    },
    true,
  );
  window.addEventListener("resize", () => {
    if (host && expanded) {
      placeHost(host);
      lens?.refresh();
    }
  });
}

install();

