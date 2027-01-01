import { createStore, type Store } from "./store.ts";

/**
 * How big the bars along the bottom stand: the tool bar in the middle and the strip at the right
 * (Undo, Redo, Snap, the scale and zoom). Isaiah, Dec 7 2026: "the bottom toolbar used to be bigger
 * ... maybe we can have a toggle that allows you to expand, contract, and collapse" them, "similar
 * heights, corner radii ... perfectly in line".
 *
 * - **Large** (the start since KAL-1071): the tool bar shows each group's four tools with the group's name
 *   under them; the strip beside it takes the same height on two rows. Isaiah, Dec 30: "How come the toolbar at
 *   the bottom is one line? ... we should also have the expanded version too, like we used to have."
 * - **Small**: one 38 px row of lead tools, a caret opening each group.
 * - **Hidden**: both step aside. The keys and a running command's prompt still work.
 *
 * A button at the tool bar's right end goes between Large and Small. The left rail's Toolbars button
 * (rail-foot.ts) has the same choice, as Survey's does (KAL-999), and shows or hides the bars.
 *
 * Large needs room. Where the canvas is too narrow or short for it, the bars stand Small until there is
 * room again (`barsNow`), and the choice is kept.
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
    if (typeof localStorage === "undefined") return "large";
    const value = localStorage.getItem(SIZE_KEY);
    return value === "small" || value === "hidden" ? value : "large";
  } catch {
    return "large";
  }
}

export const barsSize: Store<BarsSize> = createStore<BarsSize>(readSize());

function readShown(): BarsSize {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(SHOWN_KEY) === "small" ? "small" : "large";
  } catch {
    return "large";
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

/** Its Compact tool bar switch, and the button at the tool bar's end. */
export function toggleBarsCompact(): void {
  setBarsSize(barsSize.get() === "small" ? "large" : "small");
}

/** For tests. */
export function resetBarsSize(size: BarsSize = "large"): void {
  roomy = true;
  tall = true;
  lastShown = size === "hidden" ? "large" : size;
  barsSize.set(size);
}

/** The canvas Large needs: its tools, the strip at its longest beside them, and the gaps (chrome.css). */
const LARGE_WIDTH_PX = 960;
/** Under this height of canvas the bars keep to one row. */
export const SHORT_DESK_PX = 420;

/** The rails at both sides, which stand open whatever panel is (tokens.css `--w-rail-strip`). */
const RAILS_PX = 96;

let roomy = true;
/** The canvas is tall enough for Large. */
let tall = true;

/** Said by bind-chrome.ts with the canvas's room, before it sizes the bars. True when that turns Large on or off. */
export function setBarsRoom(width: number, height: number): boolean {
  if (height > 0) tall = height >= SHORT_DESK_PX;
  const next = width <= 0 || height <= 0 ? roomy : width >= LARGE_WIDTH_PX && height >= SHORT_DESK_PX;
  if (next === roomy) return false;
  roomy = next;
  return true;
}

export function barsHaveRoom(): boolean {
  return roomy;
}

/** The size on screen: the choice, or Small where Large has no room. */
export function barsNow(): BarsSize {
  const size = barsSize.get();
  return size === "large" && !roomy ? "small" : size;
}

/** What the button at the tool bar's end says. */
export function barsButtonTip(): string {
  return !roomy ? "Make the window bigger to show all the tools" : barsNow() === "large" ? "Show one line of tools" : "Show all the tools";
}

/** That button follows the bars wherever they were changed. */
export function syncBarsButton(root: ParentNode): void {
  const button = root.querySelector<HTMLElement>("[data-bars-toggle]");
  if (!button) return;
  const tip = barsButtonTip();
  if (button.dataset.tip !== tip) button.dataset.tip = tip;
  if (button.getAttribute("aria-label") !== tip) button.setAttribute("aria-label", tip);
  const off = String(!roomy);
  if (button.getAttribute("aria-disabled") !== off) button.setAttribute("aria-disabled", off);
}

/**
 * How far up from the bottom the canvas keeps the page clear at Fit, so the bars never sit on it:
 * the bar's height, its 16 px gap below, and 10 px of air above.
 */
export function bottomBarsInset(size: BarsSize = barsNow()): number {
  return size === "large" ? 114 : size === "small" ? 64 : 24;
}

/**
 * What the page at Fit keeps clear: by the window, not by the panel that is open. A panel that folded Large to one
 * line gave the page 50 px back, so the whole page was fitted again on the press that opened it (a quarter of a
 * second on a slow laptop) and moved down 25 px, when the narrower canvas already sets its size.
 * A split's panes set the bar's size whatever panel is open, so there the page keeps clear of the bar that shows.
 */
export function pageBarsInset(windowWidth: number, split = false): number {
  if (split) return bottomBarsInset();
  const size = barsSize.get();
  return bottomBarsInset(size === "large" && !(tall && windowWidth - RAILS_PX >= LARGE_WIDTH_PX) ? "small" : size);
}
