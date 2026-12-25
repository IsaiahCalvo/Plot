import { cameraApi } from "./contracts.ts";

/**
 * One press on a page or pane that is not the desk (docs/ui/split-view and
 * docs/ui/whole-set). The press makes it the desk and goes on as the desk's
 * own press, so a Device drags and a tool draws in the same press, with no
 * second click. Revit and Bluebeam work this way: the view you press in is the
 * view you work in, at once.
 *
 * - A tool armed (a draw tool, a Device being placed): the desk moves there
 *   and the press goes to it as soon as the desk has its camera.
 * - A press on a Device with Select: a click picks it (the old path); a drag
 *   enters Viewport mode there, as a double-click does, and drags the Device.
 *
 * The desk's paper lands exactly where the page or pane drew it, so the press
 * hits the same point; where it cannot (a view that opens at another zoom),
 * a Device press follows the Device's own mark.
 */

export type PressStart = {
  clientX: number;
  clientY: number;
  pointerId: number;
  pointerType: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
};

export type HandOff = {
  /** The press, as it began. */
  press: PressStart;
  /** The Device under the press, or null. */
  deviceId: string | null;
  /** The middle of that Device's mark where the page or pane drew it, in client px. */
  deviceCenter?: { x: number; y: number } | null;
  /** A tool is armed: the press draws or drops. */
  armed: boolean;
  /** Make the page or pane the desk (no pick). */
  activate(): void;
  /** Once the desk has its camera: put its paper where the page or pane drew it. */
  place?(): void;
  /** A press with Select that did not move: the old click path. */
  click(up: { clientX: number; clientY: number }): void;
};

/**
 * What a press on a page or pane that is not the desk does: "now" hands it to
 * the desk at once (a tool is armed), "on-drag" waits to see a click or a drag
 * (a Device with Select), "own" leaves it to the page or pane (a pan or a click).
 */
export function pressRoute(input: { button: number; current: boolean; armed: boolean; deviceId: string | null }): "now" | "on-drag" | "own" {
  if (input.button !== 0 || input.current) return "own";
  if (input.armed) return "now";
  return input.deviceId ? "on-drag" : "own";
}

/** Where the press lands on the desk: the same point on the Device's mark, wherever the mark is now. */
export function followMark(press: { x: number; y: number }, before: { x: number; y: number } | null, after: { x: number; y: number } | null): { x: number; y: number } {
  return before && after ? { x: press.x + after.x - before.x, y: press.y + after.y - before.y } : { x: press.x, y: press.y };
}

/** A press that moves less than this is a click. */
export const CLICK_SLOP = 4;
/** Frames to wait for the desk before giving up. */
const MAX_FRAMES = 30;

type Pointer = { x: number; y: number; up: boolean };

function pointerInit(press: PressStart, x: number, y: number, buttons: number, button: number): PointerEventInit {
  return {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: x,
    clientY: y,
    pointerId: press.pointerId,
    pointerType: press.pointerType,
    isPrimary: true,
    button,
    buttons,
    shiftKey: press.shiftKey,
    altKey: press.altKey,
    ctrlKey: press.ctrlKey,
    metaKey: press.metaKey,
  };
}

function deskEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-desk]");
}

function deskReady(): boolean {
  const api = cameraApi.peek();
  return Boolean(deskEl()?.isConnected && (api?.ready?.() ?? true));
}

/** Run once the desk has a camera, two frames at least (its first fit happens on a frame). */
function whenDeskReady(run: () => void, frames = 0): void {
  requestAnimationFrame(() => {
    if ((frames >= 1 && deskReady()) || frames >= MAX_FRAMES) run();
    else whenDeskReady(run, frames + 1);
  });
}

function markCenter(deviceId: string): { x: number; y: number } | null {
  const mark = document.querySelector<HTMLElement>(`[data-desk] .device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
  const r = mark?.getBoundingClientRect();
  return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}

/** Send the press to whatever the desk has under a point, then the pointer's travel since. */
function forward(press: PressStart, at: { x: number; y: number }, pointer: Pointer): void {
  const target = document.elementFromPoint(at.x, at.y);
  if (!target || !deskEl()?.contains(target)) return;
  target.dispatchEvent(new PointerEvent("pointerdown", pointerInit(press, at.x, at.y, 1, 0)));
  const now = document.elementFromPoint(pointer.x, pointer.y) ?? target;
  if (pointer.x !== at.x || pointer.y !== at.y) now.dispatchEvent(new PointerEvent("pointermove", pointerInit(press, pointer.x, pointer.y, pointer.up ? 0 : 1, -1)));
  if (pointer.up) now.dispatchEvent(new PointerEvent("pointerup", pointerInit(press, pointer.x, pointer.y, 0, 0)));
}

/** Enter Viewport mode on the plan under a point, the desk's own double-click path. */
function enterPlanAt(x: number, y: number): void {
  const target = document.elementFromPoint(x, y);
  if (!target || !deskEl()?.contains(target)) return;
  if (deskEl()?.dataset.focus === "viewport") return;
  target.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, detail: 2 }));
}

/**
 * Take over a press that began on a page or pane that is not the desk. The
 * caller has stopped the press from doing anything else.
 */
export function handOffPress(hand: HandOff): void {
  const { press } = hand;
  const pointer: Pointer = { x: press.clientX, y: press.clientY, up: false };
  let decided = false;
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== press.pointerId) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (!decided && Math.hypot(pointer.x - press.clientX, pointer.y - press.clientY) > CLICK_SLOP) drag();
  };
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== press.pointerId) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.up = true;
    stop();
    if (!decided) {
      decided = true;
      hand.click({ clientX: e.clientX, clientY: e.clientY });
    }
  };
  const stop = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true);
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);

  const land = (then: () => void): void => {
    hand.activate();
    whenDeskReady(() => {
      hand.place?.();
      then();
    });
  };

  function drag(): void {
    decided = true;
    const deviceId = hand.deviceId;
    land(() => {
      const before = hand.deviceCenter ?? (deviceId ? markCenter(deviceId) : null);
      enterPlanAt(press.clientX, press.clientY);
      whenDeskReady(() => {
        stop();
        // The press keeps its place on the Device's mark, wherever the mark landed.
        const after = deviceId ? markCenter(deviceId) : null;
        const at = followMark({ x: press.clientX, y: press.clientY }, before, after);
        forward(press, at, pointer);
      });
    });
  }

  if (hand.armed) {
    decided = true;
    land(() => {
      stop();
      forward(press, { x: press.clientX, y: press.clientY }, pointer);
    });
  }
}
