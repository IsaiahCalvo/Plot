import { deskFocus } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { placeCaret } from "./title-block-fields.ts";
import { NO_INSET, expandDuration, fly } from "./title-block-expand-motion.ts";
import { buildHost, cardPose, centerField, copyOf, floatScale, floatStrip, innerOf, matchFlow, placeHost, sheetPose, sheetStrip } from "./title-block-expand-view.ts";
import { mirrorFromSheet } from "./title-block-expand-sync.ts";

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
/** The flight under way; a newer one makes an older one's landing a no-op. */
let flight = 0;

export function isTitleBlockExpanded(): boolean {
  return expanded;
}

/** The Title block strip's line: what the mode means, or, expanded, what the big copy does. */
export function titleBlockLine(open = expanded): string {
  return open ? "Type here. The Sheet changes as you type." : "Type in the title block. Done goes back to the Sheet.";
}

/** Expand or Collapse, just before Done on the Title block strip (edit-mode.ts). */
export function titleBlockExpandToolHtml(open = expanded): string {
  const word = open ? "Collapse" : "Expand";
  const tip = open ? "Put the title block back on the Sheet" : "Show the title block big and level to type in";
  return `<button type="button" class="mode-tool" data-tb-expand aria-pressed="${open}" data-tip="${tip}">${icon(open ? "collapse" : "expand", 14)}<span>${word}</span></button>`;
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
  host?.remove();
  host = buildHost(inner);
  const mine = host;
  document.body.append(mine);
  placeHost(mine);
  refreshStrip();
  const field = focusIn(floatStrip(mine), at, true);
  centerField(mine, field);
  const from = { pose: sheetPose(inner, mine), inset: NO_INSET };
  const to = cardPose(mine);
  const ms = expandDuration();
  const flyer = copyOf(inner, false);
  flyer.style.setProperty("--desk-zoom", String(floatScale(mine)));
  const reflowed = matchFlow(flyer, mine);
  mine.classList.add("is-flying");
  mine.append(flyer);
  void mine.offsetWidth;
  mine.classList.add("is-open");
  const id = ++flight;
  void fly(flyer, from, to, ms, reflowed ? "in" : null).then(() => {
    flyer.remove();
    if (id === flight) mine.classList.remove("is-flying");
  });
}

/** Put it back. `toSheet` carries the caret back to the same field on the Sheet. */
export function collapseTitleBlock(toSheet = false): void {
  if (!expanded) return;
  expanded = false;
  lastInCopy = null;
  refreshStrip();
  const mine = host;
  host = null;
  if (!mine) return;
  const at = caretIn(mine);
  const strip = sheetStrip();
  const inner = innerOf(strip);
  const float = floatStrip(mine);
  const ms = expandDuration();
  if (toSheet) focusIn(strip, at, false);
  else if (mine.contains(document.activeElement) && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (!inner || !float || !(ms > 0) || inner.getClientRects().length === 0) {
    mine.remove();
    return;
  }
  const from = cardPose(mine);
  const to = { pose: sheetPose(inner, mine), inset: NO_INSET };
  const flyer = copyOf(innerOf(float) ?? inner, false);
  flyer.style.setProperty("--desk-zoom", String(floatScale(mine)));
  const reflowed = matchFlow(flyer, mine);
  mine.classList.add("is-flying", "is-closing");
  mine.classList.remove("is-open");
  mine.append(flyer);
  ++flight;
  void fly(flyer, from, to, ms, reflowed ? "out" : null).then(() => mine.remove());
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
  if (!expanded) return;
  const strip = sheetStrip();
  if (deskFocus.get() !== "titleBlock" || !strip || !host) {
    collapseTitleBlock();
    return;
  }
  refreshStrip();
  placeHost(host);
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
      if (event.key !== "Escape" || !expanded || event.defaultPrevented) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      collapseTitleBlock(true);
    },
    true,
  );
  // A wheel turned over the card runs along the title block, which is wider than it is tall.
  document.addEventListener(
    "wheel",
    (event) => {
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tb-expand-card]") : null;
      if (!card || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || card.scrollWidth <= card.clientWidth) return;
      event.preventDefault();
      card.scrollLeft += event.deltaY;
    },
    { passive: false },
  );
  window.addEventListener("resize", () => {
    if (host && expanded) placeHost(host);
  });
}

install();

