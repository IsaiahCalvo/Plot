/**
 * A drag ends where the finger or pen lifts (KAL-1016; Walkthru had it too).
 * On a busy computer a quick stroke can lift well past the last move the
 * browser told of, and only the lift knows the last spot. What follows the
 * moves (the Pen, the Eraser, an area on a wall page) then stopped short. So
 * the lift is told as a move first, and every drag hears it the usual way.
 * A press that never moved stays a tap: a finger slips a little on every tap.
 *
 * And some lifts are never told at all: a screenshot shortcut or another program
 * takes the mouse mid-drag. The next the page hears is a mouse with no button
 * down, somewhere else, and what was held stayed held. That move ends the drag
 * at the last held spot first. (Survey's lostRelease.js is the same idea.)
 */
type Held = { x: number; y: number; moved: boolean; button: number; last: PointerEvent };
const held = new Map<number, Held>();

/** True when the lift is past the last move told, in a drag that did move. */
export function missedMove(from: { x: number; y: number; moved: boolean } | undefined, lift: { clientX: number; clientY: number }): boolean {
  return !!from?.moved && (from.x !== lift.clientX || from.y !== lift.clientY);
}

/**
 * True when this move says the button came up and the page was never told. Chrome also sends a move
 * with no button under a mouse that stands still, when the page is painted: that one is no lift.
 */
export function lostLift(from: { x: number; y: number } | undefined, move: { clientX: number; clientY: number; buttons: number; pointerType: string }): boolean {
  return !!from && move.pointerType !== "touch" && move.buttons === 0 && (from.x !== move.clientX || from.y !== move.clientY);
}

/** Lets go of what is held, where it was last held. */
function letGo(at: Held): void {
  const { last } = at;
  const target = last.target instanceof Node && last.target.isConnected ? last.target : document.body;
  const how = {
    bubbles: true, cancelable: true, composed: true, view: window, button: at.button, buttons: 0,
    clientX: at.x, clientY: at.y, screenX: last.screenX, screenY: last.screenY,
    ctrlKey: last.ctrlKey, shiftKey: last.shiftKey, altKey: last.altKey, metaKey: last.metaKey,
  };
  target.dispatchEvent(new PointerEvent("pointerup", { ...how, pointerId: last.pointerId, pointerType: last.pointerType, isPrimary: last.isPrimary }));
  target.dispatchEvent(new MouseEvent("mouseup", how));
}

function follow(event: PointerEvent): void {
  if (event.type === "pointerdown") {
    held.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: false, button: event.button, last: event });
    return;
  }
  const at = held.get(event.pointerId);
  if (!at) return;
  if (event.isTrusted && lostLift(at, event)) {
    held.delete(event.pointerId);
    letGo(at);
    return;
  }
  // A still mouse's own move: the drag's last real move is the one to keep.
  if (event.buttons === 0 && event.pointerType !== "touch") return;
  if (event.clientX !== at.x || event.clientY !== at.y) at.moved = true;
  at.x = event.clientX;
  at.y = event.clientY;
  at.last = event;
}

function lift(event: PointerEvent): void {
  const at = held.get(event.pointerId);
  held.delete(event.pointerId);
  if (!event.isTrusted || !at || !missedMove(at, event) || !event.target) return;
  const { last } = at;
  event.target.dispatchEvent(new PointerEvent("pointermove", {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    isPrimary: event.isPrimary,
    button: -1,
    buttons: last.buttons,
    clientX: event.clientX,
    clientY: event.clientY,
    screenX: event.screenX,
    screenY: event.screenY,
    ctrlKey: event.ctrlKey,
    shiftKey: event.shiftKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
    // A lift presses with nothing, and a stroke would end in a thread: it keeps the last press.
    pressure: last.pressure,
    width: last.width,
    height: last.height,
    tiltX: last.tiltX,
    tiltY: last.tiltY,
  }));
}

/** Once per page, before anything else listens for a lift. */
export function installLiftMove(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotLiftMove) return;
  marks.__plotLiftMove = true;
  window.addEventListener("pointerdown", follow, true);
  window.addEventListener("pointermove", follow, true);
  window.addEventListener("pointerup", lift, true);
  window.addEventListener("pointercancel", (event) => void held.delete(event.pointerId), true);
}
