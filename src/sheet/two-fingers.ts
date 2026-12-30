/**
 * Two fingers on the plan zoom it and change nothing else, as in Survey (its KAL-1053), whatever the first finger had
 * begun. The desk read its fingers behind the drawing tools and the open menus: with a tool on, or a menu open, the
 * first finger never reached it, so two fingers did nothing, and the finger whose lift it missed stopped every zoom
 * after that until the page was drawn again (KAL-1016).
 *
 * This looks first. The second finger calls off what the first one began, by the cancel each tool already knows, and
 * from there until both are up the fingers belong to the zoom alone. `menu-away.ts` loads this file before it listens.
 */

export type Finger = { readonly x: number; readonly y: number };

export interface TwoFingers {
  start(a: Finger, b: Finger): void;
  move(a: Finger, b: Finger): void;
  end(): void;
}

const desks = new WeakMap<Element, TwoFingers>();
/** What lies on the desk with fingers of its own. */
const NOT_THE_PLAN = ".schedule-dock, [role=dialog], [role=menu], .popover, [data-text-editor]";

type Down = Finger & { readonly target: Element; readonly desk: Element };
const down = new Map<number, Down>();
let on: { desk: Element; how: TwoFingers } | null = null;
/** Between the second finger's press and the last one's lift, no one else hears them. */
let ours = false;
let calling = false;

/** What one finger alone will do: done once it moves off or lifts, dropped when a second one joins it. */
let waits: { id: number; x: number; y: number; run: () => void } | null = null;
const ALONE_PX = 8;

/** Do this for a press unless it turns into a two-finger zoom: that leaves an open menu open. A mouse or pen press does it at once. */
export function unlessTwoFingers(event: PointerEvent, run: () => void): void {
  if (event.pointerType === "touch" && down.has(event.pointerId)) waits = { id: event.pointerId, x: event.clientX, y: event.clientY, run };
  else run();
}

function alone(): void {
  const was = waits;
  waits = null;
  was?.run();
}

export function onTwoFingers(desk: Element, how: TwoFingers): void {
  desks.set(desk, how);
}

const pair = (): [Down, Down] | null => {
  const [a, b] = [...down.values()];
  return a && b ? [a, b] : null;
};

function keep(event: PointerEvent): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

function begin(desk: Element, how: TwoFingers): void {
  const both = pair();
  if (!both) return;
  on = { desk, how };
  how.start(both[0], both[1]);
}

/** Tell whoever holds the first finger that it is gone: nothing is drawn, moved or picked by it. */
function callOff(pointerId: number, first: Down): void {
  const at = first.target.isConnected ? first.target : first.desk;
  calling = true;
  try {
    at.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, cancelable: false, pointerId, pointerType: "touch", isPrimary: true, clientX: first.x, clientY: first.y }));
  } finally {
    calling = false;
  }
}

export function fingerDown(event: PointerEvent): void {
  if (event.pointerType !== "touch") return;
  // The first finger of a new touch: one whose lift was never told is not on the glass.
  if (event.isPrimary) {
    down.clear();
    waits = null;
    if (on) on.how.end();
    on = null;
    ours = false;
  }
  if (ours) {
    keep(event);
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  const desk = target?.closest("[data-desk]");
  if (!target || !desk || target.closest(NOT_THE_PLAN)) return;
  const how = desks.get(desk);
  const first = [...down.entries()][0];
  if (!how || (first && first[1].desk !== desk)) return;
  down.set(event.pointerId, { x: event.clientX, y: event.clientY, target, desk });
  if (!first) return;
  keep(event);
  ours = true;
  waits = null;
  callOff(...first);
  begin(desk, how);
}

export function fingerMoves(event: PointerEvent): void {
  const was = down.get(event.pointerId);
  if (!was) return;
  down.set(event.pointerId, { ...was, x: event.clientX, y: event.clientY });
  if (waits?.id === event.pointerId && Math.hypot(event.clientX - waits.x, event.clientY - waits.y) > ALONE_PX) alone();
  if (!ours) return;
  keep(event);
  const both = pair();
  if (!on || !both) return;
  // The page was drawn again under the fingers: the new desk goes on from where they are.
  if (!on.desk.isConnected) {
    const now = document.querySelector("[data-desk]:not(.sp-desk)");
    const how = now ? desks.get(now) : undefined;
    if (now && how) begin(now, how);
    return;
  }
  on.how.move(both[0], both[1]);
}

export function fingerUp(event: PointerEvent): void {
  if (calling || !down.delete(event.pointerId)) return;
  if (waits?.id === event.pointerId) alone();
  if (!ours) return;
  keep(event);
  if (on && down.size < 2) {
    on.how.end();
    on = null;
  }
  if (down.size === 0) ours = false;
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", fingerDown, { capture: true, passive: false });
  window.addEventListener("pointermove", fingerMoves, { capture: true, passive: false });
  window.addEventListener("pointerup", fingerUp, true);
  window.addEventListener("pointercancel", fingerUp, true);
}
