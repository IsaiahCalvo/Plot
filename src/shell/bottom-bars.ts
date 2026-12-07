import { createStore, type Store } from "./store.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";
import { chromeState } from "./chrome-state.ts";

/**
 * How big the bars along the bottom stand: the tool bar in the middle and the strip at the right
 * (Undo, Redo, Snap, the scale and zoom). Isaiah, Dec 7 2026: "the bottom toolbar used to be bigger
 * ... maybe we can have a toggle that allows you to expand, contract, and collapse" them, "similar
 * heights, corner radii ... perfectly in line".
 *
 * - **Large**: the tool bar shows each group's four tools at once, 68 px tall, as it did before
 *   KAL-876 folded it; the strip beside it takes the same height on two rows.
 * - **Small** (the start): one 38 px row of lead tools, a caret opening each group, as today.
 * - **Hidden**: both step aside; one small button at the bottom brings them back. The keys and a
 *   running command's prompt still work.
 *
 * Both bars share one height, one corner, and one gap above the bottom edge in every size
 * (chrome.css, "--bars-h"). The choice is kept per browser.
 */

export type BarsSize = "large" | "small" | "hidden";

const SIZE_KEY = "plot.bottomBars.v1";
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

export function setBarsSize(size: BarsSize): void {
  if (barsSize.get() === size) return;
  try {
    localStorage.setItem(SIZE_KEY, size);
  } catch {
    // Kept for this visit only.
  }
  barsSize.set(size);
}

/** For tests. */
export function resetBarsSize(size: BarsSize = "small"): void {
  barsSize.set(size);
}

/**
 * How far up from the bottom the canvas keeps the page clear at Fit, so the bars never sit on it:
 * the bar's height, its 16 px gap below, and 10 px of air above.
 */
export function bottomBarsInset(size: BarsSize = barsSize.get()): number {
  return size === "large" ? 84 : size === "small" ? 64 : 24;
}

const SIZE_WORDS: Readonly<Record<BarsSize, string>> = {
  large: "Large toolbars",
  small: "Small toolbars",
  hidden: "Hide toolbars",
};

/**
 * The size button at the tool bar's right end, and its menu: three choices, the one in use ticked.
 * It rides the dock's flyout machinery (bind-chrome.ts), so it opens, closes and is placed like the
 * group menus beside it.
 */
export function barsSizeDockHtml(size: BarsSize = barsSize.get()): string {
  const open = chromeState().flyout === "bars";
  const rows = BARS_SIZES.map((each) => `<button type="button" class="menu-item is-check" role="menuitemradio" data-bars-size="${each}" aria-checked="${each === size}">${icon("check", 14)}<span>${SIZE_WORDS[each]}</span></button>`).join("");
  return `
      <div class="dock-grp is-single" data-dock-group="bars">
        <span class="dock-menu-anchor">
          <button type="button" class="dock-caret dock-size" data-flyout="bars" aria-expanded="${open}" aria-haspopup="menu" ${tipAttrs("Toolbar size")}>${icon(size === "large" ? "collapse" : "expand", 12)}</button>
          <div class="popover flyout dock-menu" role="menu" aria-label="Toolbar size" ${open ? "" : "hidden"}>
            <p class="menu-group">Toolbars</p>
            ${rows}
          </div>
        </span>
      </div>`;
}

/** Shown only while the bars are hidden: brings them back at the small size. */
export function barsShowHtml(): string {
  return `<button type="button" class="bars-show" data-bars-size="small" ${tipAttrs("Show toolbars")}>${icon("chev", 14)}</button>`;
}
