import { normalizeHeading } from "../document/view-cone.ts";
import { isTouchMoveArmed } from "./device-drag.ts";
import { DRAG_START_PX } from "./handle-kit.ts";
import { liveViewportTurn, screenAngleToPlan } from "./viewport-camera.ts";

/**
 * The view cone's turn handle (view-cone-layer.ts). Press it and drag: the
 * camera turns to face the pointer, measured from the camera's own mark on
 * screen, so zoom and scroll need no math. Shift snaps to 15 degrees like
 * every other turn in Plot. Each frame writes; the release is one undo step
 * (main.ts `dragWrite`).
 *
 * The handle keeps the angle it was pressed at: a press 4 px off its middle
 * used to swing the camera a few degrees on the first move. Nothing turns for
 * the first 4 px, so a click writes nothing, and Esc puts the heading back
 * (interaction-rules section 7).
 */

export const CONE_SNAP_DEG = 15;

/**
 * Compass heading from the camera to the pointer, screen y down: 0 up, 90
 * right. In a view turned `turnDeg` the heading is the plan's, so Shift snaps
 * to 15 degrees of the plan, not of the screen.
 */
export function headingToward(apex: { x: number; y: number }, pointer: { x: number; y: number }, snap: boolean, turnDeg = 0): number {
  const deg = screenAngleToPlan((Math.atan2(pointer.x - apex.x, -(pointer.y - apex.y)) * 180) / Math.PI, turnDeg);
  const out = snap ? Math.round(deg / CONE_SNAP_DEG) * CONE_SNAP_DEG : Math.round(deg * 10) / 10;
  return normalizeHeading(out);
}

/** Screen angle from the camera to a point, compass style: 0 up, 90 right. */
function screenAngle(apex: { x: number; y: number }, to: { x: number; y: number }): number {
  return (Math.atan2(to.x - apex.x, -(to.y - apex.y)) * 180) / Math.PI;
}

/** The pointer, turned back about the camera by the angle the press was off the handle's middle. */
export function unturned(apex: { x: number; y: number }, pointer: { x: number; y: number }, offDeg: number): { x: number; y: number } {
  const rad = (-offDeg * Math.PI) / 180;
  const dx = pointer.x - apex.x;
  const dy = pointer.y - apex.y;
  return { x: apex.x + dx * Math.cos(rad) - dy * Math.sin(rad), y: apex.y + dx * Math.sin(rad) + dy * Math.cos(rad) };
}

export function bindViewConeDrag(input: {
  viewport: HTMLElement;
  desk: HTMLElement;
  /** `beam` when the handle is a radio's (range-layer.ts), else a camera's. */
  onTurn: (deviceId: string, headingDeg: number, what: "camera" | "beam") => void;
  /** Esc called a turn off: the job goes back as it was and the release writes nothing. */
  onCancel?: () => void;
}): void {
  let live: { deviceId: string; apex: { x: number; y: number }; last: number | null; what: "camera" | "beam"; offDeg: number; startDeg: number; downX: number; downY: number; moved: boolean } | null = null;

  const markOf = (deviceId: string): HTMLElement | null =>
    input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);

  const apexOf = (deviceId: string): { x: number; y: number } | null => {
    const mark = markOf(deviceId);
    if (!mark) return null;
    const box = mark.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };

  const move = (event: PointerEvent): void => {
    if (!live) return;
    if (!live.moved) {
      if (Math.hypot(event.clientX - live.downX, event.clientY - live.downY) < DRAG_START_PX) return;
      live.moved = true;
    }
    const heading = headingToward(live.apex, unturned(live.apex, { x: event.clientX, y: event.clientY }, live.offDeg), event.shiftKey, liveViewportTurn());
    if (heading === live.last) return;
    live.last = heading;
    input.onTurn(live.deviceId, heading, live.what);
  };

  const end = (): void => {
    live = null;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    window.removeEventListener("keydown", onKey, true);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !live) return;
    event.preventDefault();
    event.stopPropagation();
    const was = live;
    // The cone goes back first; then the job itself, so the release has nothing to write.
    if (was.moved && was.last !== null && was.last !== was.startDeg) input.onTurn(was.deviceId, was.startDeg, was.what);
    end();
    if (was.moved) input.onCancel?.();
  };

  input.viewport.addEventListener(
    "pointerdown",
    (event) => {
      const hit = event.target instanceof Element ? event.target.closest("[data-cone-handle], [data-range-handle]") : null;
      const deviceId = hit?.getAttribute("data-cone-handle") ?? hit?.getAttribute("data-range-handle");
      if (!deviceId || event.button !== 0) return;
      const mark = markOf(deviceId);
      const apex = apexOf(deviceId);
      if (!apex) return;
      const box = hit!.getBoundingClientRect();
      const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const press = { x: event.clientX, y: event.clientY };
      // An invisible grip-pad must never steal a press aimed at the device body
      // (or while Move is armed for this device); a direct hit on the visible
      // cone handle circle still rotates the cone.
      if (hit!.classList.contains("grip-pad")) {
        if (isTouchMoveArmed(deviceId)) return;
        const markBox = mark?.getBoundingClientRect();
        const onMark =
          markBox &&
          press.x >= markBox.left &&
          press.x <= markBox.right &&
          press.y >= markBox.top &&
          press.y <= markBox.bottom;
        const distToApex = Math.hypot(press.x - apex.x, press.y - apex.y);
        const distToHandle = Math.hypot(press.x - middle.x, press.y - middle.y);
        if (onMark || distToApex <= distToHandle) return;
      }
      live = {
        deviceId,
        apex,
        last: null,
        what: hit?.hasAttribute("data-range-handle") ? "beam" : "camera",
        offDeg: screenAngle(apex, press) - screenAngle(apex, middle),
        startDeg: headingToward(apex, middle, false, liveViewportTurn()),
        downX: press.x,
        downY: press.y,
        moved: false,
      };
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}
