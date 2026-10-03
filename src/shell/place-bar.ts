import { formatDeviceName, nextSequence, type Block } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { tileWords } from "../sheet/stencil.ts";
import { libraryView } from "../sheet/library-panel.ts";
import { librarySymbol } from "../library/catalog.ts";
import { icon } from "./icons.ts";
import { keyText, matchesShortcut } from "./keymap.ts";
import { slot } from "./paint-slots.ts";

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
  placing = { name: tileWords(document, block).name, next: nextTagPreview(document, block, sheet?.buildingFloor ?? 1) };
}

/** The tag the next drop of a Block gets on a floor: the same rule the drop uses (device.ts `nextSequence`). */
export function nextTagPreview(document: PlotDocument, block: Block, floor: number): string {
  const series = document.stencil.series.find((item) => item.id === block.seriesId);
  return series ? formatDeviceName(series, floor, nextSequence(document.devices, series.id, floor, series, document.tagCounters)) : "";
}

export function isPlacing(): boolean {
  return placing !== null || libraryView.armed !== null;
}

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

/** The bar that stands in the dock slot while a Block is armed. Empty otherwise. */
export function renderPlacingStackHtml(): string {
  const symbol = !placing && libraryView.armed ? librarySymbol(libraryView.armed) : undefined;
  if (!placing && !symbol) return "";
  // A finger taps and has no arrow keys: the phone's line is short enough to show the tag.
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const prompt = placing
    ? touch
      ? `Tap the plan to drop <b>${esc(placing.name)}</b> · next <b class="num">${esc(placing.next)}</b>`
      : `Click the plan, or arrows and Enter, to drop <b>${esc(placing.name)}</b> · next <b class="num">${esc(placing.next)}</b>`
    : touch
      ? `Tap the plan to place <b>${esc(symbol!.name)}</b>`
      : `Click the plan to place <b>${esc(symbol!.name)}</b> · R turns it`;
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
