import type { ScalePoint } from "../document/model.ts";
import type { HandleId } from "./handles.ts";

/**
 * How far a pick box's grip stretches the pick, across and down, as Survey's
 * pick box does (useSVGInteraction group resize, canvas audit chunk 3): each
 * way is the pointer's distance from the held side over the grip's; a side
 * grip leaves the other way alone; Shift on a corner keeps the proportions,
 * following the bigger move so the corner stays under the pointer. Plot does
 * not flip a pick through its held side, so each factor stays above 2%.
 */
export function groupStretch(handle: HandleId, anchor: ScalePoint, corner: ScalePoint, point: ScalePoint, shift: boolean): { sx: number; sy: number } {
  const across = handle !== "mt" && handle !== "mb";
  const down = handle !== "ml" && handle !== "mr";
  const dx = corner.xIn - anchor.xIn;
  const dy = corner.yIn - anchor.yIn;
  let sx = across && Math.abs(dx) > 1e-9 ? (point.xIn - anchor.xIn) / dx : 1;
  let sy = down && Math.abs(dy) > 1e-9 ? (point.yIn - anchor.yIn) / dy : 1;
  if (shift && across && down) {
    const big = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
    sx = big;
    sy = big;
  }
  return { sx: Math.max(0.02, sx), sy: Math.max(0.02, sy) };
}
