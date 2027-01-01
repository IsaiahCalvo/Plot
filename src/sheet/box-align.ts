import type { AlignTo } from "../document/edit-arrange.ts";

/**
 * Align and Distribute for shapes Plot draws (wall layout boxes), the Visio
 * way ("Align and position shapes in a diagram", Microsoft Support):
 * - Align lines every picked shape up with the primary shape, the one picked
 *   first ("Select the primary shape that you want the other shapes align to").
 * - Distribute needs three or more ("If you don't select three or more shapes,
 *   the commands for distributing shapes are unavailable"); the outer two stay
 *   put as the bounds and the ones between get equal gaps.
 */

export type AlignBox = { readonly key: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** How far each box moves, by key, in the boxes' own units. The primary (first) never moves; boxes already in place are left out. */
export function primaryShifts(boxes: readonly AlignBox[], to: AlignTo): Map<string, { dx: number; dy: number }> {
  const spread = to === "spread-x" || to === "spread-y";
  const shifts = new Map<string, { dx: number; dy: number }>();
  if (boxes.length < (spread ? 3 : 2)) return shifts;
  const put = (key: string, dx: number, dy: number): void => {
    if (Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6) shifts.set(key, { dx, dy });
  };
  if (spread) {
    const alongX = to === "spread-x";
    const start = (b: AlignBox): number => (alongX ? b.x : b.y);
    const size = (b: AlignBox): number => (alongX ? b.w : b.h);
    const sorted = [...boxes].sort((a, b) => start(a) - start(b));
    const first = sorted[0]!;
    const last = sorted.at(-1)!;
    const span = Math.max(...sorted.map((b) => start(b) + size(b))) - start(first);
    const gap = (span - sorted.reduce((sum, b) => sum + size(b), 0)) / (sorted.length - 1);
    let at = start(first);
    for (const box of sorted) {
      const d = box === first || box === last ? 0 : at - start(box);
      put(box.key, alongX ? d : 0, alongX ? 0 : d);
      at += size(box) + gap;
    }
    return shifts;
  }
  const p = boxes[0]!;
  for (const box of boxes.slice(1)) {
    const dx = to === "left" ? p.x - box.x : to === "right" ? p.x + p.w - (box.x + box.w) : to === "center" ? p.x + p.w / 2 - (box.x + box.w / 2) : 0;
    const dy = to === "top" ? p.y - box.y : to === "bottom" ? p.y + p.h - (box.y + box.h) : to === "middle" ? p.y + p.h / 2 - (box.y + box.h / 2) : 0;
    put(box.key, dx, dy);
  }
  return shifts;
}
