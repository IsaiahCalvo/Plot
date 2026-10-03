import { inkBox, type GeneratedColumn } from "./typical-drawing.ts";

/**
 * A generated detail alone on its Sheet, side by side (Schneider fidelity,
 * round 3). A camera column stacks its mounting view and keyed parts over its
 * wiring, so on a Sheet of its own it printed tall and narrow down the middle
 * of the page. Cut it at the widest clear band across it and the two halves
 * stand beside each other, as Schneider sets a mounting detail beside its
 * wiring on a whole sheet.
 */

/** Each half keeps at least this share of the column's height, so a stray note never becomes a half. */
const LEAST_SHARE = 0.25;

/** The column cut at its widest clear band across, top half first, or null when nothing clear runs across it. */
export function splitColumn(column: GeneratedColumn): [GeneratedColumn, GeneratedColumn] | null {
  const face = column.drawing.face ?? "calibri";
  const prims = column.drawing.prims;
  const spans = prims.map((p) => {
    const box = inkBox([p], face);
    return { y0: box.y, y1: box.y + box.h };
  });
  const order = spans.map((_, i) => i).sort((a, b) => spans[a]!.y0 - spans[b]!.y0);
  const { y: top, h } = column.box;
  let reach = -Infinity;
  let best: { at: number; gap: number } | null = null;
  for (const i of order) {
    const span = spans[i]!;
    if (reach > -Infinity && span.y0 > reach) {
      const gap = span.y0 - reach;
      const at = (span.y0 + reach) / 2;
      const share = (at - top) / h;
      if (share >= LEAST_SHARE && share <= 1 - LEAST_SHARE && (!best || gap > best.gap)) best = { at, gap };
    }
    reach = Math.max(reach, span.y1);
  }
  if (!best) return null;
  const cut = best.at;
  const half = (keep: (y0: number) => boolean, tag: string): GeneratedColumn => {
    const chosen = prims.filter((_, i) => keep(spans[i]!.y0));
    return { drawing: { ...column.drawing, prims: chosen }, box: inkBox(chosen, face), hash: `${column.hash}-${tag}` };
  };
  return [half((y0) => y0 < cut, "top"), half((y0) => y0 >= cut, "bottom")];
}

/** The clear paper between the two halves when they stand side by side, in Sheet inches. */
export const SIDE_GAP_IN = 1;

/**
 * The scale two halves print at side by side in `w` x `h` Sheet inches,
 * capped at `max`: the larger of this and the stacked scale wins.
 */
export function sideBySideScale(halves: readonly [GeneratedColumn, GeneratedColumn], w: number, h: number, max: number): number {
  const [a, b] = halves;
  return Math.min((w - SIDE_GAP_IN) / (a.box.w + b.box.w), h / Math.max(a.box.h, b.box.h), max);
}
