import { createFocusTrap, type FocusTrap } from "focus-trap";

/**
 * Every dialog that says `aria-modal="true"` keeps the keyboard inside it,
 * through focus-trap (MIT), the trap Headless UI and many design systems use.
 * Before this, Tab walked out of a dialog into the desk and the dock behind
 * its backdrop, though the dialog told a screen reader nothing else was there.
 *
 * focus-trap owns the edge cases: Tab and Shift Tab wrap at either end,
 * focus that leaves by a click or a script is brought back, a dialog opened
 * over a dialog pauses the one under it and resumes it on close, and focus
 * goes back to what had it before the dialog opened.
 *
 * Plot's dialogs are built all over the app, many inside a repaint, so no
 * dialog opts in: one observer traps each modal as it lands and lets it go
 * when it leaves. Each dialog still owns its own Esc and backdrop click.
 */

const MODAL = '[aria-modal="true"]';

const traps = new Map<HTMLElement, FocusTrap>();

function focusIsLost(): boolean {
  const active = document.activeElement;
  return !active || active === document.body || !active.isConnected;
}

/** On the page and drawn: a dialog kept in the DOM but `hidden` traps nothing. */
function isShown(modal: HTMLElement): boolean {
  return modal.isConnected && modal.getClientRects().length > 0;
}

function trap(modal: HTMLElement): void {
  if (traps.has(modal) || !isShown(modal)) return;
  if (!modal.hasAttribute("tabindex")) {
    // The fallback when a dialog has nothing to tab to yet (a busy one).
    modal.setAttribute("tabindex", "-1");
  }
  const focusTrap = createFocusTrap(modal, {
    // The dialog decides its first field; take focus only when nothing inside has it.
    initialFocus: () => (modal.contains(document.activeElement) ? false : undefined),
    fallbackFocus: modal,
    escapeDeactivates: false,
    clickOutsideDeactivates: false,
    allowOutsideClick: true,
    returnFocusOnDeactivate: true,
    // A repaint swaps a dialog for its copy: the copy keeps focus, nothing returns.
    setReturnFocus: (previous) =>
      focusIsLost() && !document.querySelector(MODAL) && previous instanceof HTMLElement && previous.isConnected ? previous : false,
    tabbableOptions: { displayCheck: "full" },
  });
  traps.set(modal, focusTrap);
  try {
    focusTrap.activate();
  } catch {
    traps.delete(modal);
  }
}

function sweep(): void {
  for (const [modal, focusTrap] of traps) {
    if (!isShown(modal) || modal.getAttribute("aria-modal") !== "true") {
      traps.delete(modal);
      focusTrap.deactivate();
    }
  }
  document.querySelectorAll<HTMLElement>(MODAL).forEach(trap);
}

let bound = false;

/** Called once from `main.ts`. */
export function bindModalTraps(): void {
  if (bound || typeof MutationObserver === "undefined") return;
  bound = true;
  new MutationObserver(sweep).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-modal", "hidden"],
  });
  sweep();
}

/** How many dialogs are trapped now (for tests). */
export function trappedModalCount(): number {
  return traps.size;
}

/**
 * True while a modal dialog is on screen. The desk's edit keys (undo, paste,
 * delete...) wait until it closes, so nothing changes behind it.
 */
export function modalShown(): boolean {
  return typeof document !== "undefined" && Array.from(document.querySelectorAll<HTMLElement>(MODAL)).some(isShown);
}
