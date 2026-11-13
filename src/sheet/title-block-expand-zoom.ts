import { overscrollMargin, stepZoom } from "./camera.ts";
/** The big title block's own zoom ceiling (the Viewport's old one, kept when the Viewport lost its cap). */
export const CARD_MAX_ZOOM = 3.2;

/**
 * The camera of the big title block (title-block-expand.ts): Isaiah,
 * 2026-11-10, "zoom into the title block when it is expanded just like we
 * zoom into a viewport all the same ways". Pure math, no DOM.
 *
 * The big copy is a card in the room between the tab card and the dock. Its
 * camera is a zoom `k`, a share of the size that fits between the rails (1 is
 * that fit, as a view reads 100% at its printed framing), and where the
 * copy's middle sits from the room's middle, in screen px.
 *
 * The gestures, their rates and their glide are the Viewport's own (wheel.ts,
 * zoom-glide.ts, the ladder in camera.ts). Two things differ, each for a
 * reason:
 * - The floor is the fit. Smaller than that shows nothing more: the whole
 *   title block is already on screen.
 * - The ceiling is the Viewport's 3.2 times, or the paper at 400% when the
 *   fit is so small that 3.2 times is still small print (a narrow window).
 */

export type CardCam = { readonly k: number; readonly x: number; readonly y: number };

export const FIT_CAM: CardCam = { k: 1, x: 0, y: 0 };

/** Screen px per layout px the big copy may always reach, however small its fit. */
export const TB_MAX_SCALE = 4;

/** What the camera works in: the title block's own size, its fit, the card's pad and the room. */
export type CardFrame = {
  /** `.tb-inner`'s layout size, px. */
  readonly stripW: number;
  readonly stripH: number;
  /** Screen px per layout px at k = 1 (expandScale). */
  readonly fit: number;
  /** The card's padding round the copy, px. It does not zoom. */
  readonly pad: number;
  readonly roomW: number;
  readonly roomH: number;
};

export function maxCardZoom(fit: number): number {
  return fit > 0 ? Math.max(CARD_MAX_ZOOM, TB_MAX_SCALE / fit) : CARD_MAX_ZOOM;
}

export function clampCardZoom(k: number, fit: number): number {
  if (!Number.isFinite(k)) return 1;
  return Math.min(maxCardZoom(fit), Math.max(1, k));
}

/** The copy's drawn size at `k`: whole px, as the card lays it out. */
export function copySize(frame: CardFrame, k: number): { w: number; h: number } {
  const s = frame.fit * k;
  return { w: Math.floor(frame.stripW * s), h: Math.ceil(frame.stripH * s) };
}

/**
 * The card's size at `k`, as the camera reckons it: the copy's true size plus
 * the pad. Not the whole px the card is laid out at, so a point of the title
 * block is exactly `k` times as far from the card's middle at every zoom.
 */
export function cardSize(frame: CardFrame, k: number): { w: number; h: number } {
  const s = frame.fit * k;
  return { w: frame.stripW * s + 2 * frame.pad, h: frame.stripH * s + 2 * frame.pad };
}

/**
 * How far the card's middle may sit from the room's, on one axis. Two rules,
 * whichever gives more:
 * - a card smaller than the room may go anywhere wholly inside it;
 * - the desk's own rule for the Sheet (camera.ts `overscrollMargin`, §7.3):
 *   an edge may come in from the room's edge by half the room's short side,
 *   so any part of the card can be brought to the middle, and a zoom about
 *   the pointer near an edge keeps that edge under the pointer.
 */
function reach(room: number, card: number, margin: number): number {
  return Math.max(Math.abs(room - card) / 2, card / 2 + margin - room / 2);
}

/** Keep the card where he cannot lose it (`reach`). */
export function clampCardCam(cam: CardCam, frame: CardFrame): CardCam {
  const k = clampCardZoom(cam.k, frame.fit);
  const size = cardSize(frame, k);
  const margin = overscrollMargin(frame.roomW, frame.roomH);
  const limX = reach(frame.roomW, size.w, margin);
  const limY = reach(frame.roomH, size.h, margin);
  const x = Math.min(limX, Math.max(-limX, Number.isFinite(cam.x) ? cam.x : 0));
  const y = Math.min(limY, Math.max(-limY, Number.isFinite(cam.y) ? cam.y : 0));
  return k === cam.k && x === cam.x && y === cam.y ? cam : { k, x, y };
}

/**
 * Zoom to `nextK` keeping what is under `at` (px from the room's middle)
 * under it, as `zoomViewportAbout` does for the plan.
 */
export function zoomCardAbout(cam: CardCam, frame: CardFrame, nextK: number, at: { x: number; y: number }): CardCam {
  const k = clampCardZoom(nextK, frame.fit);
  if (k === cam.k) return clampCardCam(cam, frame);
  const ratio = k / cam.k;
  return clampCardCam({ k, x: at.x - (at.x - cam.x) * ratio, y: at.y - (at.y - cam.y) * ratio }, frame);
}

/** A pan in screen px. At the fit there is nowhere to go: the whole title block shows. */
export function panCard(cam: CardCam, frame: CardFrame, dx: number, dy: number): CardCam {
  if (cam.k <= 1) return clampCardCam(cam, frame);
  return clampCardCam({ k: cam.k, x: cam.x + dx, y: cam.y + dy }, frame);
}

/** One rung of the desk's ladder (Ctrl + and Ctrl -, the stepper buttons). */
export function stepCardZoom(k: number, direction: 1 | -1, fit: number): number {
  return clampCardZoom(stepZoom(k, direction), fit);
}

/**
 * The smallest pan that brings a box (px from the room's middle, as drawn
 * now) inside the room with `margin` round it. A box already in view moves
 * nothing; one wider than the room shows its start.
 */
export function revealInCard(cam: CardCam, frame: CardFrame, box: { left: number; top: number; right: number; bottom: number }, margin = 16): CardCam {
  const axis = (near: number, far: number, room: number): number => {
    const lo = -room / 2 + margin;
    const hi = room / 2 - margin;
    if (far - near > hi - lo) return lo - near;
    if (near < lo) return lo - near;
    if (far > hi) return hi - far;
    return 0;
  };
  const dx = axis(box.left, box.right, frame.roomW);
  const dy = axis(box.top, box.bottom, frame.roomH);
  if (!dx && !dy) return cam;
  return clampCardCam({ k: cam.k, x: cam.x + dx, y: cam.y + dy }, frame);
}

/** True when the camera is the fit: the readout says Fit, and a gesture that ends here needs no return. */
export function isFitCam(cam: CardCam): boolean {
  return Math.abs(cam.k - 1) < 1e-6 && Math.abs(cam.x) < 0.5 && Math.abs(cam.y) < 0.5;
}
