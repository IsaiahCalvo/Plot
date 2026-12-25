/**
 * The desktop dock shows one lead tool per group. The caret opens the rest.
 * Measure the canvas so the groups can wrap if a split pane has too little room.
 *
 * It measures only when the dock or one of its groups changes size, or a paint
 * hands it a new dock. It used to measure after every DOM change anywhere in
 * the page, which forced a layout on each frame of a 500-Device drag (critique
 * 5, finding 3).
 */
import { placeFlyouts } from "./flyouts.ts";
import { barsSize } from "./bottom-bars.ts";

/** Under this height of canvas the dock keeps to one row. */
const SHORT_DESK_PX = 420;

let queued = false;
let watched: HTMLElement | null = null;
let sizes: ResizeObserver | null = null;

/**
 * Fit the dock now, for the layout on screen. The properties column's glide (bind-chrome.ts) calls it
 * where the glide ends and again at its end, and no fit runs between: a fit on each frame of the glide
 * folded and unfolded the dock as the room went past its width, and it jumped (KAL-864).
 */
export function fitDockNow(): void {
  fitDock(true);
}

function fitDock(now = false): void {
  queued = false;
  const dock = document.querySelector<HTMLElement>("[data-dock]");
  if (!dock) {
    return;
  }
  if (!now && dock.closest(".is-props-gliding")) return;
  // The left panel's slide too (#854): the dock folds for its end once, as the slide starts.
  if (!now && dock.closest(".is-left-sliding")) return;
  dock.classList.remove("is-fold", "is-snug", "is-wrap");
  // A short canvas (a schedule's table docked under it at 800 px) folds the dock to its one row too: two rows
  // of tools stood on a fifth of the Sheet that was left (second-path walk, 2026-11-10).
  const room = document.querySelector<HTMLElement>(".region-desk");
  const short = room !== null && room.clientHeight > 0 && room.clientHeight < SHORT_DESK_PX;
  // Small toolbars (the start) fold to one row of lead tools on a desk; Large shows each group's four
  // (bottom-bars.ts), unless the canvas is too short or too narrow for them.
  const desktop = dock.closest("[data-app-frame]:not(.is-phone)") !== null;
  const small = barsSize.get() !== "large";
  if ((desktop && small) || short || dock.scrollWidth > dock.clientWidth + 1) {
    dock.classList.add("is-fold");
    // A few pixels short (both side panels open at 1440 wide): the gaps between the groups close up first.
    // The last button alone went onto a second row (KAL-972).
    if (dock.scrollWidth > dock.clientWidth + 1) dock.classList.add("is-snug");
    // Narrower still (a split pane): the folded groups go onto a second row, never cut off.
    if (dock.scrollWidth > dock.clientWidth + 1) dock.classList.add("is-wrap");
  }
  // Folding moves the carets, so an open group menu is placed again after it.
  placeFlyouts(dock);
}

function queueFit(): void {
  if (!queued) {
    queued = true;
    requestAnimationFrame(() => fitDock());
  }
}

/** Watch the dock on the page now: its box and each group's. */
function watchDock(): void {
  const dock = document.querySelector<HTMLElement>("[data-dock]");
  if (dock === watched) {
    return;
  }
  watched = dock;
  sizes?.disconnect();
  if (!dock) {
    return;
  }
  if (typeof ResizeObserver === "function") {
    sizes = new ResizeObserver(queueFit);
    sizes.observe(dock);
    // The dock is as wide as its groups, so once folded its own box no longer changes when the canvas
    // widens: a left panel closed and the dock stayed folded until the window was resized (second-path
    // walk, 2026-11-10). The desk's region shares its grid area and tells of the room coming back.
    const room = document.querySelector(".region-desk");
    if (room) sizes.observe(room);
    for (const group of dock.children) sizes.observe(group);
  }
  queueFit();
}

export function installDockFit(): void {
  // A new size folds or unfolds the dock at once.
  barsSize.onChange(() => queueFit());
  // A full paint replaces the dock, and a patch may swap a group: both show up
  // as child-list changes on the dock or above it, never as a Device moving.
  new MutationObserver((records) => {
    if (records.some((record) => record.target === watched || !watched?.isConnected || (record.target instanceof Element && record.target.contains(watched)))) {
      watchDock();
      if (watched && records.some((record) => record.target === watched)) {
        for (const group of watched.children) sizes?.observe(group);
        queueFit();
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", queueFit);
  watchDock();
  queueFit();
}
