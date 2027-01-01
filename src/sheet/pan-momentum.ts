/**
 * The glide after a pan drag. The math is Survey's own:
 * src/vendor/survey-feel/panMomentum.js is a byte-for-byte copy of Survey's
 * `src/utils/panMomentum.js` (KAL-966, one code for the suite's pan; its
 * numbers were measured frame by frame against Drawboard PDF). This file is
 * the one place Plot reads it. Let go of a Pan or Space drag while the hand is
 * still moving and the sheet coasts to rest; a slow or careful drag, or one
 * that stops before the button comes up, does not glide.
 *
 * - The glide slows at iOS's rate: 0.998 of its speed kept per ms.
 * - Only the last 50 ms of the drag set the speed; a pause before letting go
 *   fades it out by 140 ms.
 * - A fast flick is carried a little further than the hand moved.
 *
 * Nothing here reads the page: the caller hands in where the view is and how
 * to move it, so the same glide drives the desk's scroll and the plan camera.
 */

import {
  createPanMomentumRunner,
  createPanVelocityTracker as surveyTracker,
  flickLaunchSpeed as surveyFlick,
  glideDistance as surveyGlideDistance,
  panEventTime as surveyEventTime,
  releaseIdleScale as surveyIdleScale,
} from "../vendor/survey-feel/panMomentum.js";

/** When an input event happened on the performance.now() clock, or now for a bad stamp. */
export function panEventTime(event: { timeStamp?: number } | undefined, now = performance.now()): number {
  return surveyEventTime(event, now);
}

/** How far a glide at `speed` px/ms goes in `dtMs`: the exact integral, so frame rate never matters. */
export function glideDistance(speed: number, dtMs: number): number {
  return surveyGlideDistance(speed, dtMs);
}

/** The share of the speed a pause of `idleMs` before letting go leaves. */
export function releaseIdleScale(idleMs: number): number {
  return surveyIdleScale(idleMs);
}

/** The launch speed of a release at `speed`: the same up to the knee, carried further above it. */
export function flickLaunchSpeed(speed: number): number {
  return surveyFlick(speed);
}

/** Samples a drag and turns its release into a launch speed in px/ms, in the pointer's direction. */
export function createPanVelocityTracker(): {
  start: (x: number, y: number, at: number) => void;
  move: (x: number, y: number, at: number) => void;
  release: (at: number) => { vx: number; vy: number };
} {
  const tracker = surveyTracker();
  return {
    start: (x, y, at) => tracker.start(x, y, at),
    move: (x, y, at) => {
      tracker.move(x, y, at);
    },
    release: (at) => tracker.release(at),
  };
}

/**
 * Runs one glide. `getScroll` says where the view is and `scrollBy` moves it,
 * both in screen px as a scroll offset. An axis that stops moving (an edge)
 * stops gliding, and a move by anyone else (a wheel, a zoom, a Sheet switch)
 * ends the glide on the next frame so it never drags the view off it.
 */
export function createPanGlide(view: {
  getScroll: () => { left: number; top: number };
  scrollBy: (dx: number, dy: number) => void;
  onSettle?: (reason: string) => void;
  /** False once the view is gone (a Sheet switch rebuilt the desk): the glide stops. */
  alive?: () => boolean;
}): { start: (vx: number, vy: number) => boolean; cancel: () => boolean; running: () => boolean } {
  const runner = createPanMomentumRunner({
    getScroll: view.getScroll,
    scrollBy: view.scrollBy,
    onSettle: (reason) => view.onSettle?.(reason),
    // Plot's own step: before each frame, a view that is gone ends the glide.
    requestFrame: (fn) =>
      requestAnimationFrame((frameTime) => {
        if (view.alive && !view.alive()) {
          runner.cancel("gone");
          return;
        }
        fn(frameTime);
      }),
  });
  return {
    start: (vx, vy) => runner.start(vx, vy),
    cancel: () => runner.cancel(),
    running: () => runner.isRunning(),
  };
}
