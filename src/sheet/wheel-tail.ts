/*
 * The end of a trackpad swipe (KAL-1020). A Mac keeps sending wheel events for
 * a second or more after the fingers lift. A press of Zoom to Fit in that time
 * fitted the page, and the rest of the swipe then dragged it away again; with
 * Cmd still down each of those events also read as a zoom. So the rest of a
 * swipe that was running at the press does nothing. The next swipe, a rest, or
 * a turn the other way works at once.
 */

export type WheelTick = { readonly dx: number; readonly dy: number; readonly at: number };

/** A swipe's events come every 8 to 17 ms. This long without one, and it is over. */
export const TAIL_QUIET_MS = 150;
/** A busy page hands its waiting events over late: right after the press a gap is not the end. */
const BUSY_MS = 400;
/** No swipe runs on longer than this. */
const TAIL_MAX_MS = 3000;
/** Events in a row that each move more than the last: fingers pushing. A swipe that is running out only gets slower. */
const RISES = 3;
/** Even steps of a fair size, one after another: a mouse wheel being rolled. A swipe that is running out never holds its speed. */
const EVEN_STEPS = 4;
const EVEN_SIZE = 20;

export type WheelTail = {
  /** A view command ran: what is left of a running swipe is to be dropped. */
  press(at: number): void;
  /** True when this event is that rest. */
  drops(tick: WheelTick): boolean;
  readonly dropping: boolean;
};

export function createWheelTail(): WheelTail {
  let last: WheelTick | null = null;
  let pressed: number | null = null;
  let low = 0;
  let size = 0;
  let rises = 0;
  let evens = 0;
  const sizeOf = (tick: WheelTick): number => Math.hypot(tick.dx, tick.dy);
  const over = (tick: WheelTick, was: WheelTick): boolean => {
    if (pressed === null || tick.at - pressed > TAIL_MAX_MS) return true;
    if (tick.at - was.at > TAIL_QUIET_MS && tick.at - pressed > BUSY_MS) return true;
    const now = sizeOf(tick);
    if (now >= 4 && tick.dx * was.dx + tick.dy * was.dy < 0) return true;
    evens = now === size && now >= EVEN_SIZE ? evens + 1 : 0;
    if (evens >= EVEN_STEPS) return true;
    if (now > size) rises += 1;
    else {
      rises = 0;
      low = now;
    }
    size = now;
    return rises >= RISES && now > low * 1.5 + 4;
  };
  return {
    press(at) {
      if (!last || at - last.at > TAIL_QUIET_MS) return;
      pressed = at;
      size = low = sizeOf(last);
      rises = evens = 0;
    },
    drops(tick) {
      const was = last;
      last = tick;
      if (pressed === null || !was) return false;
      if (!over(tick, was)) return true;
      pressed = null;
      return false;
    },
    get dropping() {
      return pressed !== null;
    },
  };
}

const tail = createWheelTail();
let held: { readonly desk: HTMLElement; timer: number } | null = null;

function letGo(): void {
  if (!held) return;
  window.clearTimeout(held.timer);
  held.desk.style.overflow = "";
  held = null;
}

/** The desk scrolls by itself, and a browser won't stop a scroll it has begun: the desk takes none until the swipe is over. */
function holdScroll(): void {
  const desk = held?.desk ?? document.querySelector<HTMLElement>("[data-desk]");
  if (!desk) return;
  if (held) window.clearTimeout(held.timer);
  desk.style.overflow = "hidden";
  held = { desk, timer: window.setTimeout(letGo, TAIL_QUIET_MS + 50) };
}

/** A view command (a fit, a zoom step) ran: drop the rest of a swipe that is still running. */
export function dropSwipe(): void {
  if (typeof window === "undefined") return;
  tail.press(performance.now());
  if (tail.dropping) holdScroll();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  // First of all wheel handlers: this file loads before the whole set and the desk add theirs.
  window.addEventListener("wheel", (event) => {
    const dropped = tail.drops({ dx: event.deltaX, dy: event.deltaY, at: event.timeStamp || performance.now() });
    if (!dropped) {
      letGo();
      return;
    }
    holdScroll();
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, passive: false });
}
