import { inkBox, type GeneratedColumn } from "./typical-drawing.ts";
import type { Prim } from "./typical-gen/geometry.ts";

/**
 * A generated detail alone on its Sheet, side by side (Schneider fidelity,
 * round 3). A camera column stacks its mounting view and keyed parts over its
 * wiring, so on a Sheet of its own it printed tall and narrow down the middle
 * of the page. Cut it at the widest clear band across it and the two halves
 * stand beside each other, as Schneider sets a mounting detail beside its
 * wiring on a whole sheet.
 */

/** Note lines stand in the heading's column, this near its left edge, in inches. */
const NOTE_COLUMN_IN = 0.15;
/** The next note line starts within this many line heights of the last: a blank line between two notes, no more. */
const NOTE_LINES_APART = 3.2;

/**
 * Each "Note:" heading with the lines under it, as indexes into `prims`. They
 * are one block: the blank line between two notes is never the cut (Saint
 * James O1 printed notes 2 and 3 beside the wiring, away from "Note:" and note 1).
 */
function noteBlocks(prims: readonly Prim[]): number[][] {
  const blocks: number[][] = [];
  prims.forEach((head, at) => {
    if (head.t !== "text" || head.rot || !/^Notes?:?$/i.test(head.s.trim())) return;
    const under = prims
      .map((p, i) => ({ p, i }))
      .filter((e): e is { p: Extract<Prim, { t: "text" }>; i: number } => e.p.t === "text" && !e.p.rot && (e.p.anchor ?? "start") === "start" && e.p.y > head.y && Math.abs(e.p.x - head.x) < NOTE_COLUMN_IN)
      .sort((a, b) => a.p.y - b.p.y);
    const block = [at];
    let last = head.y;
    for (const { p, i } of under) {
      if (p.y - last > (p.size / 72) * NOTE_LINES_APART) break;
      block.push(i);
      last = p.y;
    }
    if (block.length > 1) blocks.push(block);
  });
  return blocks;
}

/** Ink this near other ink belongs with it, in inches. */
const TOUCH_IN = 0.08;

/** Each half keeps at least this share of the column's height, so a stray note never becomes a half. */
const LEAST_SHARE = 0.25;

/** The column cut at its widest clear band across, top half first, or null when nothing clear runs across it. */
export function splitColumn(column: GeneratedColumn): [GeneratedColumn, GeneratedColumn] | null {
  const face = column.drawing.face ?? "calibri";
  const prims = column.drawing.prims;
  const boxes = prims.map((p) => inkBox([p], face));
  const spans = boxes.map((box) => ({ y0: box.y, y1: box.y + box.h }));
  const inNotes = new Set<number>();
  let notesEnd = -Infinity;
  for (const block of noteBlocks(prims)) {
    const y0 = Math.min(...block.map((i) => spans[i]!.y0));
    const y1 = Math.max(...block.map((i) => spans[i]!.y1));
    for (const i of block) {
      spans[i] = { y0, y1 };
      inNotes.add(i);
    }
    notesEnd = Math.max(notesEnd, y1);
  }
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
  const half = (keep: (i: number) => boolean, tag: string): GeneratedColumn => {
    const chosen = prims.filter((_, i) => keep(i));
    return { drawing: { ...column.drawing, prims: chosen }, box: inkBox(chosen, face), hash: `${column.hash}-${tag}` };
  };
  if (!best) return null;
  const cut = best.at;
  const low = new Set<number>();
  prims.forEach((_, i) => {
    if (spans[i]!.y0 >= cut) low.add(i);
  });
  // Wiring words that start beside the last note stand over the cut; they go with the wiring they touch
  // (a lifted camera detail's wiring stays where Schneider drew it, and a note Plot adds reaches down beside its top label).
  if (notesEnd > -Infinity && cut > notesEnd) {
    const near = (a: number, b: number): boolean => {
      const [p, q] = [boxes[a]!, boxes[b]!];
      return p.x <= q.x + q.w + TOUCH_IN && q.x <= p.x + p.w + TOUCH_IN && p.y <= q.y + q.h + TOUCH_IN && q.y <= p.y + p.h + TOUCH_IN;
    };
    for (let grew = true; grew; ) {
      grew = false;
      prims.forEach((_, i) => {
        if (low.has(i) || inNotes.has(i) || (boxes[i]!.y + boxes[i]!.h / 2) <= notesEnd) return;
        if ([...low].some((k) => near(i, k))) {
          low.add(i);
          grew = true;
        }
      });
    }
  }
  return [half((i) => !low.has(i), "top"), half((i) => low.has(i), "bottom")];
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
