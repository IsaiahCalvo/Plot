import type { ScalePoint } from "../document/model.ts";
import type { HandleId } from "./handles.ts";

/**
 * How far a pick box's grip stretches the pick, across and down, as Survey's
 * pick box does (useSVGInteraction group resize, canvas audit chunk 3): each
 * way is the pointer's distance from the held side over the grip's; a side
 * grip leaves the other way alone; Shift on a corner keeps the proportions,
 * following the bigger move so the corner stays under the pointer. A grip
 * dragged through the held side flips the pick, as one box does (Survey
 * groupResize.js, owner 2026-11-03): the factor keeps its size and `flipX` or
 * `flipY` says which way it mirrored. No factor falls under `least` (the
 * share that keeps every picked thing 4 pt, Survey `groupResizeMinimumScale`).
 */
export function groupStretch(
  handle: HandleId,
  anchor: ScalePoint,
  corner: ScalePoint,
  point: ScalePoint,
  shift: boolean,
  least: { x: number; y: number } = { x: 0.02, y: 0.02 },
): { sx: number; sy: number; flipX: boolean; flipY: boolean } {
  const across = handle !== "mt" && handle !== "mb";
  const down = handle !== "ml" && handle !== "mr";
  const dx = corner.xIn - anchor.xIn;
  const dy = corner.yIn - anchor.yIn;
  const rawX = across && Math.abs(dx) > 1e-9 ? (point.xIn - anchor.xIn) / dx : 1;
  const rawY = down && Math.abs(dy) > 1e-9 ? (point.yIn - anchor.yIn) / dy : 1;
  let sx = Math.abs(rawX);
  let sy = Math.abs(rawY);
  if (shift && across && down) {
    const big = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
    sx = big;
    sy = big;
    const floor = Math.max(least.x, least.y);
    return { sx: Math.max(floor, sx), sy: Math.max(floor, sy), flipX: rawX < 0, flipY: rawY < 0 };
  }
  return { sx: Math.max(least.x, sx), sy: Math.max(least.y, sy), flipX: rawX < 0, flipY: rawY < 0 };
}

/**
 * The least factor each way that keeps every box in a pick `minIn` wide and
 * tall, or its own size when it is already thinner; never under 2%.
 */
export function leastGroupStretch(boxes: readonly { widthIn: number; heightIn: number }[], minIn: number): { x: number; y: number } {
  let x = 0.02;
  let y = 0.02;
  for (const box of boxes) {
    if (box.widthIn > 1e-9) x = Math.max(x, Math.min(minIn, box.widthIn) / box.widthIn);
    if (box.heightIn > 1e-9) y = Math.max(y, Math.min(minIn, box.heightIn) / box.heightIn);
  }
  return { x: Math.min(1, x), y: Math.min(1, y) };
}
