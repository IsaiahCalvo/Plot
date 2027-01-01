import type { Box } from "../document/shapes.ts";
import { resizeArrowCursor } from "./arrow-cursor.ts";
import { handleAxesOf, type HandleId } from "./handles.ts";

/**
 * What a grabbed handle does to the box: which point holds still, which axes
 * move, what the cursor says, and how Shift locks the ratio. Spec 5.5 and 5.6.
 */

/** Spec 5.5 -- nothing may collapse to nothing. */
export const MIN_SCALE = 0.05;

const RESIZE_CURSORS = [
  "nwse-resize",
  "ns-resize",
  "nesw-resize",
  "ew-resize",
  "nwse-resize",
  "ns-resize",
  "nesw-resize",
  "ew-resize",
] as const;

const CURSOR_INDEX: Partial<Record<HandleId, number>> = { tl: 0, mt: 1, tr: 2, mr: 3, br: 4, mb: 5, bl: 6, ml: 7 };

/** The way each grabber pulls, in degrees clockwise from straight right. */
const PULL_DEG: Partial<Record<HandleId, number>> = { mr: 0, br: 45, mb: 90, bl: 135, ml: 180, tl: 225, mt: 270, tr: 315 };

/**
 * Survey's cursors (handleCursors.js): a double arrow at the exact angle the grabber pulls on a
 * resize grabber, and the pointing hand on the rotate handle. The value holds double quotes:
 * escape it inside a style attribute.
 */
export function cursorForHandle(id: HandleId, angleDeg = 0): string {
  if (id === "mtr") {
    return "pointer";
  }
  const base = CURSOR_INDEX[id];
  if (base === undefined) {
    return "move";
  }
  const offset = Math.round((((angleDeg % 360) + 360) % 360) / 45) % 8;
  return resizeArrowCursor(PULL_DEG[id]! + angleDeg, RESIZE_CURSORS[(base + offset) % 8]!);
}

/** The corner or edge midpoint a handle sits on, in inches. */
export function cornerOf(id: HandleId, box: Box): { xIn: number; yIn: number } {
  const x0 = box.xIn;
  const y0 = box.yIn;
  const x1 = box.xIn + box.widthIn;
  const y1 = box.yIn + box.heightIn;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const map: Partial<Record<HandleId, { xIn: number; yIn: number }>> = {
    tl: { xIn: x0, yIn: y0 },
    tr: { xIn: x1, yIn: y0 },
    br: { xIn: x1, yIn: y1 },
    bl: { xIn: x0, yIn: y1 },
    mt: { xIn: cx, yIn: y0 },
    mb: { xIn: cx, yIn: y1 },
    ml: { xIn: x0, yIn: cy },
    mr: { xIn: x1, yIn: cy },
  };
  return map[id] ?? { xIn: cx, yIn: cy };
}

/** The point a resize drag holds still: opposite the handle grabbed. */
export function resizeAnchor(id: HandleId, box: Box): { xIn: number; yIn: number } {
  const x0 = box.xIn;
  const y0 = box.yIn;
  const x1 = box.xIn + box.widthIn;
  const y1 = box.yIn + box.heightIn;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const map: Partial<Record<HandleId, { xIn: number; yIn: number }>> = {
    tl: { xIn: x1, yIn: y1 },
    tr: { xIn: x0, yIn: y1 },
    br: { xIn: x0, yIn: y0 },
    bl: { xIn: x1, yIn: y0 },
    mt: { xIn: cx, yIn: y1 },
    mb: { xIn: cx, yIn: y0 },
    ml: { xIn: x1, yIn: cy },
    mr: { xIn: x0, yIn: cy },
  };
  return map[id] ?? { xIn: cx, yIn: cy };
}

/**
 * The scale a resize drag asks for. Shift averages the two magnitudes while
 * preserving each axis's sign, so a diagonal drag through the anchor flips only
 * the axis that crossed. Spec 5.5.
 */
export function resizeScale(input: {
  handle: HandleId;
  box: Box;
  pointer: { xIn: number; yIn: number };
  shiftKey?: boolean;
}): { scaleX: number; scaleY: number } {
  const axes = handleAxesOf(input.handle);
  const anchor = resizeAnchor(input.handle, input.box);
  const grabbed = cornerOf(input.handle, input.box);
  const spanX = grabbed.xIn - anchor.xIn;
  const spanY = grabbed.yIn - anchor.yIn;
  let scaleX = axes.x && Math.abs(spanX) > 1e-9 ? (input.pointer.xIn - anchor.xIn) / spanX : 1;
  let scaleY = axes.y && Math.abs(spanY) > 1e-9 ? (input.pointer.yIn - anchor.yIn) / spanY : 1;
  if (!Number.isFinite(scaleX)) {
    scaleX = 1;
  }
  if (!Number.isFinite(scaleY)) {
    scaleY = 1;
  }
  if (input.shiftKey === true && axes.x && axes.y) {
    const average = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
    scaleX = (scaleX < 0 ? -1 : 1) * average;
    scaleY = (scaleY < 0 ? -1 : 1) * average;
  }
  return { scaleX: floorScale(scaleX), scaleY: floorScale(scaleY) };
}

function floorScale(scale: number): number {
  const sign = scale < 0 ? -1 : 1;
  return sign * Math.max(MIN_SCALE, Math.abs(scale));
}

/** The box a resize drag produces, anchored and floored. Spec 5.5. */
export function resizedBox(input: {
  handle: HandleId;
  box: Box;
  pointer: { xIn: number; yIn: number };
  shiftKey?: boolean;
}): Box {
  const anchor = resizeAnchor(input.handle, input.box);
  const { scaleX, scaleY } = resizeScale(input);
  const mapped = [
    { xIn: input.box.xIn, yIn: input.box.yIn },
    { xIn: input.box.xIn + input.box.widthIn, yIn: input.box.yIn + input.box.heightIn },
  ].map((point) => ({
    xIn: anchor.xIn + (point.xIn - anchor.xIn) * scaleX,
    yIn: anchor.yIn + (point.yIn - anchor.yIn) * scaleY,
  }));
  return {
    xIn: Math.min(mapped[0]!.xIn, mapped[1]!.xIn),
    yIn: Math.min(mapped[0]!.yIn, mapped[1]!.yIn),
    widthIn: Math.abs(mapped[1]!.xIn - mapped[0]!.xIn),
    heightIn: Math.abs(mapped[1]!.yIn - mapped[0]!.yIn),
  };
}
