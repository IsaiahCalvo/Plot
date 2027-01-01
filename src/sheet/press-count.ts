/**
 * How many presses in a row this `pointerdown` is: 1, 2 for the second press of
 * a double-click, and so on.
 *
 * Chrome reports `detail` 0 on every `pointerdown` (only the mouse events carry
 * the click count), so `event.detail >= 2` never fired there: a double-click
 * did not finish a Polyline and could not pick a vertex off. This counts the
 * presses itself, the way the OS does: same button, within half a second and a
 * few pixels of the last press.
 */

const WINDOW_MS = 500;
const SLOP_PX = 6;

const counted = new WeakMap<Event, number>();
let last: { at: number; x: number; y: number; button: number; count: number } | null = null;

function record(event: PointerEvent): number {
  const seen = counted.get(event);
  if (seen !== undefined) {
    return seen;
  }
  const at = event.timeStamp || performance.now();
  const near =
    last !== null &&
    last.button === event.button &&
    at - last.at <= WINDOW_MS &&
    Math.hypot(event.clientX - last.x, event.clientY - last.y) <= SLOP_PX;
  const count = Math.max(near ? last!.count + 1 : 1, event.detail || 0);
  last = { at, x: event.clientX, y: event.clientY, button: event.button, count };
  counted.set(event, count);
  return count;
}

export function pressCount(event: MouseEvent): number {
  if (event.type !== "pointerdown") {
    return event.detail;
  }
  return record(event as PointerEvent);
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotPressCount) {
    marks.__plotPressCount = true;
    // Window capture runs before every other listener, so the count is taken once per press.
    window.addEventListener("pointerdown", (event) => void record(event), true);
  }
}

/** A press handed on to another part of the page is still the same press, not the next one. */
export function samePress(event: PointerEvent, again: PointerEvent): PointerEvent {
  counted.set(again, record(event));
  return again;
}
