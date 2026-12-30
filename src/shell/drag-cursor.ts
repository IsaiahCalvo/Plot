/**
 * The suite's drag cursor (SUITE-RULES "Drag and drop"): grabbing for the
 * whole drag, over anything, and not-allowed over chrome a Block can't land
 * on. Each drag leaves a mark in the page while it runs (a lifted row, a ghost
 * on the body, the Devices' drag layer); this watches for those marks and puts
 * a class on <html> that states.css reads.
 *
 * It was `html:has(.is-lifted, …) *` in CSS. A :has() on <html> that reaches
 * any descendant makes Chrome restyle the whole page on every change anywhere
 * in it: drawing a line rebuilt the draw overlay on each pointer move, and each
 * move restyled all 1,576 elements of the desk (about 25 ms on the cloud box,
 * two thirds of each frame; Plot smoothness pass, Nov 24). The class flips
 * twice a drag.
 */

/** A drag under way: the cursor is grabbing everywhere. */
export const DRAG_MARKS = ".is-lifted, body > .device-ghost, body > .lib-ghost, body > .sheet-drag-ghost, .device-drag-layer, .device-mark.is-dragging, .device-mark.is-tag-dragging, .marker-mark.is-dragging, .te-drop, .te-drag-wire";
/** A Block on its way to the plan: chrome that can't take it says not-allowed. */
export const CARRY_MARKS = "body > .device-ghost, body > .lib-ghost";

export const GRABBING_CLASS = "is-grabbing";
export const CARRYING_CLASS = "is-carrying-block";

/** Bring the two classes on `root` in line with the marks in `doc` now. */
export function syncDragCursor(doc: Document = document): void {
  const root = doc.documentElement;
  const grabbing = doc.querySelector(DRAG_MARKS) !== null;
  const carrying = grabbing && doc.querySelector(CARRY_MARKS) !== null;
  if (root.classList.contains(GRABBING_CLASS) !== grabbing) root.classList.toggle(GRABBING_CLASS, grabbing);
  if (root.classList.contains(CARRYING_CLASS) !== carrying) root.classList.toggle(CARRYING_CLASS, carrying);
}

let observer: MutationObserver | null = null;
let owed = 0;

/**
 * The classes come on at once. Taking them off restyles every element on the page (about 20 ms), so it waits
 * until the drop has been drawn: what he let go of lands first, then the cursor goes back.
 */
function follow(doc: Document): void {
  const on = doc.documentElement.classList;
  const ending = doc.querySelector(DRAG_MARKS) === null && (on.contains(GRABBING_CLASS) || on.contains(CARRYING_CLASS));
  if (!ending) {
    syncDragCursor(doc);
    return;
  }
  if (owed) return;
  owed = requestAnimationFrame(() => {
    setTimeout(() => {
      owed = 0;
      syncDragCursor(doc);
    }, 0);
  });
}

/** Watch the page for drag marks from now on. Safe to call twice. */
export function watchDragCursor(doc: Document = document): void {
  if (observer || typeof MutationObserver === "undefined") return;
  // One check per batch of changes: a selector lookup, far cheaper than the restyle it replaces.
  observer = new MutationObserver(() => follow(doc));
  observer.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  syncDragCursor(doc);
}
