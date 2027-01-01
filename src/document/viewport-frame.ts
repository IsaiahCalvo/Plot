/**
 * The Viewport's border and the clip everything inside it obeys.
 *
 * The border is a stroke centered on the Viewport box, rounded at 9 pt on 11x17 as
 * Schneider's frame is. Nothing inside the Viewport may paint
 * on that stroke: the Underlay, Shapes, Devices and Markers are all cut at the
 * stroke's inner edge, and the border is painted after them, on top. The desk
 * (desk.css `.viewport-hit`, `.viewport-edge`) and the issued PDF (print.ts)
 * both read these numbers.
 */

export type ViewBox = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** The corner radius of the Viewport, paper inches: Schneider's 9 pt on 11x17 (`paper-tokens.ts`, 33 pt a sheet inch). */
export const VIEWPORT_RADIUS_IN = 9 / 33;

/** The printed border weight, paper inches: Schneider's 0.72 pt plan frame on 11x17. */
export const VIEWPORT_EDGE_IN = 0.72 / 33;

/** The clear round box inside the border: the only place Viewport content paints. */
export function viewportContentClip(view: ViewBox, edgeIn = VIEWPORT_EDGE_IN): ViewBox & { readonly r: number } {
  const inset = Math.max(0, edgeIn) / 2;
  const w = Math.max(0, view.w - inset * 2);
  const h = Math.max(0, view.h - inset * 2);
  const r = Math.max(0, Math.min(VIEWPORT_RADIUS_IN - inset, w / 2, h / 2));
  return { x: view.x + inset, y: view.y + inset, w, h, r };
}

/**
 * True when a point in paper inches is inside the content clip: past the
 * border's inner edge, the rounded corners included.
 */
export function insideViewportClip(clip: ViewBox & { readonly r: number }, xIn: number, yIn: number): boolean {
  if (xIn < clip.x || yIn < clip.y || xIn > clip.x + clip.w || yIn > clip.y + clip.h) {
    return false;
  }
  const cx = Math.min(Math.max(xIn, clip.x + clip.r), clip.x + clip.w - clip.r);
  const cy = Math.min(Math.max(yIn, clip.y + clip.r), clip.y + clip.h - clip.r);
  return Math.hypot(xIn - cx, yIn - cy) <= clip.r + 1e-9;
}
