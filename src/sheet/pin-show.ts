/**
 * When Visio's pin shows. Visio keeps the pin out of sight: "To move the pin,
 * rest the pointer over the rotation handle, and then move the pointer over
 * the pin" (Microsoft, Select, move, resize, and rotate shapes:
 * https://support.microsoft.com/en-us/visio/select-move-resize-and-rotate-shapes).
 * So the pin shows once the pointer rests on the rotate handle, stays while
 * the pointer is on the pick (on its way to the pin), while the pin is dragged
 * and while the pick turns, and goes once the pointer leaves the pick or
 * presses somewhere else. A hidden pin takes no presses, so the body under it
 * moves the Shape as usual.
 *
 * The flag sits on <body>, not on the desk, so a repaint of the handles in the
 * middle of it (a turn, a pin drop) never hides the pin for a frame. A finger
 * has no hover, so on a touch screen the pin always shows (handles.css).
 */

const ATTR = "data-pin-shown";
/** A pin drag or a turn is live: the pin stays whatever the pointer does. */
let held = false;

export function isPinShown(): boolean {
  return typeof document !== "undefined" && document.body.hasAttribute(ATTR);
}

export function showPin(on: boolean): void {
  if (typeof document === "undefined") return;
  if (on) document.body.setAttribute(ATTR, "");
  else if (!held) document.body.removeAttribute(ATTR);
}

/** Keep the pin up for a pin drag or a turn; letting go leaves it shown until the pointer leaves. */
export function holdPin(on: boolean): void {
  held = on;
  if (on) showPin(true);
}

/** How far past the handles the pointer may stray before the pin goes, in screen px. */
const SLACK_PX = 24;

const ON_PICK = ".kit-dot, .kit-pill, .handle-rotate, .handle-pin, .kit-frame";

function onPick(viewport: HTMLElement, x: number, y: number): boolean {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const node of viewport.querySelectorAll(ON_PICK)) {
    const r = node.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.right);
    bottom = Math.max(bottom, r.bottom);
  }
  if (left === Infinity) return false;
  return x >= left - SLACK_PX && x <= right + SLACK_PX && y >= top - SLACK_PX && y <= bottom + SLACK_PX;
}

const ROTATE = '[data-handle="mtr"]';
const PIN = '[data-handle="pin"]';

export function bindPinShow(viewport: HTMLElement): () => void {
  const onMove = (event: PointerEvent): void => {
    if (held || event.pointerType === "touch") return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(ROTATE)) {
      showPin(true);
      return;
    }
    if (!isPinShown() || target?.closest(PIN)) return;
    if (!onPick(viewport, event.clientX, event.clientY)) showPin(false);
  };
  const onLeave = (): void => showPin(false);
  const onDown = (event: PointerEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(ROTATE)) showPin(true);
    else if (!target?.closest(PIN)) showPin(false);
  };
  viewport.addEventListener("pointermove", onMove);
  viewport.addEventListener("pointerleave", onLeave);
  viewport.addEventListener("pointerdown", onDown, true);
  return () => {
    viewport.removeEventListener("pointermove", onMove);
    viewport.removeEventListener("pointerleave", onLeave);
    viewport.removeEventListener("pointerdown", onDown, true);
  };
}
