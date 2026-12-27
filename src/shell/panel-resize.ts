import { easeEdge, type EdgeEase } from "./edge-ease.ts";

/**
 * The left panel's width, dragged at its right edge (Rayon parity 4). Rayon's
 * left panel has a 6 px handle with an e-resize cursor and no line, and its
 * width stays between 264 and 528 px. It starts at Survey's 320 (KAL-1001).
 * The width is one CSS token, `--w-left-rail`, so the canvas, the Sheet tabs
 * and the Schedule card all follow. Double-click the edge for 320 again. Arrow keys move it 16 px;
 * Home and End go to the narrowest and widest.
 *
 * The width is a per-viewer convenience kept in this browser; a blocked or
 * empty store just gives 320.
 */

/** Said on the window while the edge moves: the desk holds its fits (desk.ts `holdDeskFits`). An event, since the shell does not load the desk. */
export const HOLD_FITS_EVENT = "plot:hold-desk-fits";

export const LEFT_PANEL_MIN = 264;
export const LEFT_PANEL_MAX = 528;
/** Where it starts, as Survey's left panel; `--w-left-rail` in tokens.css is the same number. */
export const LEFT_PANEL_START = 320;
const KEY = "plot.leftPanelWidth";
const STEP = 16;

export function clampLeftPanelWidth(width: number): number {
  if (!Number.isFinite(width)) return LEFT_PANEL_MIN;
  return Math.round(Math.min(LEFT_PANEL_MAX, Math.max(LEFT_PANEL_MIN, width)));
}

/** Room the rail, the right panel and a strip of canvas need beside the left panel. */
const BESIDE_PX = 44 + 264 + 200;

/**
 * The width the panel takes in a window `viewport` px wide: the wanted width,
 * but never so wide that it covers the right panel (bughunt 6: 528 px in an
 * 800 px window ran under the properties panel).
 */
export function fitLeftPanelWidth(width: number, viewport: number): number {
  const room = Number.isFinite(viewport) ? viewport - BESIDE_PX : LEFT_PANEL_MAX;
  return Math.max(LEFT_PANEL_MIN, Math.min(clampLeftPanelWidth(width), Math.floor(room)));
}

/** The Libraries tab's own width: its filters and two cards side by side (Rayon's Blocks panel). */
const LIBRARY_WIDTH = 523;

/** The width he asked for; the window may show less. */
let wanted = LEFT_PANEL_START;
/** The Template panel's tab is Libraries, whether or not that panel shows. It outlives the paints, which redraw the panel. */
let libraryTab = false;
export function setLibraryTab(on: boolean): void {
  libraryTab = on;
}
/** The Libraries tab shows: the panel has this width of its own, and `wanted` waits for the other panels. */
let library: number | null = null;

function readSaved(): number | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? clampLeftPanelWidth(Number(raw)) : null;
  } catch {
    return null;
  }
}

function save(width: number): void {
  if (library !== null) return;
  try {
    if (width === LEFT_PANEL_START) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, String(width));
  } catch {
    // A private window or blocked storage: the width lasts until reload.
  }
}

function apply(asked: number): void {
  const clamped = clampLeftPanelWidth(asked);
  if (library === null) wanted = clamped;
  else library = clamped;
  show(clamped);
}

function show(asked: number): void {
  const width = fitLeftPanelWidth(asked, window.innerWidth);
  const root = document.documentElement;
  if (width === LEFT_PANEL_START) root.style.removeProperty("--w-left-rail");
  else root.style.setProperty("--w-left-rail", `${width}px`);
  document.querySelectorAll<HTMLElement>("[data-left-resize]").forEach((handle) => handle.setAttribute("aria-valuenow", String(width)));
}

function current(): number {
  const host = document.querySelector<HTMLElement>("[data-left-panel-host]");
  return clampLeftPanelWidth(host?.getBoundingClientRect().width || LEFT_PANEL_START);
}

/** The handle, inside the left panel. */
export function leftPanelResizeHtml(): string {
  return `<span class="panel-resize" data-left-resize role="separator" tabindex="0" aria-orientation="vertical" aria-label="Panel width" aria-valuemin="${LEFT_PANEL_MIN}" aria-valuemax="${LEFT_PANEL_MAX}" aria-valuenow="${readSavedSafe()}" title="Drag to change the panel's width. Double-click for the normal width."></span>`;
}

