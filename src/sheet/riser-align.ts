import type { AlignTo } from "../document/edit-arrange.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import type { LabelOffset } from "../document/overrides.ts";
import { RISER_MOVE_MAX_IN, riserLabelOffsets } from "../document/overrides.ts";
import { riserItemsForSheet } from "../document/riser/riser-sheets.ts";
import { labelBoxes, type LabelBox } from "./riser-sheet-view.ts";

/**
 * Align and Distribute for riser labels, the Visio way ("Align and position
 * shapes in a diagram", Microsoft Support):
 * - Align lines every picked shape up with the primary shape, the one picked
 *   first ("Select the primary shape that you want the other shapes align to").
 * - Distribute needs three or more ("If you don't select three or more shapes,
 *   the commands for distributing shapes are unavailable"), and the leftmost and
 *   rightmost (or top and bottom) shapes stay put as the bounds; the ones between
 *   get equal gaps.
 * On a riser the movable part of a group is its label, so these move labels.
 */

/** A typed-slip guard far past any Sheet, not a fence (closet-apply.ts). */
export const MAX_LABEL_IN = RISER_MOVE_MAX_IN;

export type LabelMove = { readonly key: string; readonly dxIn: number; readonly dyIn: number };

/** The groups drawn on this riser page whose Devices are in the pick, in page order. */
export { pickedRiserGroups } from "../document/riser/riser-sheets.ts";

/** New offsets for the labels `keys` (the primary first) on `to`. Labels that would not move are left out. */
export function alignedLabelMoves(boxes: ReadonlyMap<string, LabelBox>, offsets: Readonly<Record<string, LabelOffset>>, keys: readonly string[], to: AlignTo): { moves: LabelMove[]; stuck: string[] } {
  const items = keys.flatMap((key) => {
    const box = boxes.get(key);
    return box ? [{ key, box }] : [];
  });
  const spread = to === "spread-x" || to === "spread-y";
  if (items.length < (spread ? 3 : 2)) return { moves: [], stuck: [] };
  const shifts = new Map<string, { dx: number; dy: number }>();
  if (spread) {
    const alongX = to === "spread-x";
    const start = (b: LabelBox): number => (alongX ? b.x : b.y);
    const size = (b: LabelBox): number => (alongX ? b.w : b.h);
    const sorted = [...items].sort((a, b) => start(a.box) - start(b.box));
    const first = sorted[0]!.box;
    const last = sorted.at(-1)!.box;
    const span = Math.max(...sorted.map((i) => start(i.box) + size(i.box))) - start(first);
    const gap = (span - sorted.reduce((sum, i) => sum + size(i.box), 0)) / (sorted.length - 1);
    let at = start(first);
    for (const item of sorted) {
      // The outer two are the bounds: they stay where they are.
      const d = item.box === first || item.box === last ? 0 : at - start(item.box);
      shifts.set(item.key, alongX ? { dx: d, dy: 0 } : { dx: 0, dy: d });
      at += size(item.box) + gap;
    }
  } else {
    const p = items[0]!.box;
    for (const { key, box } of items.slice(1)) {
      const dx = to === "left" ? p.x - box.x : to === "right" ? p.x + p.w - (box.x + box.w) : to === "center" ? p.x + p.w / 2 - (box.x + box.w / 2) : 0;
      const dy = to === "top" ? p.y - box.y : to === "bottom" ? p.y + p.h - (box.y + box.h) : to === "middle" ? p.y + p.h / 2 - (box.y + box.h / 2) : 0;
      shifts.set(key, { dx, dy });
    }
  }
  const moves: LabelMove[] = [];
  const stuck: string[] = [];
  for (const [key, { dx, dy }] of shifts) {
    if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005) continue;
    const was = offsets[key] ?? { dxIn: 0, dyIn: 0 };
    const next = { key, dxIn: was.dxIn + dx, dyIn: was.dyIn + dy };
    // Half a move would line nothing up: a label that cannot go that far stays where it is.
    if (Math.abs(next.dxIn) > MAX_LABEL_IN || Math.abs(next.dyIn) > MAX_LABEL_IN) stuck.push(key);
    else moves.push(next);
  }
  return { moves, stuck };
}

/** The same, read from the job: the label boxes where the page draws them now. */
export function riserAlignMoves(document: PlotDocument, sheet: Sheet, keys: readonly string[], to: AlignTo): { moves: LabelMove[]; stuck: string[] } {
  return alignedLabelMoves(labelBoxes(riserItemsForSheet(document, sheet)), riserLabelOffsets(document), keys, to);
}
