/**
 * A whole paint makes the desk anew, and the pan under the pointer dies with the old one: the view
 * stopped partway through a drag when a save, or the plan's layers just read, painted (KAL-1001).
 * While a pan is live the paint waits. It runs once the view is at rest.
 */
let live = false;
let owed: (() => void) | null = null;

export function panStarts(): void {
  live = true;
}

/** `gliding`: the view coasts on after the release. panRests() then comes once it stops. */
export function panEnds(gliding: boolean): void {
  live = false;
  if (!gliding) panRests();
}

/** `pressed`: a press stopped the coasting. The paint lets that click finish on the button it began on. */
export function panRests(pressed = false): void {
  if (live || !owed) return;
  const paint = owed;
  owed = null;
  window.setTimeout(paint, pressed ? 300 : 0);
}

/** True when a pan is under way: `paint` runs after it in place of now. */
export function heldForPan(paint: () => void): boolean {
  if (!live) {
    owed = null;
    return false;
  }
  owed = paint;
  return true;
}
