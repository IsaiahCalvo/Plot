/**
 * The first pick with the keys alone on a page Plot draws (a riser, a wall
 * layout, a hand-set wall, a detail Sheet). Each of those pages already walks
 * its picks with Visio's Tab and Shift+Tab ("Move from shape to shape on the
 * drawing page", Microsoft, "Keyboard shortcuts for Visio"), but only from a
 * pick the mouse made: with nothing picked, Tab left the page, so the keys
 * alone could never reach a thing on it (keys-only walk, fault 47).
 *
 * Once he has reached the page with Tab or clicked on it, and nothing is picked,
 * Tab picks the first thing and Shift+Tab the last, as Visio does. Esc lets go of the pick; the Tab after
 * that Esc moves on to the tools, so the page is never a trap.
 */
type FirstPick = (back: boolean) => boolean;

const pickers: FirstPick[] = [];

/** A page kind offers its first pick: true when its page is open, nothing on it is picked, and it picked one. */
export function offerFirstPick(pick: FirstPick): void {
  pickers.push(pick);
}

let afterEsc = false;

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => (afterEsc = false), true);
  window.addEventListener(
    "keydown",
    (event) => {
      const leaving = afterEsc;
      afterEsc = event.key === "Escape";
      if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey || leaving) return;
      if (!(event.target instanceof HTMLElement) || !event.target.matches("[data-desk]:not(.sp-desk)")) return;
      // A page that took the keys by itself is not a place he chose: its first Tab starts at the rail (tab-start.ts).
      if (event.target.dataset.autoFocus !== undefined) return;
      if (!pickers.some((pick) => pick(event.shiftKey))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}
