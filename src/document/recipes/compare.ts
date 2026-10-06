import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import { textWidth, type RiserItem, type RiserTrace } from "../riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../riser/riser-sheets.ts";
import { isLocked } from "./page-state.ts";
import { livePage } from "./out-of-date.ts";

/**
 * Compare (slice 13, page-states.md): what changed on a locked riser page
 * between the drawing he locked and Plot's drawing now, as boxes in Viewport
 * inches, one per group, closet or backbone. New is what Plot draws now and
 * did not then; gone is what the locked page has and Plot no longer draws.
 */

export type PageChange = {
  readonly kind: "new" | "gone";
  /** The group, closet or backbone the change belongs to ("group:<key>"), or "page" for the rest. */
  readonly item: string;
  /** Its first words on the page ("Cameras 1st Floor"), for the CLI. */
  readonly words: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

type Box = { x0: number; y0: number; x1: number; y1: number };

/** An item's box in Viewport inches. Text is measured the way the PDF sets it. */
export function riserItemBox(item: RiserItem): Box {
  switch (item.kind) {
    case "line":
      return { x0: Math.min(item.x1, item.x2), y0: Math.min(item.y1, item.y2), x1: Math.max(item.x1, item.x2), y1: Math.max(item.y1, item.y2) };
    case "path": {
      const xs = [item.x, ...item.segments.flatMap((seg) => (seg.kind === "L" ? [seg.x] : [seg.x1, seg.x2, seg.x]))];
      const ys = [item.y, ...item.segments.flatMap((seg) => (seg.kind === "L" ? [seg.y] : [seg.y1, seg.y2, seg.y]))];
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    }
    case "box":
      return { x0: item.x, y0: item.y, x1: item.x + item.w, y1: item.y + item.h };
    case "tick":
      return { x0: item.cx - item.rx, y0: item.cy - item.ry, x1: item.cx + item.rx, y1: item.cy + item.ry };
    case "text": {
      const w = textWidth(item.text, item.sizePt, item.bold);
      const left = item.anchor === "middle" ? item.x - w / 2 : item.anchor === "end" ? item.x - w : item.x;
      const h = item.sizePt / 72;
      return { x0: left, y0: item.y - h * 0.8, x1: left + w, y1: item.y + h * 0.2 };
    }
  }
}

function traceKey(trace: RiserTrace | undefined): string {
  if (!trace) return "page";
  return trace.kind === "group" ? `group:${trace.key}` : `${trace.kind}:${trace.id}`;
}

const PAD = 0.08;

/** Items in `a` that `b` lacks, counted so two equal ticks on one line stay two. */
function missing(a: readonly RiserItem[], b: readonly RiserItem[]): RiserItem[] {
  const left = new Map<string, number>();
  for (const item of b) {
    const key = JSON.stringify(item);
    left.set(key, (left.get(key) ?? 0) + 1);
  }
  return a.filter((item) => {
    const key = JSON.stringify(item);
    const n = left.get(key) ?? 0;
    if (n === 0) return true;
    left.set(key, n - 1);
    return false;
  });
}

function grouped(kind: PageChange["kind"], items: readonly RiserItem[], all: readonly RiserItem[]): PageChange[] {
  const boxes = new Map<string, Box>();
  for (const item of items) {
    const key = traceKey(item.trace);
    const box = riserItemBox(item);
    const was = boxes.get(key);
    boxes.set(key, was ? { x0: Math.min(was.x0, box.x0), y0: Math.min(was.y0, box.y0), x1: Math.max(was.x1, box.x1), y1: Math.max(was.y1, box.y1) } : box);
  }
  return [...boxes].map(([item, box]) => {
    const words = all.find((one) => one.kind === "text" && traceKey(one.trace) === item);
    return { kind, item, words: words?.kind === "text" ? words.text : "", x: box.x0 - PAD, y: box.y0 - PAD, w: box.x1 - box.x0 + PAD * 2, h: box.y1 - box.y0 + PAD * 2 };
  });
}

/** What changed on a locked riser page since he locked it. Empty for a live page or one that still matches. */
export function riserChanges(document: PlotDocument, sheet: Sheet): PageChange[] {
  if (!isRiserSheet(sheet) || !isLocked(sheet)) return [];
  const locked = riserItemsForSheet(document, sheet);
  const live = riserItemsForSheet(document, livePage(sheet));
  const added = grouped("new", missing(live, locked), live);
  // A group whose words changed has both: the new cloud says it, so the old one only shows where nothing new is.
  const changed = new Set(added.map((change) => change.item));
  return [...added, ...grouped("gone", missing(locked, live), locked).filter((change) => !changed.has(change.item))];
}
