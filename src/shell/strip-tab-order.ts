/**
 * Tab walks the bottom of the window as it reads: the tool dock, then the
 * strip beside it (Undo, Snap, Zoom and Drawing Scale), then the Properties
 * panel (issue 844). The strip lives inside the panel's markup, at its foot,
 * so the phone can stack it under the panel; on a desktop it floats next to
 * the dock, and the browser's own order sent Tab from the dock up into the
 * panel and only back to the strip at the end.
 *
 * This moves no markup. It puts the strip's controls right after the dock's
 * last control in the order Tab and Shift+Tab follow, and steps in only where
 * that order differs from the browser's.
 */

const TABBABLE = 'a[href], button, input, select, textarea, [tabindex], [contenteditable]:not([contenteditable="false"])';
const DOCK = '[data-dock-slot]:not([data-slot-shows="command-line"])';
const STRIP = "[data-bottom-strip]";

type Focusable = HTMLElement;

/** Controls Tab stops on, in the page's order: shown, enabled, not taken out with tabindex -1. */
export function tabbablesIn(root: ParentNode): Focusable[] {
  return [...root.querySelectorAll<Focusable>(TABBABLE)].filter((el) => {
    if (el.tabIndex < 0 || el.hasAttribute("disabled") || el.closest("[inert], [hidden]")) return false;
    if (el instanceof HTMLInputElement && el.type === "hidden") return false;
    return typeof el.checkVisibility === "function" ? el.checkVisibility({ visibilityProperty: true }) : true;
  });
}

/**
 * The order Tab should follow: the strip's controls taken out and set in
 * after the dock's last control. The same list back when either is missing.
 */
export function stripTabOrder(all: readonly Focusable[], inDock: (el: Focusable) => boolean, inStrip: (el: Focusable) => boolean): Focusable[] {
  const strip = all.filter(inStrip);
  if (strip.length === 0) return [...all];
  const rest = all.filter((el) => !inStrip(el));
  let lastDock = -1;
  rest.forEach((el, index) => { if (inDock(el)) lastDock = index; });
  if (lastDock < 0) return [...all];
  return [...rest.slice(0, lastDock + 1), ...strip, ...rest.slice(lastDock + 1)];
}

/** Where Tab (or Shift+Tab) should go from `from`, when that is not where the browser would go; else null. */
export function stripTabTarget(all: readonly Focusable[], from: Focusable, back: boolean, inDock: (el: Focusable) => boolean, inStrip: (el: Focusable) => boolean): Focusable | null {
  const order = stripTabOrder(all, inDock, inStrip);
  const at = order.indexOf(from);
  const was = all.indexOf(from);
  if (at < 0 || was < 0) return null;
  const want = order[at + (back ? -1 : 1)] ?? null;
  const natural = all[was + (back ? -1 : 1)] ?? null;
  return want && want !== natural ? want : null;
}

let installed = false;

export function installStripTabOrder(doc: Document | undefined = typeof document === "undefined" ? undefined : document): void {
  if (installed || !doc) return;
  installed = true;
  doc.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const from = doc.activeElement;
    if (!(from instanceof HTMLElement)) return;
    const frame = from.closest<HTMLElement>(".desk-stack");
    if (!frame || frame.classList.contains("is-phone") || !frame.querySelector(STRIP)) return;
    const inDock = (el: Focusable) => el.closest(DOCK) !== null;
    const inStrip = (el: Focusable) => el.closest(STRIP) !== null;
    const target = stripTabTarget(tabbablesIn(doc), from, event.shiftKey, inDock, inStrip);
    if (!target) return;
    event.preventDefault();
    target.focus();
  });
}

installStripTabOrder();
