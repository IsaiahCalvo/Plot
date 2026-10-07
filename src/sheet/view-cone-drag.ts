import { normalizeHeading } from "../document/view-cone.ts";
import { liveViewportTurn, screenAngleToPlan } from "./viewport-camera.ts";

/**
 * The view cone's turn handle (view-cone-layer.ts). Press it and drag: the
 * camera turns to face the pointer, measured from the camera's own mark on
 * screen, so zoom and scroll need no math. Shift snaps to 15 degrees like
 * every other turn in Plot. Each frame writes; the release is one undo step
 * (main.ts `dragWrite`).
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

export function bindViewConeDrag(input: {
  viewport: HTMLElement;
  desk: HTMLElement;
  /** `beam` when the handle is a radio's (range-layer.ts), else a camera's. */
  onTurn: (deviceId: string, headingDeg: number, what: "camera" | "beam") => void;
}): void {
  let live: { deviceId: string; apex: { x: number; y: number }; last: number | null; what: "camera" | "beam" } | null = null;

  const apexOf = (deviceId: string): { x: number; y: number } | null => {
    const mark = input.desk.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
    if (!mark) return null;
    const box = mark.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };

  const move = (event: PointerEvent): void => {
    if (!live) return;
    const heading = headingToward(live.apex, { x: event.clientX, y: event.clientY }, event.shiftKey, liveViewportTurn());
    if (heading === live.last) return;
    live.last = heading;
    input.onTurn(live.deviceId, heading, live.what);
  };

  const end = (): void => {
    live = null;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
  };

  input.viewport.addEventListener(
    "pointerdown",
    (event) => {
      const hit = event.target instanceof Element ? event.target.closest("[data-cone-handle], [data-range-handle]") : null;
      const deviceId = hit?.getAttribute("data-cone-handle") ?? hit?.getAttribute("data-range-handle");
      if (!deviceId || event.button !== 0) return;
      const apex = apexOf(deviceId);
      if (!apex) return;
      live = { deviceId, apex, last: null, what: hit?.hasAttribute("data-range-handle") ? "beam" : "camera" };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}
