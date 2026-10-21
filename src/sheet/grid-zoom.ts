import type { OpenScheduleKind } from "../document/schedule.ts";

/**
 * Ctrl+wheel (and a trackpad pinch, which the browser sends as Ctrl+wheel)
 * zooms the schedule grid, text and rows together, as in Excel (Microsoft,
 * "Zoom in or out of a document, presentation, or worksheet"). Each wheel
 * notch is 15% (Excel's step: trumpexcel.com, "Zoom-in and Zoom-out in Excel"),
 * from 10% to 400% (Excel's Zoom box range). Without this the browser zoomed
 * the whole of Plot instead. The top-left cell stays put, and each schedule
 * keeps its own zoom in this browser, as each Excel sheet keeps its own.
 */
export const ZOOM_STEP = 0.15;
export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
/** A mouse notch is 100 px of wheel; a pinch sends many small ones that add up. */
const NOTCH = 100;

function keyOf(kind: OpenScheduleKind): string {
  return `plot.schedule.zoom.${kind}`;
}

export function storedZoom(kind: OpenScheduleKind): number {
  try {
    const value = Number(localStorage.getItem(keyOf(kind)));
    return Number.isFinite(value) && value >= ZOOM_MIN && value <= ZOOM_MAX ? value : 1;
  } catch {
    return 1;
  }
}

/** The next zoom after `notches` wheel notches (up is positive), rounded to whole percent. */
export function zoomAfter(zoom: number, notches: number): number {
  const next = Math.round((zoom + notches * ZOOM_STEP) * 100) / 100;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
}

function apply(host: HTMLElement, zoom: number): void {
  if (zoom === 1) host.style.removeProperty("zoom");
  else host.style.setProperty("zoom", String(zoom));
}

export function bindGridZoom(host: HTMLElement, kind: OpenScheduleKind): void {
  let zoom = storedZoom(kind);
  let pending = 0;
  apply(host, zoom);
  host.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      pending -= event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
      const notches = Math.trunc(pending / NOTCH);
      if (!notches) return;
      pending -= notches * NOTCH;
      const next = zoomAfter(zoom, notches);
      if (next === zoom) return;
      const scroller = host.closest<HTMLElement>(".sc-wrap") ?? host.parentElement;
      const left = scroller?.scrollLeft ?? 0;
      const top = scroller?.scrollTop ?? 0;
      const ratio = next / zoom;
      zoom = next;
      apply(host, zoom);
      if (scroller) {
        scroller.scrollLeft = left * ratio;
        scroller.scrollTop = top * ratio;
      }
      try {
        if (zoom === 1) localStorage.removeItem(keyOf(kind));
        else localStorage.setItem(keyOf(kind), String(zoom));
      } catch {
        // Storage blocked: the zoom lasts while the grid is open.
      }
    },
    { passive: false },
  );
}
