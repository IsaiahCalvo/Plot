import type { EditVerb } from "../document/edit-verbs.ts";
import { fromBase } from "./snap-override.ts";
import type { EditPicks } from "../document/edit-shared.ts";
import {
  arrayPlacements,
  polarPlacements,
  reflection,
  rotation,
  scaling,
  translation,
  type Placement,
} from "../document/edit-transform.ts";
import { gridPlacements, gridRefusal } from "../document/edit-grid-array.ts";
import { deviceBox, geomBox } from "../document/shapes.ts";
import { splitStretch, stretching } from "../document/edit-stretch.ts";
import type { Point } from "../document/geom.ts";
import type { PickItem } from "../document/select.ts";
import { parseTypedLength, parseTypedPoint } from "./canvas-feedback.ts";
import type { EditTool } from "./edit-spec.ts";
import { editSession, modeOf, numberArg, rawArg } from "./edit-state.ts";
import { typedOnGuide } from "./tracking-ui.ts";

/**
 * Turns the running command into numbers: where the cursor or the typed
 * values put the pick, as a preview placement and as the one document verb
 * the commit sends. Typed values win over the cursor, as in Rayon.
 */

/** Page bearing in degrees, counter-clockwise from east with y up. */
export function bearing(from: Point, to: Point): number {
  return (Math.atan2(-(to.yIn - from.yIn), to.xIn - from.xIn) * 180) / Math.PI;
}

function pointsBox(points: readonly Point[]): { xIn: number; yIn: number; widthIn: number; heightIn: number } {
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return { xIn: x0, yIn: y0, widthIn: Math.max(...xs) - x0, heightIn: Math.max(...ys) - y0 };
}

export function middleOf(picks: EditPicks): Point {
  const boxes = [
    ...picks.shapes.map((shape) => geomBox(shape.geom)),
    ...picks.devices.flatMap((device) => (device.placement.kind === "placed" ? [deviceBox(device.placement)] : [])),
    ...(picks.pathways ?? []).map((pathway) => pointsBox(pathway.points)),
  ];
  if (boxes.length === 0) return { xIn: 0, yIn: 0 };
  const x0 = Math.min(...boxes.map((b) => b.xIn));
  const y0 = Math.min(...boxes.map((b) => b.yIn));
  const x1 = Math.max(...boxes.map((b) => b.xIn + b.widthIn));
  const y1 = Math.max(...boxes.map((b) => b.yIn + b.heightIn));
  return { xIn: (x0 + x1) / 2, yIn: (y0 + y1) / 2 };
}

/** Within this many degrees of a right angle, a pointed direction is that right angle (Rayon's ortho pull). */
const SQUARE_PULL_DEG = 7.5;

function squareUp(deg: number): number {
  const right = Math.round(deg / 90) * 90;
  return Math.abs(deg - right) <= SQUARE_PULL_DEG ? right : deg;
}

