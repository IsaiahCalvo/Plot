import { MIN_NOTES_HEIGHT_IN, MIN_NOTES_WIDTH_IN } from "./notes.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { sheetViewports, snapFrame, VIEW_GRID_IN, VIEW_SNAP_IN, type FrameSnap, type PaperRect } from "./viewports.ts";

/**
 * Where a dragged Note: box snaps, as the other things on a Sheet do
 * (viewports.ts `snapFrame`): the drawing area's edges (the frame line and the
 * title block's side), a quarter-inch margin inside them, and the edges and
 * middles of the views and the placed schedule. Alt drags free (the caller).
 */

/** The quarter inch Plot keeps between the notes and the frame line when it places them. */
export const NOTES_MARGIN_IN = 0.25;

export type Guide = { readonly axis: "x" | "y"; readonly at: number };
type Edge = "l" | "r" | "t" | "b";

export function notesSnapTargets(sheet: Sheet): PaperRect[] {
  const area = viewportBoxInches(sheet);
  const m = NOTES_MARGIN_IN;
  const out: PaperRect[] = [
    { xIn: area.x, yIn: area.y, widthIn: area.w, heightIn: area.h },
    { xIn: area.x + m, yIn: area.y + m, widthIn: area.w - m * 2, heightIn: area.h - m * 2 },
  ];
  for (const vp of sheetViewports(sheet)) if (vp.kind !== "main") out.push(vp.frame);
  for (const view of sheet.views) out.push(view);
  if (sheet.sheetTable) out.push(sheet.sheetTable);
  return out;
}

/** Keep a box whole inside the drawing area, never smaller than a Notes frame can be. */
export function clampNotesBox(sheet: Sheet, box: PaperRect): PaperRect {
  const area = viewportBoxInches(sheet);
  const widthIn = Math.min(Math.max(box.widthIn, MIN_NOTES_WIDTH_IN), area.w);
  const heightIn = Math.min(Math.max(box.heightIn, MIN_NOTES_HEIGHT_IN), area.h);
  const xIn = Math.min(Math.max(box.xIn, area.x), area.x + area.w - widthIn);
  const yIn = Math.min(Math.max(box.yIn, area.y), area.y + area.h - heightIn);
  return { xIn, yIn, widthIn, heightIn };
}

/** A moved box, snapped by its near edge, middle or far edge, then kept inside. */
export function snapNotesMove(sheet: Sheet, box: PaperRect, snap: FrameSnap = { tolIn: VIEW_SNAP_IN, gridIn: VIEW_GRID_IN }): { box: PaperRect; guides: Guide[] } {
  const snapped = snapFrame(box, notesSnapTargets(sheet), "move", snap);
  return { box: clampNotesBox(sheet, snapped.frame), guides: snapped.guides };
}

/** The sides a handle drags: a corner two, an edge one. Ids are handles.ts's. */
export function sidesOf(handle: string): Edge[] {
  const map: Record<string, Edge[]> = { tl: ["t", "l"], tr: ["t", "r"], br: ["b", "r"], bl: ["b", "l"], mt: ["t"], mb: ["b"], ml: ["l"], mr: ["r"] };
  return map[handle] ?? ["b", "r"];
}

/**
 * A box resized by one handle: only the sides it drags move, each snapped to
 * the nearest target line within VIEW_SNAP_IN, and the far sides stay put.
 */
export function snapNotesResize(sheet: Sheet, box: PaperRect, handle: string, snap: FrameSnap = { tolIn: VIEW_SNAP_IN, gridIn: VIEW_GRID_IN }): { box: PaperRect; guides: Guide[] } {
  const targets = notesSnapTargets(sheet);
  const xs = targets.flatMap((t) => [t.xIn, t.xIn + t.widthIn / 2, t.xIn + t.widthIn]);
  const ys = targets.flatMap((t) => [t.yIn, t.yIn + t.heightIn / 2, t.yIn + t.heightIn]);
  let l = box.xIn;
  let r = box.xIn + box.widthIn;
  let t = box.yIn;
  let b = box.yIn + box.heightIn;
  const guides: Guide[] = [];
  const near = (value: number, lines: number[], axis: "x" | "y"): number => {
    let best: number | null = null;
    for (const at of lines) if (Math.abs(at - value) <= snap.tolIn && (best === null || Math.abs(at - value) < Math.abs(best - value))) best = at;
    if (best === null) return value;
    guides.push({ axis, at: best });
    return best;
  };
  for (const side of sidesOf(handle)) {
    if (side === "l") l = near(l, xs, "x");
    if (side === "r") r = near(r, xs, "x");
    if (side === "t") t = near(t, ys, "y");
    if (side === "b") b = near(b, ys, "y");
  }
  const area = viewportBoxInches(sheet);
  // The far side holds: a too-small box grows away from it, and the drawing area bounds the moving side.
  const sides = sidesOf(handle);
  l = Math.max(area.x, l);
  t = Math.max(area.y, t);
  r = Math.min(area.x + area.w, r);
  b = Math.min(area.y + area.h, b);
  if (r - l < MIN_NOTES_WIDTH_IN) sides.includes("l") ? (l = r - MIN_NOTES_WIDTH_IN) : (r = l + MIN_NOTES_WIDTH_IN);
  if (b - t < MIN_NOTES_HEIGHT_IN) sides.includes("t") ? (t = b - MIN_NOTES_HEIGHT_IN) : (b = t + MIN_NOTES_HEIGHT_IN);
  return { box: clampNotesBox(sheet, { xIn: l, yIn: t, widthIn: r - l, heightIn: b - t }), guides };
}
