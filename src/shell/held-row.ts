/**
 * A finger held on a row, a tile or a page tab opens the menu a right-click opens there (KAL-1016). An iPad never
 * sends the right-click event for a held finger, so a Block, an annotation and a page tab had no menu at all on one.
 * The numbers and the rules are Survey's (src/utils/heldRowMenu.js, KAL-1053): 380 ms, 7px.
 *
 * The row gets a right-click made by the finger, and its own handler decides, as for a mouse. If one took it, the rest
 * of that press does nothing: the row under the menu is not opened too. If none did, the press goes on as a plain tap.
 * The desk has a hold of its own (context-menu-bind.ts), and so do the document tabs, which a hold picks up.
 *
 * A file on Home is picked up by a hold too, to drag it to a project. Its menu waits for the lift: a hold that never
 * moved is the menu, one that moved is the drag. A Block drags from the first move, so its menu waits for nothing.
 */
export const HELD_MS = 380;
const SLOP_PX = 7;
/** After the lift, this long for the click a browser makes of it. */
const LIFT_MS = 400;
const OWN_HOLD = "[data-desk]:not(.landing), [data-app-tabs-lane], .canvas-menu, [role=menu], .sl-grip, [data-drag-handle]";
const FIELD = "input:not([type=checkbox], [type=radio], [type=range], [type=button]), textarea, [contenteditable]:not([contenteditable=false])";

const byFinger = (event: Event): boolean => ["touch", "pen"].includes((event as PointerEvent).pointerType);

/** Pure: may a hold here open a row's menu? A field being typed in is held for the system's own text tools. */
export function holdsForMenu(target: Pick<Element, "closest">, typingIn: unknown): boolean {
  if (target.closest(OWN_HOLD)) return false;
  const field = target.closest(FIELD);
  return !field || field !== typingIn;
}

/** Bound before the guard on the browser's own menu, which would take every right-click nobody else did. */
export function bindHeldRows(win: Window & typeof globalThis = window): void {
  let press: { target: Element; id: number; x: number; y: number; at: number; timer: number; drags: boolean } | null = null;
  let made: Event | null = null;
  // The menu is up from this press: what else the press sends is dropped.
  let opened = false;
  let dragging = false;
  const drop = (): void => {
    if (press) win.clearTimeout(press.timer);
    press = null;
  };
  const fire = (): void => {
    const held = press;
    press = null;
    if (!held?.target.isConnected) return;
    const event = new PointerEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, view: win, button: 2, clientX: held.x, clientY: held.y, pointerId: held.id, pointerType: "touch", isPrimary: true });
    made = event;
    held.target.dispatchEvent(event);
    made = null;
    if (!event.defaultPrevented) return;
    opened = true;
    // Whatever the press had begun (a Block's drag) is over.
    held.target.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: held.id, pointerType: "touch", isPrimary: true, clientX: held.x, clientY: held.y }));
  };
  win.addEventListener("contextmenu", (event) => {
    if (event === made) event.stopImmediatePropagation();
  });
  win.addEventListener("contextmenu", (event) => {
    if (!event.isTrusted) return;
    // Android and Windows send one of their own for the same hold, later.
    if (opened && byFinger(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else drop();
  }, true);
  win.addEventListener("pointerdown", (event) => {
    drop();
    opened = false;
    if (!byFinger(event) || !event.isPrimary || !(event.target instanceof Element) || !holdsForMenu(event.target, document.activeElement)) return;
    const drags = event.target.closest('li[draggable="true"]') !== null;
    press = { target: event.target, id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now(), drags, timer: drags ? 0 : win.setTimeout(fire, HELD_MS) };
  }, true);
  const moved = (event: MouseEvent): void => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > SLOP_PX) drop();
  };
  const lift = (): void => {
    if (press?.drags && performance.now() - press.at >= HELD_MS) fire();
    else drop();
    if (opened) win.setTimeout(() => (opened = false), LIFT_MS);
  };
  win.addEventListener("pointermove", (event) => {
    if (event.pointerId === press?.id) moved(event);
  }, true);
  win.addEventListener("pointerup", lift, true);
  // The browser takes the finger for a scroll, or for a drag that has not moved yet.
  win.addEventListener("pointercancel", () => {
    if (!dragging) drop();
  }, true);
  win.addEventListener("dragstart", (event) => {
    if (opened) event.preventDefault();
    else dragging = true;
  }, true);
  win.addEventListener("dragover", moved, true);
  win.addEventListener("dragend", () => {
    dragging = false;
    lift();
  }, true);
  for (const kind of ["touchend", "mousedown", "mouseup", "click"] as const) {
    win.addEventListener(kind, (event) => {
      if (!opened) return;
      if (event.cancelable) event.preventDefault();
      if (kind !== "touchend") event.stopImmediatePropagation();
    }, { capture: true, passive: false });
  }
}
