import { appWords } from "../document/app-words.ts";
import { platformKeys } from "./keymap.ts";
import { drawingNumber } from "../document/sheet.ts";
import { statusFacts } from "./contracts.ts";
import { icon } from "./icons.ts";

/**
 * Version 3 has no status strip; Rayon has none. What it said went to three
 * places: the last action is a Rayon toast at the top center of the canvas
 * (434 wide at most, radius 11, slides down 3px), the mode is a quiet readout
 * at the canvas's bottom-left (no pointer position: Isaiah, 2026-10-02), and the Drawing Scale and zoom
 * are the scale button in the bottom-right strip.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** `main.ts` builds its message as a `.toast` paragraph; this reads the words back out. */
export function noteFromToastHtml(toastHtml: string | undefined): { text: string; kind: string; goSheet?: string } | null {
  if (!toastHtml) {
    return null;
  }
  const kind = /data-kind="([a-z]+)"/.exec(toastHtml)?.[1] ?? "ok";
  const goSheet = /data-go-sheet="([^"]+)"/.exec(toastHtml)?.[1];
  const unescape = (value: string): string => value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
  // The button's words come back plain, as the message's do: "Use 1/8" = 1'-0"" showed &quot; (real-user audit).
  const rawAction = /data-action="([^"]+)"/.exec(toastHtml)?.[1];
  const action = rawAction === undefined ? undefined : unescape(rawAction);
  const text = unescape(toastHtml.replace(/<[^>]*>/g, "")).trim();
  return text.length > 0 ? { text, kind, ...(goSheet ? { goSheet } : {}), ...(action ? { action } : {}) } : null;
}

/** Plain-English hint shown when you drag a Device's tag without moving the Device itself (#563). */
export const TAG_ONLY_MOVE_HINT = "Only the tag moved — the device stayed put. Drag the symbol or edit Position X and Y to move it.";
/** Stay visible long enough to read comfortably before auto-dismissing. */
export const TAG_ONLY_MOVE_HINT_MS = 6000;

/**
 * The toast. `main.ts` removes any `.toast` 3 s after an ok message, 6 s for
 * an explanatory hint, or 8 s when it offers a step (Rayon's toast with one
 * text button: "Go to PS1").
 */
export function renderToastHtml(note: { text: string; kind: string; goSheet?: string; action?: string } | null): string {
  const warning = statusFacts.get().warning;
  const go = note?.goSheet
    ? `<button type="button" class="toast-action" data-toast-go-sheet="${escapeHtml(note.goSheet)}">Go to ${escapeHtml(drawingNumber(note.goSheet))}</button>`
    : note?.action
      ? `<button type="button" class="toast-action" data-toast-action>${escapeHtml(note.action)}</button>`
      : "";
  const toast = note
    ? `<div class="toast" data-status-note data-kind="${escapeHtml(note.kind)}" role="status">${icon(note.kind === "error" ? "warn" : "info", 14)}<span class="toast-words">${escapeHtml(appWords(platformKeys(note.text)))}</span>${go}<button type="button" class="toast-close" data-toast-close aria-label="Dismiss">${icon("x", 12)}</button></div>`
    : "";
  const warn = warning
    ? `<div class="toast is-sticky" data-status-warning data-kind="warn" role="status">${icon("warn", 14)}<span class="toast-words">${escapeHtml(appWords(platformKeys(warning)))}</span></div>`
    : "";
  return toast || warn ? `<div class="toast-stack">${warn}${toast}</div>` : "";
}

/** Remove the transient toast note (`[data-status-note]`) and its empty `.toast-stack`, leaving any sticky warning intact. */
export function removeToastNoteElement(root: ParentNode = document): void {
  const live = root.querySelector<HTMLElement>("[data-status-note]");
  if (!live) return;
  const stack = live.parentElement;
  live.remove();
  if (stack && stack.classList.contains("toast-stack") && stack.childElementCount === 0) {
    stack.remove();
  }
}

