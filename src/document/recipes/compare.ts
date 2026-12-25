import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import { textWidth, type RiserItem, type RiserTrace } from "../riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../riser/riser-sheets.ts";
import { isLocked } from "./page-state.ts";
import { livePage } from "./out-of-date.ts";
import { hasMarks, pageMarks, type PageMark } from "./page-marks.ts";
import { markBounds } from "./page-mark-groups.ts";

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

/**
 * Compare on any page with a mark form (page-marks.ts): the marks Plot
 * prints now and does not in the locked drawing (new), and the marks the
 * locked drawing prints that Plot no longer does (gone): words and boxes, as
 * the desk clouds and strikes them. Marks compare by what they print, not by
 * the item they group under.
 */
export type MarkDiff = { readonly added: readonly PageMark[]; readonly gone: readonly PageMark[] };

const r3 = (_key: string, value: unknown) => (typeof value === "number" ? Math.round(value * 1000) / 1000 : value);
/**
 * What a mark prints, as a key. Words key by what they say and the line they
 * sit on, not how far along it: a table column that widens slides the words
 * after it, and that is not a change he needs clouded.
 */
const printed = (mark: PageMark) =>
  JSON.stringify(
    // A picture keys by its box and a short print of its bytes, not the whole picture.
    mark.k === "text" ? { ...mark, x: undefined, item: undefined, y: Math.round(mark.y * 50) } : mark.k === "image" ? { ...mark, item: undefined, bytesBase64: `${mark.bytesBase64.length}:${mark.bytesBase64.slice(-96)}` } : { ...mark, item: undefined },
    r3,
  );

/**
 * Changes worth a cloud or a strike: words, and closed boxes (a panel, a rack
 * row). A table's frame or rule that grew with its column is not one: it holds
 * no item of its own (page-mark-groups.ts files it under the column's lines).
 */
const telling = (mark: PageMark) =>
  mark.k === "text" ? mark.text.trim() !== "" : !mark.item.endsWith(":lines") && (mark.k === "rect" || mark.k === "ellipse" || ((mark.k === "poly" || mark.k === "curve") && mark.closed));

/** A box at the same corner in both drawings only changed size (a header row that widened): not a change to cloud. */
function resized(a: readonly PageMark[], b: readonly PageMark[]): (mark: PageMark) => boolean {
  const corner = (m: PageMark) => (m.k === "rect" ? `${Math.round(m.x * 100)}|${Math.round(m.y * 100)}` : "");
  const other = new Set(b.map(corner).filter(Boolean));
  return (mark) => mark.k !== "rect" || !other.has(corner(mark));
}

function markMissing(a: readonly PageMark[], b: readonly PageMark[]): PageMark[] {
  const left = new Map<string, number>();
  for (const mark of b) left.set(printed(mark), (left.get(printed(mark)) ?? 0) + 1);
  return a.filter((mark) => {
    const key = printed(mark);
    const n = left.get(key) ?? 0;
    if (n === 0) return true;
    left.set(key, n - 1);
    return false;
  });
}

/**
 * What a mark says, wherever it sits: the words and their type, or a box's size. A row added
 * above the Drawing List's Revision Log moves the log down; nothing in it changed, so it is not
 * struck (UI audit 13, Left 4). Two marks that say the same in both drawings pair off.
 */
function content(mark: PageMark): string {
  const shape =
    mark.k === "poly"
      ? { ...mark, pts: mark.pts.map((p) => ({ xIn: p.xIn - mark.pts[0]!.xIn, yIn: p.yIn - mark.pts[0]!.yIn })) }
      : mark.k === "ellipse"
        ? { ...mark, cx: undefined, cy: undefined }
        : mark.k === "text" || mark.k === "rect"
          ? { ...mark, x: undefined, y: undefined }
          : mark;
  return JSON.stringify({ ...shape, item: undefined, ...(mark.k === "image" ? { bytesBase64: undefined } : {}) }, r3);
}

/** Marks that keep what they say through a move: words, boxes, a closed outline (a revision triangle). */
const movable = (mark: PageMark) => mark.k === "text" || mark.k === "rect" || mark.k === "ellipse" || (mark.k === "poly" && mark.pts.length > 0);

/** Only a straight move: the marks of `a` with no twin of the same content left in `b`, and the same for `b`. */
function unmoved(a: readonly PageMark[], b: readonly PageMark[]): [PageMark[], PageMark[]] {
  const left = new Map<string, number>();
  for (const mark of b) if (movable(mark)) left.set(content(mark), (left.get(content(mark)) ?? 0) + 1);
  const paired = new Map<string, number>();
  const keepA = a.filter((mark) => {
    if (!movable(mark)) return true;
    const key = content(mark);
    const n = left.get(key) ?? 0;
    if (n === 0) return true;
    left.set(key, n - 1);
    paired.set(key, (paired.get(key) ?? 0) + 1);
    return false;
  });
  const keepB = b.filter((mark) => {
    const key = content(mark);
    const n = paired.get(key) ?? 0;
    if (n === 0) return true;
    paired.set(key, n - 1);
    return false;
  });
  return [keepA, keepB];
}

/** What changed on a locked page since he locked it, as marks. Empty for a live page or one with no mark form. */
export function markDiff(document: PlotDocument, sheet: Sheet): MarkDiff {
  if (!isLocked(sheet) || !hasMarks(sheet)) return { added: [], gone: [] };
  const locked = pageMarks(document, sheet);
  const live = pageMarks(document, livePage(sheet));
  const [added, gone] = unmoved(markMissing(live, locked).filter(telling), markMissing(locked, live).filter(telling));
  return { added: added.filter(resized(added, gone)), gone: gone.filter(resized(gone, added)) };
}

function clouds(kind: PageChange["kind"], marks: readonly PageMark[]): PageChange[] {
  const boxes = new Map<string, { box: Box; words: string }>();
  for (const mark of marks) {
    const b = markBounds(mark);
    const was = boxes.get(mark.item);
    const box = was ? { x0: Math.min(was.box.x0, b.x0), y0: Math.min(was.box.y0, b.y0), x1: Math.max(was.box.x1, b.x1), y1: Math.max(was.box.y1, b.y1) } : b;
    boxes.set(mark.item, { box, words: was?.words || (mark.k === "text" ? mark.text : "") });
  }
  return [...boxes].map(([item, { box, words }]) => ({ kind, item, words, x: box.x0 - PAD, y: box.y0 - PAD, w: box.x1 - box.x0 + PAD * 2, h: box.y1 - box.y0 + PAD * 2 }));
}

/** The clouds Compare draws on a locked page: per riser group on a riser, per item (a box, a table row) elsewhere. */
export function pageChanges(document: PlotDocument, sheet: Sheet): PageChange[] {
  if (isRiserSheet(sheet)) return riserChanges(document, sheet);
  const diff = markDiff(document, sheet);
  const added = clouds("new", diff.added);
  const spot = (change: PageChange) => `${Math.round(change.x * 10)}|${Math.round(change.y * 10)}`;
  const taken = new Set(added.map(spot));
  // A row whose words changed has a new and a gone cloud in one place: the new one says it.
  return [...added, ...clouds("gone", diff.gone).filter((change) => !taken.has(spot(change)))];
}