/** Where the second point lands: a typed distance and angle, else the cursor. */
export function targetPoint(base: Point, cursor: Point | null, scale: number | null, aim: Point | null = cursor): Point | null {
  // A typed point (x,y  @x,y  distance<angle) runs from the base point, as AutoCAD's Dynamic Input reads a second point.
  if (/[,<@#]/.test(rawArg("distance"))) {
    const typed = parseTypedPoint(rawArg("distance"), scale);
    // After FROM, the offset runs from its base point instead.
    const origin = fromBase() ?? base;
    return typed?.kind === "relative" ? { xIn: origin.xIn + typed.dx, yIn: origin.yIn - typed.dy } : null;
  }
  const typedDistance = parseTypedLength(rawArg("distance"), scale);
  const typedAngle = rawArg("angle") === "" ? null : Number(rawArg("angle"));
  // After FROM, a bare distance runs from its base point toward the pointer (Autodesk: the offset is
  // "a relative coordinate or direct distance").
  const from = typedDistance !== null ? fromBase() : null;
  const origin = from ?? base;
  // On a tracking guide, the distance runs along it (AutoCAD's direct distance entry).
  const onGuide = !from && typedDistance !== null && typedAngle === null ? typedOnGuide(typedDistance) : null;
  if (onGuide) return onGuide;
  const angle = typedAngle !== null && Number.isFinite(typedAngle) ? typedAngle : aim ? squareUp(bearing(origin, aim)) : 0;
  const rad = (angle * Math.PI) / 180;
  const along = typedDistance ?? (typedAngle !== null && cursor ? Math.hypot(cursor.xIn - origin.xIn, cursor.yIn - origin.yIn) : null);
  if (along === null) return cursor;
  return { xIn: origin.xIn + Math.cos(rad) * along, yIn: origin.yIn - Math.sin(rad) * along };
}

/** A grip mode leaving copies: C turned it on, or Ctrl is down on this click. */
function gripCopying(): boolean {
  const s = editSession();
  return s?.grip === true && (s.gripCopy === true || s.ctrl === true);
}

type Plan = { placements: Placement[]; verb: EditVerb; ghosts?: { picks: EditPicks; placement: Placement }[] } | null;

/** The plan for a pick tool once its base point is down. Null while it cannot be read. */
export function planFor(input: {
  tool: EditTool;
  items: readonly PickItem[];
  picks: EditPicks;
  base: Point;
  cursor: Point | null;
  scale: number | null;
  /** True on Enter / Done commit: empty numeric pills like Scale's Factor accept their advertised fallback. */
  useFallback?: boolean;
}): Plan {
  const { tool, items, base } = input;
  if (tool === "polar") {
    const count = numberArg("count");
    const fillDeg = numberArg("fill");
    const turnItems = modeOf("polar") !== "upright";
    try {
      // Rayon's angle runs up the page; the model turns clockwise, so it flips.
      const placements = polarPlacements(base, count, -fillDeg, turnItems);
      return { placements, verb: { verb: "polar", items, center: base, count, fillDeg: -fillDeg, turnItems } };
    } catch {
      return null;
    }
  }
  if (tool === "rotate") {
    const typed = rawArg("angle");
    const deg = typed !== "" ? Number(typed) : input.cursor ? bearing(base, input.cursor) : NaN;
    if (!Number.isFinite(deg)) return null;
    return { placements: [rotation(-deg, base)], verb: { verb: "rotate", items, deg: -deg, center: base, ...(gripCopying() ? { copy: true } : {}) } };
  }
  if (tool === "scale") {
    const typed = rawArg("factor");
    const reference = Math.hypot(middleOf(input.picks).xIn - base.xIn, middleOf(input.picks).yIn - base.yIn);
    const cursorDist = input.cursor ? Math.hypot(input.cursor.xIn - base.xIn, input.cursor.yIn - base.yIn) : 0;
    const cursorRatio = input.cursor && reference > 1e-3 && cursorDist > 1e-3 ? cursorDist / reference : NaN;
    const ratio =
      typed !== ""
        ? Number(typed)
        : input.useFallback
          ? numberArg("factor")
          : Number.isFinite(cursorRatio)
            ? cursorRatio
            : NaN;
    if (!(ratio > 0) || !Number.isFinite(ratio)) return null;
    return { placements: [scaling(ratio, base)], verb: { verb: "scale", items, ratio, origin: base, ...(gripCopying() ? { copy: true } : {}) } };
  }
  // A typed distance runs the way the pointer really points, not toward a point it snapped to.
  const to = tool === "mirror" ? input.cursor : targetPoint(base, input.cursor, input.scale, editSession()?.aim ?? input.cursor);
  if (!to) return null;
  const dx = to.xIn - base.xIn;
  const dy = to.yIn - base.yIn;
  if (tool === "mirror") {
    if (Math.hypot(dx, dy) < 1e-3) return null;
    // Mirror from a grip leaves no original behind, as AutoCAD's grip Mirror does unless Ctrl copies.
    const copy = editSession()?.grip ? gripCopying() : modeOf("mirror") !== "move";
    return { placements: [reflection(base, to)], verb: { verb: "mirror", items, a: base, b: to, copy } };
  }
  if (tool === "array" && Math.round(numberArg("rows")) !== 1) {
    return gridPlan(input);
  }
  if (tool === "array") {
    const count = Math.round(numberArg("count"));
    if (!(count >= 2) || count > 100) return null;
    const split = modeOf("array") === "distribute" ? count - 1 : 1;
    const step = { dx: dx / split, dy: dy / split };
    return { placements: arrayPlacements(step.dx, step.dy, count), verb: { verb: "array", items, dxIn: step.dx, dyIn: step.dy, count } };
  }
  if (tool === "stretch") {
    const s = editSession();
    const window = s?.window ?? null;
    const whole = (s?.whole ?? []).filter((one) => items.some((item) => item.kind === one.kind && item.id === one.id));
    const split = splitStretch(input.picks, whole, window);
    // Two ghosts: the pieces that move whole, and the ones whose inside points stretch.
    return {
      placements: [translation(dx, dy)],
      ghosts: [{ picks: split.whole, placement: translation(dx, dy) }, ...(window ? [{ picks: split.stretched, placement: stretching(window, dx, dy) }] : [])],
      verb: { verb: "stretch", items, window, whole, dxIn: dx, dyIn: dy, ...(gripCopying() ? { copy: true } : {}) },
    };
  }
  if (tool === "move" || tool === "copy") {
    return { placements: [translation(dx, dy)], verb: { verb: tool === "move" && gripCopying() ? "copy" : tool, items, dxIn: dx, dyIn: dy } };
  }
  return null;
}

/** Why the Array's Columns, Rows or Row gap can't be read, or null. Rows 1 is the straight Array's own check. */
export function arrayRefusal(scale: number | null): string | null {
  const rows = Math.round(numberArg("rows"));
  if (rows === 1) return null;
  const cols = Math.round(numberArg("count"));
  if (!Number.isFinite(rows) || !Number.isFinite(cols)) return "Type whole numbers for Columns and Rows";
  const size = gridRefusal(cols, rows);
  if (size) return size;
  const gap = rawArg("rowgap");
  const len = gap === "" ? null : parseTypedLength(gap, scale);
  if (gap !== "" && (len === null || !(len > 0))) return "Type a row gap above 0, like 20'";
  return null;
}

/**
 * ARRAYRECT: Columns along the Angle (0, across the page, unless typed) and
 * Rows square to it, down the page. Blank gaps come from the pointer, as
 * AutoCAD's Unit cell: the corner of the next cell, or in Distribute the far
 * corner of the grid. One typed gap with the other blank makes a square grid.
 * Which side of the base the grid grows to follows the pointer.
 */
function gridPlan(input: { items: readonly PickItem[]; base: Point; cursor: Point | null; scale: number | null }): Plan {
  const { items, base, scale } = input;
  if (arrayRefusal(scale)) return null;
  const cols = Math.round(numberArg("count"));
  const rows = Math.round(numberArg("rows"));
  const angleRaw = rawArg("angle");
  const deg = angleRaw === "" ? 0 : Number(angleRaw);
  if (!Number.isFinite(deg)) return null;
  const typedPoint = /[,<@#]/.test(rawArg("distance"));
  const pointer = typedPoint ? targetPoint(base, input.cursor, scale, null) : input.cursor;
  const colTyped = typedPoint ? null : parseTypedLength(rawArg("distance"), scale);
  const rowTyped = parseTypedLength(rawArg("rowgap"), scale);
  const rad = (deg * Math.PI) / 180;
  const u = { x: Math.cos(rad), y: -Math.sin(rad) };
  const v = { x: Math.sin(rad), y: Math.cos(rad) };
  const dx = pointer ? pointer.xIn - base.xIn : 0;
  const dy = pointer ? pointer.yIn - base.yIn : 0;
  const along = dx * u.x + dy * u.y;
  const down = dx * v.x + dy * v.y;
  const spread = modeOf("array") === "distribute";
  const colSplit = spread ? Math.max(1, cols - 1) : 1;
  const rowSplit = spread ? Math.max(1, rows - 1) : 1;
  const free = colTyped === null && rowTyped === null;
  const colGap = (free ? Math.abs(along) : (colTyped ?? rowTyped!)) / colSplit;
  const rowGap = (free ? Math.abs(down) : (rowTyped ?? colTyped!)) / rowSplit;
  if ((cols > 1 && colGap < 1e-3) || (rows > 1 && rowGap < 1e-3)) return null;
  const sx = along < 0 ? -1 : 1;
  const sy = down < 0 ? -1 : 1;
  const col = { dxIn: u.x * sx * colGap, dyIn: u.y * sx * colGap };
  const row = { dxIn: v.x * sy * rowGap, dyIn: v.y * sy * rowGap };
  return {
    placements: gridPlacements(col, cols, row, rows),
    verb: { verb: "array", items, dxIn: col.dxIn, dyIn: col.dyIn, count: cols, rows, rowDxIn: row.dxIn, rowDyIn: row.dyIn },
  };
}
