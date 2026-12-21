/*
 * The smooth zoom glide and the stretch past the zoom limits. The math is
 * Survey's own: src/vendor/survey-feel holds byte-for-byte copies of Survey's
 * zoomGlide.js and elasticEdges.js (KAL-966, one code for the suite's zoom;
 * owner 2026-10-02 and 2026-10-07: "you can see it grow into it and shrink out
 * of it"). This file is the one place Plot reads them.
 *
 * Pure math, no DOM. The desk keeps one glide while a mouse-wheel notch, a
 * Ctrl +/- press or a return from past the limit plays out, steps it once a
 * frame and puts the shown zoom on the camera. All of it runs in log scale, so
 * 100% to 200% feels the same as 200% to 400%, and none of it overshoots.
 *
 * - "chase"  (wheel notches): Survey's chase, time constant 50 ms.
 * - "tween"  (Ctrl +/-): Survey's ease-out over 220 ms; a second press carries
 *   on from what is shown at the speed it is moving.
 * - "return" (a pinch let go past the limit): Plot's own mode, Survey's sine
 *   ease-in-out over Survey's 250 ms, the curve Drawboard's zoom-limit return
 *   follows.
 */

import {
  ZOOM_CHASE_TAU_MS as SURVEY_CHASE_TAU_MS,
  ZOOM_GLIDE_MS as SURVEY_GLIDE_MS,
  createZoomGlide as surveyCreate,
  retargetZoomGlide as surveyRetarget,
  stepZoomGlide as surveyStep,
  type SurveyZoomGlide,
} from "../vendor/survey-feel/zoomGlide.js";
import {
  ELASTIC_ZOOM_EASE_MS,
  easeInOutSine,
  inverseRubberScale,
  prefersReducedMotion as surveyPrefersReducedMotion,
  rubberScale,
} from "../vendor/survey-feel/elasticEdges.js";

export const ZOOM_GLIDE_MS = SURVEY_GLIDE_MS;
export const ZOOM_CHASE_TAU_MS = SURVEY_CHASE_TAU_MS;
export const ZOOM_RETURN_MS = ELASTIC_ZOOM_EASE_MS;

export type GlideMode = "chase" | "tween" | "return";

export type ZoomGlide = Omit<SurveyZoomGlide, "mode"> & { readonly mode: GlideMode };

const positive = (value: number, fallback = 1): number => (Number.isFinite(value) && value > 0 ? value : fallback);

function createReturn(from: number, to: number, now: number): ZoomGlide {
  return { ...surveyCreate({ from, to, now, mode: "tween", durationMs: ZOOM_RETURN_MS }), mode: "return", slope: 0 };
}

export function createZoomGlide(input: { from: number; to: number; now: number; mode: GlideMode }): ZoomGlide {
  if (input.mode === "return") return createReturn(input.from, input.to, input.now);
  return surveyCreate({ from: input.from, to: input.to, now: input.now, mode: input.mode });
}

/** Point a running glide at a new target, carrying on from what is shown so nothing jumps. */
export function retargetZoomGlide(glide: ZoomGlide | null, input: { to: number; now: number; mode: GlideMode }): ZoomGlide {
  if (input.mode === "return") return createReturn(glide ? glide.shown : input.to, input.to, input.now);
  if (!glide) return createZoomGlide({ from: input.to, to: input.to, now: input.now, mode: input.mode });
  return surveyRetarget(glide as SurveyZoomGlide, { to: input.to, now: input.now, mode: input.mode });
}

/** Advance the glide to time `now` (ms). */
export function stepZoomGlide(glide: ZoomGlide, now: number): ZoomGlide {
  if (glide.mode !== "return") return surveyStep(glide as SurveyZoomGlide, now);
  const target = positive(glide.target);
  if (glide.done) return { ...glide, shown: target, velocity: 0, lastT: now };
  const from = positive(glide.from);
  const u = Math.min(1, Math.max(0, (now - glide.t0) / ZOOM_RETURN_MS));
  const done = u >= 1;
  return { ...glide, shown: done ? target : from * Math.exp(Math.log(target / from) * easeInOutSine(u)), velocity: 0, lastT: now, done };
}

/** The zoom shown for a pinch that asks for `requested`: past either limit it gives with resistance (Survey's curve). */
export function rubberZoom(requested: number, min: number, max: number): number {
  return rubberScale(requested, min, max);
}

/** The request `rubberZoom` turns into `shown`: a pinch that starts in the stretch carries on from it. */
export function unrubberZoom(shown: number, min: number, max: number): number {
  return inverseRubberScale(shown, min, max);
}

export function prefersReducedMotion(): boolean {
  return surveyPrefersReducedMotion();
}
