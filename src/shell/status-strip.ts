import { drawingNumber } from "../document/sheet.ts";
import { deskFocus, MODE_WORD, statusFacts } from "./contracts.ts";
import { icon } from "./icons.ts";

/**
 * Version 3 has no status strip; Rayon has none. What it said went to three
 * places: the last action is a Rayon toast at the top centre of the canvas
 * (434 wide at most, radius 11, slides down 3px), the pointer and the mode are
 * a quiet readout at the canvas's bottom-left, and the Drawing Scale and zoom
 * are the scale button in the bottom-right strip.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * Which units the cursor readout is in, said out loud. On an uncalibrated Sheet
 * the only true statement is paper inches; once a Drawing Scale exists the
 * readout can talk in feet and inches. Either way it names which.
 */
export function cursorReadout(cursor: string | null, scaleLabel: string): string {
  if (!cursor) {
    return "—";
  }
  // The desk already names its units in some readings ("x 7.38" y 11.63" paper").
  if (/\b(paper|plan)\b/i.test(cursor)) {
    return cursor;
  }
  return scaleLabel === "None" ? `Paper ${cursor}` : `Plan ${cursor}`;
}

/** `main.ts` builds its message as a `.toast` paragraph; this reads the words back out. */
export function noteFromToastHtml(toastHtml: string | undefined): { text: string; kind: string; goSheet?: string } | null {
  if (!toastHtml) {
    return null;
  }
  const kind = /data-kind="([a-z]+)"/.exec(toastHtml)?.[1] ?? "ok";
  const goSheet = /data-go-sheet="([^"]+)"/.exec(toastHtml)?.[1];
  const action = /data-action="([^"]+)"/.exec(toastHtml)?.[1];
  const text = toastHtml
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .trim();
  return text.length > 0 ? { text, kind, ...(goSheet ? { goSheet } : {}), ...(action ? { action } : {}) } : null;
}

/**
 * The toast. `main.ts` removes any `.toast` 2.8 s after an ok message, or 8 s
 * when it offers a step (Rayon's toast with one text button: "Go to PS1").
 */
export function renderToastHtml(note: { text: string; kind: string; goSheet?: string; action?: string } | null): string {
  const warning = statusFacts.get().warning;
  const go = note?.goSheet
    ? `<button type="button" class="toast-action" data-toast-go-sheet="${escapeHtml(note.goSheet)}">Go to ${escapeHtml(drawingNumber(note.goSheet))}</button>`
    : note?.action
      ? `<button type="button" class="toast-action" data-toast-action>${escapeHtml(note.action)}</button>`
      : "";
  const toast = note
    ? `<div class="toast" data-status-note data-kind="${escapeHtml(note.kind)}" role="status">${icon(note.kind === "error" ? "warn" : "info", 14)}<span>${escapeHtml(note.text)}</span>${go}<button type="button" class="toast-close" data-toast-close aria-label="Dismiss">${icon("x", 12)}</button></div>`
    : "";
  const warn = warning
    ? `<div class="toast is-sticky" data-status-warning data-kind="warn" role="status">${icon("warn", 14)}<span>${escapeHtml(warning)}</span></div>`
    : "";
  return toast || warn ? `<div class="toast-stack">${warn}${toast}</div>` : "";
}

/** Bottom-left of the canvas: the mode when it is not Sheet, and where the pointer is. */
export function renderCanvasReadoutHtml(): string {
  const facts = statusFacts.get();
  const mode = deskFocus.get();
  return `
    <div class="canvas-readout" data-canvas-readout>
      <span class="readout-mode" data-status-mode ${mode === "sheet" ? "hidden" : ""}>${escapeHtml(MODE_WORD[mode])}</span>
      <span class="readout-cursor num" data-status-cursor ${facts.cursor ? "" : "hidden"}>${escapeHtml(cursorReadout(facts.cursor, facts.scaleLabel))}</span>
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
  const mode = deskFocus.get();
  const modeNode = root.querySelector<HTMLElement>("[data-status-mode]");
  // Written only when they change: an unchanged write is still a DOM mutation
  // every observer on the page wakes for.
  if (modeNode) {
    setText(modeNode, MODE_WORD[mode]);
    setHidden(modeNode, mode === "sheet");
  }
  const pick = root.querySelector<HTMLElement>("[data-status-pick]");
  if (pick) {
    setText(pick, facts.pickNote ?? "");
    setHidden(pick, !facts.pickNote);
  }
  const cursor = root.querySelector<HTMLElement>("[data-status-cursor]");
  if (cursor) {
    setText(cursor, cursorReadout(facts.cursor, facts.scaleLabel));
    setHidden(cursor, !facts.cursor);
  }
  if (facts.scaleLabel !== "None") {
    root.querySelectorAll<HTMLElement>("[data-scale-word]").forEach((node) => {
      // Thin spaces round "=", so "3/32" = 1'-0"" fits beside 220% (round 7 review).
      setText(node, facts.scaleLabel.replace(" = ", "\u2009=\u2009"));
    });
  }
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