/**
 * Over the canvas: a stack pick's note. The mode's name left (Isaiah,
 * 2026-10-06): the blue strip under the tab card already says it.
 */
export function renderCanvasReadoutHtml(): string {
  const facts = statusFacts.get();
  return `
    <div class="canvas-readout" data-canvas-readout>
      <span class="readout-pick" data-status-pick ${facts.pickNote ? "" : "hidden"}>${escapeHtml(facts.pickNote ?? "")}</span>
    </div>`;
}

/**
 * The sticky warning (a title block field that will clip) is set while he types,
 * between `main.ts` paints, so it is written into the toast slot live. Without
 * this it showed only once something else repainted (workflow audit 11).
 */
function paintWarning(root: ParentNode, warning: string | null): void {
  if (typeof document === "undefined") {
    return;
  }
  const live = root.querySelector<HTMLElement>("[data-status-warning]");
  if (!warning) {
    const stack = live?.parentElement;
    live?.remove();
    if (stack && stack.classList.contains("toast-stack") && stack.childElementCount === 0) {
      stack.remove();
    }
    return;
  }
  if (live) {
    const text = live.querySelector("span");
    if (text && text.textContent !== warning) text.textContent = warning;
    return;
  }
  const holder = document.createElement("div");
  holder.innerHTML = renderToastHtml(null);
  const fresh = holder.querySelector("[data-status-warning]");
  const stack = root.querySelector(".toast-stack");
  if (!fresh) {
    return;
  }
  if (stack) {
    stack.prepend(fresh);
    return;
  }
  const walker = document.createTreeWalker(root instanceof Document ? root.body : (root as Node), NodeFilter.SHOW_COMMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeValue === "[toast") {
      node.parentNode?.insertBefore(holder.firstElementChild!, node.nextSibling);
      return;
    }
  }
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

function setHidden(node: HTMLElement, hidden: boolean): void {
  if (node.hidden !== hidden) node.hidden = hidden;
}

/**
 * The readout is repainted by `main.ts` on every action, but the pointer moves
 * hundreds of times between those paints, so W2's `statusFacts` changes are
 * written straight into the live nodes instead.
 */
export function refreshStatusStrip(root: ParentNode = document): void {
  const facts = statusFacts.get();
  // Written only when they change: an unchanged write is still a DOM mutation
  // every observer on the page wakes for.
  const pick = root.querySelector<HTMLElement>("[data-status-pick]");
  if (pick) {
    setText(pick, facts.pickNote ?? "");
    setHidden(pick, !facts.pickNote);
  }
  // A page with no scale (a schedule, the riser) says "No scale", as the strip first draws it; it
  // used to keep the last plan's scale (UI audit 12, Left 6).
  const scale = facts.scaleLabel && facts.scaleLabel !== "None" ? facts.scaleLabel : "No scale";
  root.querySelectorAll<HTMLElement>("[data-scale-word]").forEach((node) => {
    // Thin spaces round "=", so "3/32" = 1'-0"" fits beside 220% (round 7 review).
    setText(node, scale.replace(" = ", "\u2009=\u2009"));
  });
  // The right panel's Scale follows a live Viewport zoom; out of Viewport mode it keeps the Page's own.
  const live = facts.scaleLabel && facts.scaleLabel !== "None" && root.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport";
  if (live) root.querySelectorAll<HTMLElement>("[data-scale-live]").forEach((node) => setText(node, facts.scaleLabel));
  paintWarning(root, facts.warning);
  // Snap has two faces — the strip toggle and the menu row. They agree always.
  root.querySelectorAll<HTMLElement>("[data-snap-toggle]").forEach((node) => {
    if (node.getAttribute("role") === "menuitemcheckbox") {
      node.setAttribute("aria-checked", String(facts.snapOn));
    } else {
      node.setAttribute("aria-pressed", String(facts.snapOn));
      const label = facts.snapOn ? "Snap is on" : "Snap is off";
      node.dataset.tip = label;
      node.setAttribute("aria-label", label);
    }
  });
}