function readSavedSafe(): number {
  return typeof window === "undefined" ? LEFT_PANEL_START : readSaved() ?? LEFT_PANEL_START;
}

/** A reset or a key's step under way: the next key steps on from where it is headed. */
let gliding: { ease: EdgeEase; to: number } | null = null;

/** Double-click, Home, End and the arrows glide the edge to its new width (KAL-864); it jumped in one frame. */
function glideTo(width: number): void {
  const from = current();
  gliding?.ease.cancel();
  const run: { ease: EdgeEase; to: number } = { ease: { cancel: () => undefined }, to: width };
  gliding = run;
  run.ease = easeEdge(from, width, (value) => apply(Math.round(value)), () => {
    if (gliding === run) gliding = null;
  });
  save(width);
}

/**
 * The Libraries tab came up or went away: the panel's edge glides to that tab's width and back, and the canvas,
 * the Sheet tabs and History at its foot go with it. It jumped 203 px in one frame and left History in the middle.
 * `still` sets it at once, for a panel that is opening: its own slide is the motion.
 */
export function syncLibraryRoom(templateShown: boolean, still = false): void {
  const on = templateShown && libraryTab;
  if (on === (library !== null)) return;
  const from = current();
  gliding?.ease.cancel();
  gliding = null;
  library = on ? Math.max(LIBRARY_WIDTH, wanted) : null;
  const to = library ?? wanted;
  if (still) return show(to);
  const run: { ease: EdgeEase; to: number } = { ease: { cancel: () => undefined }, to };
  gliding = run;
  run.ease = easeEdge(from, fitLeftPanelWidth(to, window.innerWidth), (value) => show(Math.round(value)), () => {
    if (gliding === run) gliding = null;
  });
}

export function bindLeftPanelResize(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotLeftResize) return;
  marks.__plotLeftResize = true;
  const saved = readSaved();
  apply(saved ?? LEFT_PANEL_START);
  window.addEventListener("resize", () => show(library ?? wanted));

  document.addEventListener("pointerdown", (event) => {
    const handle = (event.target as Element | null)?.closest?.<HTMLElement>("[data-left-resize]");
    if (!handle || event.button !== 0) return;
    const host = handle.closest<HTMLElement>("[data-left-panel-host]");
    if (!host) return;
    event.preventDefault();
    gliding?.ease.cancel();
    const left = host.getBoundingClientRect().left;
    handle.setPointerCapture(event.pointerId);
    document.documentElement.classList.add("is-resizing-panel");
    // As the split divider does: a fitted Sheet is moved and scaled as a picture while the edge
    // moves, and fitted for real at the release. A real fit each frame was 150 ms a frame on a
    // plan of 79 Devices (2026-11-10).
    window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: true }));
    let width = current();
    const move = (e: PointerEvent): void => {
      width = fitLeftPanelWidth(e.clientX - left, window.innerWidth);
      apply(width);
    };
    const done = (): void => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", done);
      handle.removeEventListener("pointercancel", done);
      document.documentElement.classList.remove("is-resizing-panel");
      window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: false }));
      save(width);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", done);
    handle.addEventListener("pointercancel", done);
  });

  document.addEventListener("dblclick", (event) => {
    if (!(event.target as Element | null)?.closest?.("[data-left-resize]")) return;
    glideTo(fitLeftPanelWidth(library === null ? LEFT_PANEL_START : LIBRARY_WIDTH, window.innerWidth));
  });

  // Capture on window, so the arrows reach the handle before the desk's nudge keys.
  window.addEventListener("keydown", (event) => {
    if (!(event.target as Element | null)?.closest?.("[data-left-resize]")) return;
    const by = event.key === "ArrowRight" ? STEP : event.key === "ArrowLeft" ? -STEP : 0;
    if (!by && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    event.stopPropagation();
    const end = fitLeftPanelWidth(LEFT_PANEL_MAX, window.innerWidth);
    const base = gliding ? gliding.to : current();
    const width = event.key === "Home" ? LEFT_PANEL_MIN : event.key === "End" ? end : Math.min(end, clampLeftPanelWidth(base + by));
    glideTo(width);
  }, true);
}
