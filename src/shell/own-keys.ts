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
export const LIST_ROWS = ".sl-row, .sc-card, .ml-row, .hl-row, .dh-row, .layer-pill";

/**
 * True for an arrow pressed on a row of a left panel list (Up and Down walk it), or on any other
 * control of a left panel: the keys are in the panel, so the arrow is not the plan's to nudge with.
 */
export function walksList(event: { key: string; target: unknown }): boolean {
  if (!event.key.startsWith("Arrow")) return false;
  const element = event.target as { closest?: (selector: string) => unknown } | null;
  return !!element && typeof element.closest === "function" && element.closest(`${LIST_ROWS}, [data-left-panel-host], [role="toolbar"]`) !== null;
}

/** How the keys reached the focused control: by a key (Tab, an arrow) or by a press. */
let lastInput: "key" | "pointer" = "pointer";
let focusedByKey = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => (lastInput = "key"), true);
  window.addEventListener("pointerdown", () => { lastInput = "pointer"; focusedByKey = false; }, true);
  window.addEventListener("focusin", () => (focusedByKey = lastInput === "key"), true);
}

/**
 * True for an arrow, Delete or Backspace pressed on a right-hand card control that the keys reached
 * by Tab or another key. The keys are in the card: an arrow on its More nudged the Device picked on
 * the plan, and Delete there asked to delete it (broken-feel audit, fault 98). A control he clicked
 * keeps the old way, so a click on a card button followed by an arrow still nudges the pick, as in
 * Figma. Not `:focus-visible`: Chrome turns that on at the first key, even after a click.
 */
export function inCard(event: { key: string; target: unknown }): boolean {
  if (!event.key.startsWith("Arrow") && event.key !== "Delete" && event.key !== "Backspace") return false;
  const element = event.target as { closest?: (selector: string) => unknown } | null;
  return focusedByKey && !!element && typeof element.closest === "function" && element.closest(".props-panel") !== null;
}

/**
 * Enter or Space on a button he reached with Tab presses that button. With a tool in hand the tool took
 * Enter first, so "Add Page", a rail button or Share did nothing from the keyboard. After a press with
 * the mouse Enter is the tool's again: he clicks Polyline, draws, and Enter ends the line.
 */
export function pressesButton(event: { key: string; target: unknown }): boolean {
  if ((event.key !== "Enter" && event.key !== " ") || !focusedByKey) return false;
  const element = event.target as { closest?: (selector: string) => unknown } | null;
  return !!element && typeof element.closest === "function" && element.closest("button, a[href], summary") !== null;
}

/**
 * The arrows walk a toolbar's buttons (WAI-ARIA toolbar pattern): Left and Right, Home and End, round
 * the ends. The tool dock and the selection bar say role="toolbar", but an arrow there did nothing,
 * or nudged the pick on the plan (broken-feel audit, fault 100). Every button stays a Tab stop.
 */
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const button = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("button") : null;
    const bar = button?.closest<HTMLElement>('[role="toolbar"]');
    if (!button || !bar || button.closest('[role="menu"], .fs-pop')) return;
    const buttons = [...bar.querySelectorAll<HTMLButtonElement>("button")].filter((one) => !one.disabled && one.getClientRects().length > 0 && !one.closest("[hidden], .fs-pop, [role='menu']"));
    const at = buttons.indexOf(button as HTMLButtonElement);
    if (at < 0 || buttons.length < 2) return;
    const to = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (at + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length;
    event.preventDefault();
    event.stopImmediatePropagation();
    buttons[to]!.focus();
  }, true);
}
