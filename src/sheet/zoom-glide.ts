/*
 * The smooth zoom glide and the stretch past the zoom limits, taken from
 * Survey (survey/src/utils/zoomGlide.js and survey/src/utils/elasticEdges.js,
 * owner 2026-10-02 and 2026-10-07: "you can see it grow into it and shrink out
 * of it").
 *
 * Pure math, no DOM. The desk keeps one glide while a mouse-wheel notch, a
 * Ctrl +/- press or a return from past the limit plays out, steps it once a
 * frame and puts the shown zoom on the camera. All of it runs in log scale, so
 * 100% to 200% feels the same as 200% to 400%, and none of it overshoots.
 *
 * - "chase"  (wheel notches): each notch moves the target; what is shown closes
 *   a fixed share of the gap each frame (time constant 50 ms).
 * - "tween"  (Ctrl +/-): ease-out over 220 ms. A second press carries on from
 *   what is shown at the speed it is moving, so presses run together.
 * - "return" (a pinch let go past the limit): sine ease-in-out over 250 ms,
 *   the curve Drawboard's zoom-limit return follows.
 */

export const ZOOM_GLIDE_MS = 220;
export const ZOOM_CHASE_TAU_MS = 50;
export const ZOOM_RETURN_MS = 250;
/** A chase this close to its target (0.15%, about 1 px on a page 700 px wide) lands on it. */
const DONE_LOG = 1.5e-3;
/** The first frame after a press always moves. */
const MIN_STEP_MS = 1000 / 120;
/** A stalled frame does not make the chase leap the whole gap at once. */
const MAX_CHASE_STEP_MS = 64;

export type GlideMode = "chase" | "tween" | "return";

export type ZoomGlide = {
  readonly mode: GlideMode;
  readonly from: number;
  readonly shown: number;
  readonly target: number;
  /** A tween's starting slope, in log units over the whole glide. */
  readonly slope: number;
  /** How fast the shown zoom is changing now, in log units per ms. */
  readonly velocity: number;
  readonly t0: number;
  readonly lastT: number;
  readonly done: boolean;
};

const positive = (value: number, fallback = 1): number => (Number.isFinite(value) && value > 0 ? value : fallback);

// A cubic Hermite curve in log scale: it leaves `from` with `slope` and arrives
// at rest. slope = 3 * gap is exactly ease-out cubic; anything from 0 to 3 * gap
// stays monotonic, so a retarget may start at the speed already shown.
function hermite(gap: number, slope: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return gap * (3 * u2 - 2 * u3) + slope * (u3 - 2 * u2 + u);
}

function hermiteSlope(gap: number, slope: number, u: number): number {
  return gap * (6 * u - 6 * u * u) + slope * (3 * u * u - 4 * u + 1);
}

export function createZoomGlide(input: { from: number; to: number; now: number; mode: GlideMode }): ZoomGlide {
  const from = positive(input.from);
  const target = positive(input.to, from);
  return { mode: input.mode, from, shown: from, target, slope: 3 * Math.log(target / from), velocity: 0, t0: input.now, lastT: input.now, done: false };
}

/** Point a running glide at a new target, carrying on from what is shown so nothing jumps. */
export function retargetZoomGlide(glide: ZoomGlide | null, input: { to: number; now: number; mode: GlideMode }): ZoomGlide {
  if (!glide) return createZoomGlide({ from: input.to, to: input.to, now: input.now, mode: input.mode });
  const from = positive(glide.shown);
  const target = positive(input.to, from);
  const gap = Math.log(target / from);
  let slope = 0;
  if (input.mode === "tween" && gap !== 0) {
    const carried = (glide.done ? 0 : glide.velocity) * ZOOM_GLIDE_MS;
    const low = Math.min(1.5 * gap, 3 * gap);
    const high = Math.max(1.5 * gap, 3 * gap);
    slope = Math.min(high, Math.max(low, carried));
  }
  return {
    ...glide,
    mode: input.mode,
    from,
    target,
    slope,
    t0: input.now,
    lastT: input.mode === "chase" && glide.mode === "chase" && !glide.done ? glide.lastT : input.now,
    done: false,
  };
}

/** Advance the glide to time `now` (ms). */
export function stepZoomGlide(glide: ZoomGlide, now: number): ZoomGlide {
  const target = positive(glide.target);
  if (glide.done) return { ...glide, shown: target, velocity: 0, lastT: now };
  if (glide.mode === "chase") {
    const dt = Math.min(MAX_CHASE_STEP_MS, Math.max(MIN_STEP_MS, now - glide.lastT));
    const k = 1 - Math.exp(-dt / ZOOM_CHASE_TAU_MS);
    const left = Math.log(target / positive(glide.shown)) * (1 - k);
    const done = Math.abs(left) < DONE_LOG;
    return { ...glide, shown: done ? target : target * Math.exp(-left), velocity: done ? 0 : left / ZOOM_CHASE_TAU_MS, lastT: now, done };
  }
  const from = positive(glide.from);
  const gap = Math.log(target / from);
  if (glide.mode === "return") {
    const u = Math.min(1, Math.max(0, (now - glide.t0) / ZOOM_RETURN_MS));
    const done = u >= 1;
    return { ...glide, shown: done ? target : from * Math.exp(gap * (0.5 - 0.5 * Math.cos(Math.PI * u))), velocity: 0, lastT: now, done };
  }
  const u = Math.min(1, Math.max(MIN_STEP_MS, now - glide.t0) / ZOOM_GLIDE_MS);
  const done = u >= 1;
  return {
    ...glide,
    shown: done ? target : from * Math.exp(hermite(gap, glide.slope, u)),
    velocity: done ? 0 : hermiteSlope(gap, glide.slope, u) / ZOOM_GLIDE_MS,
    lastT: now,
    done,
  };
}

/** Survey's rubber curve: slope 0.55 at the limit, levelling off toward x0.43 below it. */
const RUBBER = 0.55;
const UNDER_MIN = Math.log(1 / 0.43);
const OVER_MAX = Math.log(1.8);

const saturate = (excess: number, ceiling: number): number => ceiling * Math.tanh((excess * RUBBER) / ceiling);

/** The zoom shown for a pinch that asks for `requested`: past either limit it gives with resistance. */
export function rubberZoom(requested: number, min: number, max: number): number {
  const lo = positive(min, 1e-6);
  const hi = Math.max(lo, positive(max, lo));
  if (!(requested > 0)) return lo * Math.exp(-UNDER_MIN);
  if (requested < lo) return lo * Math.exp(saturate(Math.log(requested / lo), UNDER_MIN));
  if (requested > hi) return hi * Math.exp(saturate(Math.log(requested / hi), OVER_MAX));
  return requested;
}

/** The request `rubberZoom` turns into `shown`: a pinch that starts in the stretch carries on from it. */
export function unrubberZoom(shown: number, min: number, max: number): number {
  const lo = positive(min, 1e-6);
  const hi = Math.max(lo, positive(max, lo));
  const undo = (y: number, ceiling: number): number => (ceiling / RUBBER) * Math.atanh(Math.max(-0.999, Math.min(0.999, y / ceiling)));
  if (shown < lo) return lo * Math.exp(undo(Math.log(shown / lo), UNDER_MIN));
  if (shown > hi) return hi * Math.exp(undo(Math.log(shown / hi), OVER_MAX));
  return shown;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
