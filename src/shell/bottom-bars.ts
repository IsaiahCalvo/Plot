import { createStore, type Store } from "./store.ts";

/**
 * How big the bars along the bottom stand: the tool bar in the middle and the strip at the right
 * (Undo, Redo, Snap, the scale and zoom). Isaiah, Dec 7 2026: "the bottom toolbar used to be bigger
 * ... maybe we can have a toggle that allows you to expand, contract, and collapse" them, "similar
 * heights, corner radii ... perfectly in line".
 *
 * - **Large**: the tool bar shows each group's four tools at once, 68 px tall, as it did before
 *   KAL-876 folded it; the strip beside it takes the same height on two rows.
 * - **Small** (the start): one 38 px row of lead tools, a caret opening each group, as today.
 * - **Hidden**: both step aside. The keys and a running command's prompt still work.
 *
 * The left rail's Toolbars button (rail-foot.ts) holds the choice, as Survey's does (KAL-999):
 * Tool bar shows or hides them, Compact tool bar is Small.
 *
 * Both bars share one height, one corner, and one gap above the bottom edge in every size
 * (chrome.css, "--bars-h"). The choice is kept per browser.
 */

export type BarsSize = "large" | "small" | "hidden";

const SIZE_KEY = "plot.bottomBars.v1";
/** Large or Small, kept while the bars are hidden, so they come back as they were. */
const SHOWN_KEY = "plot.bottomBars.shown.v1";
export const BARS_SIZES: readonly BarsSize[] = ["large", "small", "hidden"];

function readSize(): BarsSize {
  try {
    if (typeof localStorage === "undefined") return "small";
    const value = localStorage.getItem(SIZE_KEY);
    return value === "large" || value === "hidden" ? value : "small";
  } catch {
    return "small";
  }
}

export const barsSize: Store<BarsSize> = createStore<BarsSize>(readSize());

function readShown(): BarsSize {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(SHOWN_KEY) === "large" ? "large" : "small";
  } catch {
    return "small";
  }
}

let lastShown: BarsSize = barsSize.get() === "hidden" ? readShown() : barsSize.get();

export function setBarsSize(size: BarsSize): void {
  if (barsSize.get() === size) return;
  if (size !== "hidden") lastShown = size;
  try {
    localStorage.setItem(SIZE_KEY, size);
    if (size !== "hidden") localStorage.setItem(SHOWN_KEY, size);
  } catch {
    // Kept for this visit only.
  }
  barsSize.set(size);
}

/** The size the bars come back at. */
export function shownBarsSize(): BarsSize {
  return barsSize.get() === "hidden" ? lastShown : barsSize.get();
}

/** The Toolbars card's Tool bar switch. */
export function toggleBarsShown(): void {
  setBarsSize(barsSize.get() === "hidden" ? shownBarsSize() : "hidden");
}

/** Its Compact tool bar switch. */
export function toggleBarsCompact(): void {
  setBarsSize(barsSize.get() === "small" ? "large" : "small");
}

/** For tests. */
export function resetBarsSize(size: BarsSize = "small"): void {
  lastShown = size === "hidden" ? "small" : size;
  barsSize.set(size);
}

/**
 * How far up from the bottom the canvas keeps the page clear at Fit, so the bars never sit on it:
 * the bar's height, its 16 px gap below, and 10 px of air above.
 */
export function bottomBarsInset(size: BarsSize = barsSize.get()): number {
  return size === "large" ? 84 : size === "small" ? 64 : 24;
}
