/**
 * A control that owns its keys: a popover or menu, a swatch radio group, a
 * slider, the color square. The desk's arrow nudge and Delete leave a key
 * pressed there alone (UI audit 20: the arrows in the color popover moved the
 * picked shape instead of the swatch). Duck-typed for the node tests.
 */
// A modal window too: with Issue open and the keys on its words, an arrow moved the Device picked behind it (broken-feel audit, 2026-11-10).
const OWNERS = '.fs-pop, [role="menu"], [role="radiogroup"], [role="slider"], [role="listbox"], hex-color-picker, [aria-modal="true"]';

export function ownsKeys(target: unknown): boolean {
  const element = target as { closest?: (selector: string) => unknown } | null;
  return !!element && typeof element.closest === "function" && element.closest(OWNERS) !== null;
}

/** The rows of a left panel list: Up and Down walk them (bind-chrome.ts), so they never nudge the pick. */
export const LIST_ROWS = ".sl-row, .sc-card, .ml-row, .hl-row, .layer-pill";

/**
 * True for an arrow pressed on a row of a left panel list (Up and Down walk it), or on any other
 * control of a left panel: the keys are in the panel, so the arrow is not the plan's to nudge with.
 */
export function walksList(event: { key: string; target: unknown }): boolean {
  if (!event.key.startsWith("Arrow")) return false;
  const element = event.target as { closest?: (selector: string) => unknown } | null;
  return !!element && typeof element.closest === "function" && element.closest(`${LIST_ROWS}, [data-left-panel-host]`) !== null;
}
