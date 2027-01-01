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
import { barsNow, barsSize, SHORT_DESK_PX } from "./bottom-bars.ts";
import { workAreaOf } from "./work-area.ts";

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
  // A short canvas (a schedule's table docked under it at 800 px) folds the dock to its one row too: two rows
  // of tools stood on a fifth of the Sheet that was left (second-path walk, 2026-11-10).
  const room = document.querySelector<HTMLElement>(".region-desk");
  // The room, not the page: in the whole set the desk is as small as one page.
  const tall = room && room.clientHeight > 0 ? workAreaOf(room).height : 0;
  const short = tall > 0 && tall < SHORT_DESK_PX;
  // Small toolbars fold to one row of lead tools on a desk; Large shows each group's four
  // (bottom-bars.ts), unless the canvas is too short or too narrow for them.
  const desktop = dock.closest("[data-app-frame]:not(.is-phone)") !== null;
  const small = barsNow() !== "large";
  const folded = (desktop && small) || short;
  // A dock that folds for sure is not unfolded to be measured: that styled and laid out every tool twice more.
  if (!folded) dock.classList.remove("is-fold");
  dock.classList.remove("is-snug", "is-wrap", "is-tall");
  loosenStrip(dock);
  if (folded || dock.scrollWidth > dock.clientWidth + 1) {
    dock.classList.add("is-fold");
    // A few pixels short (both side panels open at 1440 wide): the gaps between the groups close up first.
    // The last button alone went onto a second row (KAL-972).
    if (dock.scrollWidth > dock.clientWidth + 1) dock.classList.add("is-snug");
    // Both side panels open on a laptop: the strip beside it gives up the scale's words, and the tools keep one row.
    if (dock.scrollWidth > dock.clientWidth + 1) tightenStrip(dock);
    // Narrower still (a split pane): the folded groups go onto a second row, never cut off.
    if (dock.scrollWidth > dock.clientWidth + 1) {
      dock.classList.add("is-wrap");
      // The words come back where giving them up saves no row.
      const height = dock.offsetHeight;
      if (loosenStrip(dock) && dock.offsetHeight > height) tightenStrip(dock);
    }
  }
  // Three rows or more: what stands over the dock at the left moves up (draw.css).
  dock.classList.toggle("is-tall", dock.classList.contains("is-wrap") && dock.offsetHeight > TWO_ROWS_PX);
  // An open Schedule ends over the tools, one row or two (panels.css). On the root: the class restyles that band alone.
  document.documentElement.classList.toggle("tools-one-row", dock.offsetHeight > 0 && dock.offsetHeight < TWO_ROWS_PX - 10);
  // What stands clear of the tools keeps less room under it while they are folded (chrome.css "tools-folded").
  document.documentElement.classList.toggle("tools-folded", dock.offsetHeight > 0 && dock.classList.contains("is-fold"));
  standPanelOnBars();
  // Folding moves the carets, so an open group menu is placed again after it.
  placeFlyouts(dock);
}

/** Two rows of the folded dock (chrome.css). */
const TWO_ROWS_PX = 64;

/**
 * In a narrow window the left panel floats and stops above the bars (chrome.css `--bars-tall`). It stopped above one
 * row of tools, so a dock on two or three rows, or a tool with its settings row, stood on the panel's last rows.
 * Written on the panel, and it is not passed down (the `@property` in chrome.css), so nothing in it is styled again.
 */
export function standPanelOnBars(): void {
  const dock = document.querySelector<HTMLElement>("[data-app-frame]:not(.is-phone) [data-dock]");
  const slot = dock?.closest<HTMLElement>("[data-dock-slot]");
  const panel = dock?.closest("[data-app-frame]")?.querySelector<HTMLElement>("[data-left-panel-host]");
  if (!dock || !slot || !panel) return;
  // In a split view the tools stand over the strip, not beside it: as far up as that lifts them, the panel stops short.
  const lift = document.documentElement.classList.contains("has-split") ? slotLift(slot) : 0;
  // With a Schedule open a tool's own bars stand over the table, not on the tools (panels.css): they need to know how
  // tall the tools are.
  const tools = `${dock.offsetHeight}px`;
  const bar = slot.closest<HTMLElement>(".region-tool-bar");
  if (bar && bar.style.getPropertyValue("--tools-tall") !== tools) bar.style.setProperty("--tools-tall", tools);
  const tall = `${slot.offsetHeight + lift}px`;
  if (panel.style.getPropertyValue("--bars-tall") !== tall) panel.style.setProperty("--bars-tall", tall);
}

/** How far over its own gap the tools' foot stands from the foot of the window's frame. */
function slotLift(slot: HTMLElement): number {
  const frame = slot.closest<HTMLElement>("[data-app-frame]")?.getBoundingClientRect();
  const foot = slot.getBoundingClientRect().bottom;
  const gap = Number.parseFloat(getComputedStyle(slot).getPropertyValue("--dock-gap")) || 0;
  return frame && foot > 0 ? Math.max(0, Math.round(frame.bottom - foot - gap)) : 0;
}

/** The strip beside the dock, where its words may give way: not in a split, whose panes it does not follow. */
function stripBeside(dock: HTMLElement): { bar: HTMLElement; strip: HTMLElement } | null {
  const frame = dock.closest<HTMLElement>("[data-app-frame]:not(.is-phone)");
  const strip = frame?.querySelector<HTMLElement>("[data-bottom-strip]");
  const bar = dock.closest<HTMLElement>(".region-tool-bar");
  if (!bar || !strip || barsNow() !== "small" || document.documentElement.classList.contains("has-split")) return null;
  return { bar, strip };
}

/**
 * The dock's room is what the strip leaves (chrome.css `--strip-w`). Written on the bar, not on the
 * frame, which restyles every Device under it; bind-chrome.ts `watchStripWidth` writes the one in use after.
 */
function giveStripRoom({ bar, strip }: { bar: HTMLElement; strip: HTMLElement }): void {
  bar.style.setProperty("--strip-w", `${Math.ceil(strip.getBoundingClientRect().width)}px`);
}

function loosenStrip(dock: HTMLElement): boolean {
  const strip = dock.closest("[data-app-frame]")?.querySelector<HTMLElement>("[data-bottom-strip].is-tight");
  if (!strip) return false;
  strip.classList.remove("is-tight");
  const beside = stripBeside(dock);
  if (beside) giveStripRoom(beside);
  return true;
}

/** The scale's words go; the zoom beside them stays, and its button and tip still give the scale. */
function tightenStrip(dock: HTMLElement): void {
  const beside = stripBeside(dock);
  if (!beside) return;
  beside.strip.classList.add("is-tight");
  giveStripRoom(beside);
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
    sizes = new ResizeObserver(() => {
      standPanelOnBars();
      // A tool's bar and cards came, went or grew: what keeps clear of them is placed again (selection-bar.ts).
      document.dispatchEvent(new Event("plot-bars-moved"));
      queueFit();
    });
    sizes.observe(dock);
    // The dock is as wide as its groups, so once folded its own box no longer changes when the canvas
    // widens: a left panel closed and the dock stayed folded until the window was resized (second-path
    // walk, 2026-11-10). The desk's region shares its grid area and tells of the room coming back.
    const room = document.querySelector(".region-desk");
    if (room) sizes.observe(room);
    // A tool's settings come and go over the dock.
    const slot = dock.closest("[data-dock-slot]");
    if (slot) sizes.observe(slot);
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
