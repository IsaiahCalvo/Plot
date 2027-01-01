import { followMoves } from "../shell/follow-moves.ts";
import { planTextNow, planTextPending } from "../document/plan-text-read.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { WORD_MARK_PAINT, wordAt, wordsText, wordsUnder, type WordMark, type WordPiece } from "../document/word-pick.ts";
import { icon, type IconName } from "../shell/icons.ts";
import { keyText, matchesShortcut } from "../shell/keymap.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import { PX_PER_IN } from "./camera.ts";
import { editDesk } from "./edit-command.ts";
import type { Point } from "../document/geom.ts";
import { selectMode, onSelectMode } from "./select-mode.ts";

/**
 * Text Select (Shift+V), as in Survey: a drag over the plan takes its words, not the marks on it. A
 * small bar then marks them (highlight, underline, squiggle, strike) or copies them, and Ctrl+C copies too.
 */
type Host = {
  /** Text Select is on: the Select tool, on a plan he can touch. */
  readonly on: () => boolean;
  readonly mark: (mark: WordMark, pieces: readonly WordPiece[]) => void;
  readonly say: (text: string) => void;
};

let host: Host | null = null;
let picked: { sheetId: string; pieces: WordPiece[] } | null = null;
/** The last press, to tell a double-click: a pointer event has no click count. */
let pressed = { at: 0, x: 0, y: 0 };
let drag: { pointerId: number; from: Point } | null = null;

const MARKS: readonly { mark: WordMark; label: string; icon: IconName }[] = [
  { mark: "highlight", label: "Highlight", icon: "textHighlight" },
  { mark: "underline", label: "Underline", icon: "textUnderline" },
  { mark: "squiggly", label: "Squiggle", icon: "textSquiggle" },
  { mark: "strikeout", label: "Strike Through", icon: "textStrike" },
];

export const wordsPicked = (): readonly WordPiece[] => picked?.pieces ?? [];

export function clearWordPick(): boolean {
  const had = picked !== null;
  picked = null;
  paintWordPick();
  return had;
}

/** The picked words' wash and their bar, put back after a paint and kept on the words as the view moves. */
export function paintWordPick(): void {
  const desk = editDesk();
  const shown = picked && desk?.desk.isConnected && desk.sheet.id === picked.sheetId && host?.on() ? picked : null;
  const old = document.querySelector<SVGSVGElement>("[data-word-pick]");
  const bar = document.querySelector<HTMLElement>("[data-word-bar]");
  if (!shown || shown.pieces.length === 0) {
    old?.remove();
    bar?.remove();
    return;
  }
  const over = desk!.desk.querySelector<SVGSVGElement>("[data-pick-overlay]");
  if (!over) return;
  let svg = old;
  if (!svg || svg.previousElementSibling !== over) {
    old?.remove();
    over.insertAdjacentHTML("afterend", `<svg class="pick-overlay" data-word-pick data-paint-kept aria-hidden="true"></svg>`);
    svg = over.nextElementSibling as SVGSVGElement;
  }
  const view = viewportBoxInches(desk!.sheet);
  svg.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  const rects = shown.pieces.map((p) => `<rect x="${p.x0 * PX_PER_IN}" y="${p.y0 * PX_PER_IN}" width="${(p.x1 - p.x0) * PX_PER_IN}" height="${(p.y1 - p.y0) * PX_PER_IN}" />`).join("");
  const html = `<g class="word-pick">${rects}</g>`;
  if (svg.dataset.html !== html) {
    svg.innerHTML = html;
    svg.dataset.html = html;
  }
  if (drag) return void bar?.remove();
  placeBar(svg.querySelector("g")!.getBoundingClientRect(), bar);
  follow();
}

let stopFollowing: (() => void) | null = null;

/** While words are picked the bar stays on them, whatever moves the view: a wheel, a pan, a panel. */
function follow(): void {
  stopFollowing ??= followMoves(() => document.querySelector("[data-word-pick] g"), () => {
    const words = document.querySelector("[data-word-pick] g");
    const bar = document.querySelector<HTMLElement>("[data-word-bar]");
    if (picked && words && bar) {
      placeBar(words.getBoundingClientRect(), bar);
    } else if (!picked) {
      stopFollowing?.();
      stopFollowing = null;
    }
  });
}

