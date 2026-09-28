/**
 * A double-click or double-tap, recognised from two `pointerup` events.
 *
 * Ported from Survey's `src/utils/doubleTapEditEntry.js`. The desk calls
 * `preventDefault()` on `pointerdown`, and by the Pointer Events spec that
 * suppresses the compatibility `mousedown`, `click` and `dblclick` events, so a
 * native `dblclick` never arrives and `event.detail` on a pointer event is 0.
 * Pairing two pointerups on the same spot covers mouse, pen and touch the same
 * way, and it only looks at presses that already failed the drag threshold.
 */

/** Close to the OS double-click interval for both a trackpad and a finger. */
export const DOUBLE_TAP_MAX_DELAY_MS = 350;
/** Mouse and pen: tight. */
export const DOUBLE_TAP_MOUSE_SLOP_PX = 6;
/** Touch: looser, fingers wander between taps. */
export const DOUBLE_TAP_TOUCH_SLOP_PX = 12;

export type Tap = {
  /** What the tap landed on, or null for empty paper (which breaks a pair). */
  readonly key: string | null;
  readonly x: number;
  readonly y: number;
  readonly t: number;
  readonly pointerType?: string;
};

export type DoubleTapTracker = {
  register(tap: Tap): { isDoubleTap: boolean; key: string | null };
  reset(): void;
};

/**
 * A pair matches on time and place, and the target is what the FIRST tap hit:
 * it lands before anything repaints, so it is the honest one (Survey's note).
 */
export function createDoubleTapTracker(options: { maxDelayMs?: number; mouseSlopPx?: number; touchSlopPx?: number } = {}): DoubleTapTracker {
  const maxDelayMs = options.maxDelayMs ?? DOUBLE_TAP_MAX_DELAY_MS;
  const mouseSlopPx = options.mouseSlopPx ?? DOUBLE_TAP_MOUSE_SLOP_PX;
  const touchSlopPx = options.touchSlopPx ?? DOUBLE_TAP_TOUCH_SLOP_PX;
  let previous: Tap | null = null;
  return {
    reset() {
      previous = null;
    },
    register(tap) {
      const slop = tap.pointerType === "touch" ? touchSlopPx : mouseSlopPx;
      if (previous && previous.key && tap.key) {
        const elapsed = tap.t - previous.t;
        if (elapsed >= 0 && elapsed <= maxDelayMs && Math.hypot(tap.x - previous.x, tap.y - previous.y) <= slop) {
          const key = previous.key;
          // A third tap starts a fresh pair instead of chaining a second edit.
          previous = null;
          return { isDoubleTap: true, key };
        }
      }
      previous = tap;
      return { isDoubleTap: false, key: null };
    },
  };
}
