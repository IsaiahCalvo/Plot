import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";

/**
 * A panel edge that jumps to a new place, not dragged there (a double-click
 * on the edge, Home or End, an arrow, Enter), glides there on --motion-panel
 * instead (KAL-864). It is written on each frame as a drag writes it, so the
 * desk follows it as it follows a drag: with its fits held (desk.ts
 * `holdDeskFits`), the paper moved as a picture and fitted once at the end.
 */

/** Said on the window while an edge moves (panel-resize.ts `HOLD_FITS_EVENT`). Spelled here so this file loads nothing else. */
const HOLD_FITS_EVENT = "plot:hold-desk-fits";

/** `cubic-bezier(x1, y1, x2, y2)` as a function of time in 0..1, as CSS draws it. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (a: number, b: number, s: number): number => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  const slope = (a: number, b: number, s: number): number => 3 * a * (1 - s) ** 2 + 6 * (b - a) * s * (1 - s) + 3 * (1 - b) * s * s;
  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // Newton's method for the curve's s at this x, then bisection if it stalls.
    let s = t;
    for (let i = 0; i < 8; i++) {
      const d = slope(x1, x2, s);
      if (Math.abs(d) < 1e-6) break;
      const next = s - (at(x1, x2, s) - t) / d;
      if (Math.abs(next - s) < 1e-7) return at(y1, y2, next);
      s = Math.min(1, Math.max(0, next));
    }
    let lo = 0;
    let hi = 1;
    s = t;
    for (let i = 0; i < 30 && Math.abs(at(x1, x2, s) - t) > 1e-6; i++) {
      if (at(x1, x2, s) < t) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return at(y1, y2, s);
  };
}

/** The suite's ease out (SUITE-RULES Motion). */
export const easeOut = cubicBezier(0.33, 1, 0.68, 1);

export type EdgeEase = { cancel(): void };

/**
 * Glide a number from `from` to `to` on --motion-panel, calling `step` once a
 * frame and `done` at the end (also when cancelled, with the value it reached).
 * With reduced motion, or no distance to go, it steps once to `to`.
 */
export function easeEdge(from: number, to: number, step: (value: number) => void, done?: (value: number) => void): EdgeEase {
  const ms = reducedMotion() ? 0 : motionMs("--motion-panel");
  if (ms <= 0 || Math.abs(to - from) < 1 || typeof requestAnimationFrame !== "function") {
    step(to);
    done?.(to);
    return { cancel: () => undefined };
  }
  window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: true }));
  const start = performance.now();
  let value = from;
  let frame = 0;
  let over = false;
  const end = (): void => {
    if (over) return;
    over = true;
    cancelAnimationFrame(frame);
    window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: false }));
    done?.(value);
  };
  const tick = (now: number): void => {
    const t = Math.min(1, (now - start) / ms);
    value = t >= 1 ? to : from + (to - from) * easeOut(t);
    step(value);
    if (t >= 1) end();
    else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return { cancel: end };
}
