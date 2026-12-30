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
/**
 * The drags on the plan itself: a Device, its tag, a Marker. Here only what lies under the hand is told, as he moves
 * (`followHand`). The class on <html> restyled all 3,400 elements of the page in the first frame of the drag, a
 * tenth of a second on a slow laptop, before the Device moved (KAL-1016).
 */
export const PLAN_DRAG_MARKS = ".device-drag-layer, .device-mark.is-dragging, .device-mark.is-tag-dragging, .marker-mark.is-dragging";
export const IN_HAND = "data-in-hand";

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
/** The drag mark last found in the page: while it stands, the drag is on. */
let mark: Element | null = null;
/** What wears the grabbing cursor through a drag on the plan; null when none is on. */
let told: Set<Element> | null = null;

/** Where the hand is, for the first frame of a drag: the Device has left the spot under it by then. */
let hand: { readonly x: number; readonly y: number } | null = null;

function tell(at: EventTarget | null): void {
  if (!told || !(at instanceof Element) || told.has(at)) return;
  told.add(at);
  at.setAttribute(IN_HAND, "");
}

/** A move of a drag on the plan: what is under the pointer now says grabbing, until the drag ends. */
function followHand(event: PointerEvent): void {
  hand = { x: event.clientX, y: event.clientY };
  tell(event.target);
}

function startPlanDrag(doc: Document): void {
  if (told) return;
  told = new Set();
  if (hand) tell(doc.elementFromPoint(hand.x, hand.y));
}

function endPlanDrag(doc: Document): void {
  if (!told) return;
  for (const at of told) at.removeAttribute(IN_HAND);
  told = null;
}

/**
 * The drag mark these changes put in the page, if any. Only what changed is looked at: asked of the whole page, the
 * question was asked again on every frame of a drag, 4 ms each on a slow laptop.
 */
function markIn(records: readonly MutationRecord[]): Element | null {
  for (const record of records) {
    if (record.type === "attributes") {
      const at = record.target as Element;
      if (at.isConnected && at.matches(DRAG_MARKS)) return at;
      continue;
    }
    for (const node of record.addedNodes) {
      if (!(node instanceof Element) || !node.isConnected) continue;
      const found = node.matches(DRAG_MARKS) ? node : node.querySelector(DRAG_MARKS);
      if (found) return found;
    }
  }
  return null;
}

/**
 * The classes come on at once. Taking them off restyles every element on the page (about 20 ms), so it waits
 * until the drop has been drawn: what he let go of lands first, then the cursor goes back.
 */
function follow(doc: Document, records: readonly MutationRecord[]): void {
  const on = doc.documentElement.classList;
  const was = told !== null || on.contains(GRABBING_CLASS) || on.contains(CARRYING_CLASS);
  if (!(mark?.isConnected && mark.matches(DRAG_MARKS))) {
    // The mark he drags by can be made anew by a paint: the page is asked once, as it goes.
    mark = markIn(records) ?? (was ? doc.querySelector(DRAG_MARKS) : null);
    if (mark?.matches(PLAN_DRAG_MARKS)) startPlanDrag(doc);
    else if (mark) syncDragCursor(doc);
  } else if (!told && records.some((record) => record.target === doc.body && record.type === "childList")) {
    // A Block's ghost came or went over a drag that goes on: only the not-allowed part can change.
    syncDragCursor(doc);
  }
  if (mark || !was || owed) return;
  owed = requestAnimationFrame(() => {
    setTimeout(() => {
      owed = 0;
      // Another drag can have begun since.
      if (mark?.isConnected && mark.matches(DRAG_MARKS)) return;
      endPlanDrag(doc);
      syncDragCursor(doc);
    }, 0);
  });
}

/** Watch the page for drag marks from now on. Safe to call twice. */
export function watchDragCursor(doc: Document = document): void {
  if (observer || typeof MutationObserver === "undefined") return;
  // One check per batch of changes: a selector lookup, far cheaper than the restyle it replaces.
  observer = new MutationObserver((records) => follow(doc, records));
  observer.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  doc.addEventListener("pointermove", followHand, { capture: true, passive: true });
  syncDragCursor(doc);
}
