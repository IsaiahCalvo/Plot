import type { MarqueeMode } from "../document/drawing-geometry.ts";
import { handleSize } from "./handles.ts";

/**
 * Survey's Space during a box select (SVGAnnotationLayer.jsx, cycleMarqueeDirection):
 * a tap swaps Window and Crossing without a new drag. While a box is open Space
 * belongs to it, so it neither arms the pan (space-pan.ts) nor runs the last
 * command again (main.ts bindSpaceTap).
 */
let open = 0;

export const pickBoxOpen = (): boolean => open > 0;

/** Listen for Space until the pointer lets go, or until the returned function runs. */
export function watchFlip(flip: () => void): () => void {
  open += 1;
  const onKey = (event: KeyboardEvent): void => {
    if (event.code !== "Space" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) flip();
  };
  let done = false;
  const stop = (): void => {
    if (done) return;
    done = true;
    open -= 1;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerup", stop, true);
    window.removeEventListener("pointercancel", stop, true);
    window.removeEventListener("blur", stop);
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerup", stop, true);
  window.addEventListener("pointercancel", stop, true);
  window.addEventListener("blur", stop);
  return stop;
}

/** The box's class: Survey's blue Window or green Crossing (draw.css). */
export const pickBoxClass = (mode: MarqueeMode): string => (mode === "crossing" ? "pick-rect is-crossing" : "pick-rect is-window");

/** The box's dashes in screen pixels: a Window is solid, a Crossing 5 on 5 off (Survey). */
export const pickDash = (mode: MarqueeMode, zoom: number): string => (mode === "crossing" ? `${handleSize(5, zoom)} ${handleSize(5, zoom)}` : "");
