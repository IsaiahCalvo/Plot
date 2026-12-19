import { formatDeviceName, nextSequence, sheetBuildingsOf, sheetTagBuilding, withTagBuildings, type Block } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { tileWords } from "../sheet/stencil.ts";
import { libraryView } from "../sheet/library-panel.ts";
import { librarySymbol } from "../library/catalog.ts";
import { icon } from "./icons.ts";
import { keyText, matchesShortcut } from "./keymap.ts";
import { markSlotDirty, slot } from "./paint-slots.ts";
import { armed } from "./armed.ts";

/**
 * Placing Blocks, the way Visio's stamp and Rayon's Loop work (workflow audit
 * 7): a clicked Stencil tile stays armed, so each click on the plan drops the
 * next tag, until Esc, Done, or another tool. While it is armed the dock gives
 * way to Rayon's command bar: the tile, the next tag, a Once / Loop toggle
 * (L), and Done. Library symbols share the same Once / Loop.
 */

export type PlaceRepeat = "once" | "loop";

export const placeMode = { repeat: "loop" as PlaceRepeat };

type Placing = { name: string; next: string } | null;
let placing: Placing = null;
/** The Keynote number a click drops, while Keynote placing is armed (main.ts `pendingMarkerNoteId`). */
let markerNumber: string | null = null;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** `main.ts` tells the bar what is armed on each paint. */
export function setPlacing(document: PlotDocument | null, sheet: Sheet | null, blockId: string | null): void {
  const block = blockId && document ? document.stencil.blocks.find((item) => item.id === blockId) : undefined;
  const series = block && document ? document.stencil.series.find((item) => item.id === block.seriesId) : undefined;
  if (!block || !document || !series) {
    placing = null;
    return;
  }
  placing = { name: tileWords(document, block).name, next: nextTagPreview(document, block, sheet?.buildingFloor ?? 1, sheet?.id) };
}

/** The tag the next drop of a Block gets on a floor: the same rule the drop uses (device.ts `nextSequence`). */
export function nextTagPreview(document: PlotDocument, block: Block, floor: number, sheetId?: string): string {
  const series = document.stencil.series.find((item) => item.id === block.seriesId);
  if (!series) return "";
  // Each building numbers from 01 (job 150 gap 3), so the preview reads the Sheet's building as the drop does.
  const sequence = withTagBuildings(sheetBuildingsOf(document.sections), () => nextSequence(document.devices, series.id, floor, series, document.tagCounters, sheetTagBuilding(sheetId)));
  return formatDeviceName(series, floor, sequence);
}

/**
 * `main.ts` says which Keynote a click drops (D#6): typed B, Enter, the bar asks for the click,
 * as every other tool does. Placing a Keynote stops on Esc, Done or its own button again, not on
 * the Escape the Block bar sends, so it stays out of `isPlacing`.
 */
export function setPlacingMarker(number: number | string | null): void {
  markerNumber = number === null ? null : String(number);
}

export function isPlacing(): boolean {
  return placing !== null || libraryView.armed !== null;
}
armed.placing = isPlacing;

export function togglePlaceRepeat(value?: PlaceRepeat): PlaceRepeat {
  placeMode.repeat = value ?? (placeMode.repeat === "once" ? "loop" : "once");
  document.querySelectorAll<HTMLElement>("[data-place-repeat]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.placeRepeat === placeMode.repeat));
  });
  return placeMode.repeat;
}

function toggle(value: PlaceRepeat, label: string): string {
  return `<button type="button" class="seg-item" data-place-repeat="${value}" aria-pressed="${placeMode.repeat === value}" data-tip="${label}" data-tip-key="${keyText("place-repeat")}" aria-label="${label}">${label}</button>`;
}

/** How long a placing note ("Click inside the plan frame") stands in for the prompt. */
export const PLACE_NOTE_MS = 1600;

/** A short note shown in place of the prompt, until `until` (performance.now ms). */
let note: { text: string; until: number } | null = null;
let noteTimer = 0;