function placeBar(words: DOMRect, bar: HTMLElement | null): void {
  let node = bar;
  if (!node) {
    document.querySelector("#app")?.insertAdjacentHTML(
      "beforeend",
      `<div class="selection-bar is-floating word-bar" data-word-bar data-paint-kept role="toolbar" aria-label="Selected text">${MARKS.map((m) => `<button type="button" class="dock-btn sel-bar-btn" data-word-mark="${m.mark}" ${tipAttrs(m.label, null)}>${icon(m.icon)}<i class="word-ink" aria-hidden="true" style="background:${WORD_MARK_PAINT[m.mark].color}"></i></button>`).join("")}<span class="sel-bar-rule" aria-hidden="true"></span><button type="button" class="dock-btn sel-bar-btn" data-word-copy ${tipAttrs("Copy text", keyText("copy"))}>${icon("copy")}</button></div>`,
    );
    node = document.querySelector<HTMLElement>("[data-word-bar]");
  }
  if (!node) return;
  const room = document.querySelector(".region-desk")?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
  const { offsetWidth: w, offsetHeight: h } = node;
  const above = words.top - h - 10;
  const top = above >= room.top + 48 ? above : words.bottom + 10;
  node.classList.toggle("is-below", top !== above);
  node.style.left = `${Math.round(Math.min(room.right - w - 8, Math.max(room.left + 8, words.left + words.width / 2 - w / 2)))}px`;
  node.style.top = `${Math.round(Math.min(room.bottom - h - 8, Math.max(room.top + 8, top)))}px`;
}

async function copyWords(): Promise<void> {
  const text = wordsText(wordsPicked());
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    host?.say("Copied the text");
  } catch {
    host?.say("Your browser didn't let Plot copy the text");
  }
}

function onDown(event: PointerEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!host?.on() || !target || event.button !== 0 || event.pointerType === "touch") return;
  const desk = editDesk();
  if (!desk || !desk.viewport.contains(target) || target.closest("[data-word-bar], .viewport-tools, .sheet-tools")) return;
  // The words are what a press is for: no mark, Block or box pick under it takes it.
  event.preventDefault();
  event.stopImmediatePropagation();
  const words = planTextNow(desk.sheet);
  const at = desk.pointFromEvent(event);
  picked = null;
  const twice = event.timeStamp - pressed.at < 500 && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 5;
  pressed = { at: twice ? 0 : event.timeStamp, x: event.clientX, y: event.clientY };
  if (twice) {
    const word = wordAt(at, words ?? []);
    picked = word ? { sheetId: desk.sheet.id, pieces: [word] } : null;
    return paintWordPick();
  }
  if (!words?.some((word) => !word.own && word.text)) host.say(planTextPending(desk.sheet) ? "Plot is still reading this plan's text" : "This plan has no text to select");
  drag = { pointerId: event.pointerId, from: at };
  paintWordPick();
}

function onMove(event: PointerEvent): void {
  const desk = editDesk();
  if (!drag || event.pointerId !== drag.pointerId || !desk) return;
  // Asked again on each move: the first ask of a visit only starts the read.
  picked = { sheetId: desk.sheet.id, pieces: wordsUnder(drag.from, desk.pointFromEvent(event), planTextNow(desk.sheet) ?? []) };
  paintWordPick();
}

function onEnd(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  drag = null;
  if (picked?.pieces.length === 0) picked = null;
  paintWordPick();
}

function onKey(event: KeyboardEvent): void {
  if (!picked || !host?.on() || (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]"))) return;
  if (matchesShortcut(event, "copy")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    void copyWords();
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    drag = null;
    clearWordPick();
  }
}

export function installWordSelect(next: Host): void {
  host = next;
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onEnd);
  window.addEventListener("pointercancel", onEnd);
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-word-mark], [data-word-copy]") : null;
    if (!button || !picked) return;
    if (button.hasAttribute("data-word-copy")) return void copyWords();
    const pieces = picked.pieces;
    clearWordPick();
    host?.mark(button.dataset.wordMark as WordMark, pieces);
  });
  onSelectMode(() => {
    if (selectMode() !== "text") clearWordPick();
    document.documentElement.classList.toggle("is-text-select", selectMode() === "text");
  });
}
