import { camera } from "./contracts.ts";

/**
 * Which fit the page stands at, for the View card's Fit row (Survey's `zoomMode`). The desk notes each fit it
 * makes; a zoom of any other size ends it, and moving the page does not.
 */
export type Fit = "fit-sheet" | "fit-width" | "fit-height";

let last: { readonly fit: Fit; zoom: number | null; readonly until: number } | null = null;
/** A fit glides or lands a frame later: the zoom it comes to rest at is the last one it sets in this time. */
const SETTLE_MS = 350;

export function noteFit(fit: Fit): void {
  last = { fit, zoom: null, until: Date.now() + SETTLE_MS };
}

camera.onChange((reading) => {
  if (last && Date.now() <= last.until) last.zoom = reading.zoom;
});

export function fitNow(): Fit | null {
  const reading = camera.get();
  if (reading.fitted) return "fit-sheet";
  if (!last) return null;
  if (last.zoom === null) return Date.now() <= last.until ? last.fit : null;
  return Math.abs(reading.zoom / last.zoom - 1) < 0.002 ? last.fit : null;
}