function isTouch(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/**
 * BUGHUNT-3, finding 7: a click on the paper outside the plan frame drops
 * nothing. The command bar says so for a moment, then shows its prompt again.
 */
export function flashPlaceNote(text: string, now: number = performance.now()): void {
  note = { text, until: now + PLACE_NOTE_MS };
  writePrompt();
  if (typeof window === "undefined") return;
  window.clearTimeout(noteTimer);
  noteTimer = window.setTimeout(() => {
    note = null;
    writePrompt();
  }, PLACE_NOTE_MS);
}

/** Writes the prompt into the bar now, outside a paint; the next paint keeps it (slot marked dirty). */
function writePrompt(): void {
  if (typeof document === "undefined") return;
  const node = document.querySelector<HTMLElement>("[data-place-stack] .command-prompt");
  if (!node) return;
  const html = promptHtml();
  if (!html) return;
  node.innerHTML = slot("place-prompt", html);
  markSlotDirty("place-prompt");
}

function noteShowing(now: number = performance.now()): boolean {
  return note !== null && now < note.until;
}

/** The bar's line: the note while it stands, else what a click drops and the next tag. */
function promptHtml(): string {
  const symbol = !placing && libraryView.armed ? librarySymbol(libraryView.armed) : undefined;
  if (!placing && !symbol && markerNumber !== null) {
    return `${isTouch() ? "Tap" : "Click"} the plan to drop <b>Keynote ${esc(markerNumber)}</b> · each click drops one more`;
  }
  if (!placing && !symbol) return "";
  if (note && noteShowing()) return `<span class="command-note">${esc(note.text)}</span>`;
  // A finger taps and has no arrow keys: the phone's line is short enough to show the tag.
  const touch = isTouch();
  return placing
    ? touch
      ? `Tap the plan to drop <b>${esc(placing.name)}</b> · next <b class="num">${esc(placing.next)}</b>`
      : `Click the plan, or arrows and Enter, to drop <b>${esc(placing.name)}</b> · next <b class="num">${esc(placing.next)}</b>`
    : touch
      ? `Tap the plan to place <b>${esc(symbol!.name)}</b>`
      : `Click the plan to place <b>${esc(symbol!.name)}</b> · R turns it`;
}

/** The bar that stands in the dock slot while a Block is armed. Empty otherwise. */
export function renderPlacingStackHtml(): string {
  const prompt = promptHtml();
  if (!prompt) return "";
  if (!placing && !libraryView.armed && markerNumber !== null) {
    // Done presses the Keynote verb again, which stops placing (main.ts togglePlaceMarker).
    return `
    <div class="command-stack" data-place-stack data-place-marker-stack>
      <div class="command-bar" role="status" aria-live="polite">
        <span class="command-mark" aria-hidden="true">${icon("marker")}</span>
        <span class="command-prompt">${slot("place-prompt", prompt)}</span>
        <button type="button" class="p-btn is-primary command-done" data-forward="[data-place-marker]" data-tip="Stop placing" data-tip-key="${keyText("stop")}">Done</button>
      </div>
    </div>`;
  }
  return `
    <div class="command-stack" data-place-stack>
      <div class="command-cards"><span class="grow"></span>
        <div class="command-card command-modes"><div class="seg" role="group" aria-label="After one drop">${toggle("once", "Once")}${toggle("loop", "Loop")}</div></div>
      </div>
      <div class="command-bar" role="status" aria-live="polite">
        <span class="command-mark" aria-hidden="true">${icon("block")}</span>
        <span class="command-prompt">${slot("place-prompt", prompt)}</span>
        <button type="button" class="p-btn is-primary command-done" data-place-done data-tip="Stop placing" data-tip-key="${keyText("stop")}">Done</button>
      </div>
    </div>`;
}

/** True for a press on a Sheet's paper or the desk around it, off the plan frame and off any control. */
export function missesPlanFrame(target: Element): boolean {
  if (!target.closest('[data-desk="sheet"]')) return false;
  if (target.closest("[data-viewport]")) return false;
  return !target.closest("button, input, select, textarea, a, [role='button'], [data-scroll-rails], [data-calibrate-card]");
}

function install(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotPlaceBar) return;
  marks.__plotPlaceBar = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const repeat = target?.closest<HTMLElement>("[data-place-repeat]")?.dataset.placeRepeat;
    if (repeat === "once" || repeat === "loop") togglePlaceRepeat(repeat);
    if (target?.closest("[data-place-done]")) {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    }
  });
  // A press on the Sheet's paper outside the plan frame drops nothing; say why.
  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !isPlacing()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && missesPlanFrame(target)) flashPlaceNote(isTouch() ? "Tap inside the plan frame" : "Click inside the plan frame");
  }, true);
  window.addEventListener("keydown", (event) => {
    const typing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
    if (typing || !matchesShortcut(event, "place-repeat")) return;
    if (!document.querySelector("[data-place-stack]")) return;
    event.preventDefault();
    event.stopPropagation();
    togglePlaceRepeat();
  }, true);
}

install();
