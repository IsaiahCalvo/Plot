import { distance, normalizeAngle, pointOnCircle, sweepCcw, type Point } from "./geom.ts";
import { bulgesOf, polylineLength } from "./polyline-arcs.ts";
import type { Shape, ShapeGeom } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { requireShape } from "./edit-shared.ts";

/**
 * AutoCAD's LENGTHEN (LEN), Autodesk Help "LENGTHEN (Command)": "Changes the length of objects and
 * the included angle of arcs", at "the endpoint that is closest to the selection point".
 * Delta adds (or, below 0, takes off) a length; Percent sets the length "by a specified
 * percentage of its total length"; Total sets the whole length. "LENGTHEN does not affect closed
 * objects." Lines, Arrows, open Polylines (their end segment) and Arcs (along the curve).
 */
export type LengthenMode = "delta" | "percent" | "total";

const MIN_IN = 1e-3;

/** The length LENGTHEN reports on a pick, or null for a Shape it cannot change. */
export function lengthOf(geom: ShapeGeom): number | null {
  if ((geom.kind === "line" || geom.kind === "arrow") && geom.mid === null) return distance(geom.a, geom.b);
  if (geom.kind === "polyline" && !geom.closed && geom.points.length >= 2) return polylineLength(geom);
  if (geom.kind === "arc") return geom.r * sweepCcw(geom.startRad, geom.endRad);
  return null;
}

function newLength(length: number, mode: LengthenMode, value: number): number {
  const next = mode === "delta" ? length + value : mode === "percent" ? (length * value) / 100 : value;
  if (!Number.isFinite(next) || next < MIN_IN) throw new Error("That would leave nothing of it. Pick a smaller change.");
  return next;
}

/** `tip` moved along the line from `back` so the segment gains `grow` (negative shortens). */
function along(back: Point, tip: Point, grow: number): Point {
  const len = distance(back, tip);
  const scale = (len + grow) / len;
  return { xIn: back.xIn + (tip.xIn - back.xIn) * scale, yIn: back.yIn + (tip.yIn - back.yIn) * scale };
}

export function lengthenedGeom(shape: Shape, click: Point, mode: LengthenMode, value: number): ShapeGeom {
  const geom = shape.geom;
  if ((geom.kind === "line" || geom.kind === "arrow") && geom.mid === null) {
    const length = distance(geom.a, geom.b);
    const grow = newLength(length, mode, value) - length;
    const atB = distance(click, geom.b) <= distance(click, geom.a);
    return atB ? { ...geom, b: along(geom.a, geom.b, grow) } : { ...geom, a: along(geom.b, geom.a, grow) };
  }
  if (geom.kind === "polyline" && !geom.closed && geom.points.length >= 2) {
    const total = lengthOf(geom)!;
    const grow = newLength(total, mode, value) - total;
    const points = [...geom.points];
    const n = points.length;
    const atLast = distance(click, points[n - 1]!) <= distance(click, points[0]!);
    const [tipAt, backAt] = atLast ? [n - 1, n - 2] : [0, 1];
    if ((bulgesOf(geom)?.[Math.min(tipAt, backAt)] ?? 0) !== 0) throw new Error("Lengthen works on a straight end. This end of the Polyline is an arc.");
    const end = distance(points[backAt]!, points[tipAt]!);
    if (end + grow < MIN_IN) throw new Error("That takes off more than the end segment. Pick a smaller change.");
    points[tipAt] = along(points[backAt]!, points[tipAt]!, grow);
    return { ...geom, points };
  }
  if (geom.kind === "arc") {
    const sweep = sweepCcw(geom.startRad, geom.endRad);
    const next = newLength(geom.r * sweep, mode, value) / geom.r;
    if (next >= Math.PI * 2 - 1e-6) throw new Error("That would close the Arc into a Circle. Pick a smaller change.");
    const start = pointOnCircle(geom.cx, geom.cy, geom.r, geom.startRad);
    const end = pointOnCircle(geom.cx, geom.cy, geom.r, geom.endRad);
    const atEnd = distance(click, end) <= distance(click, start);
    return atEnd ? { ...geom, endRad: normalizeAngle(geom.startRad + next) } : { ...geom, startRad: normalizeAngle(geom.endRad - next) };
  }
  if (geom.kind === "line" || geom.kind === "arrow") throw new Error("Straighten that bent Line before you lengthen it");
  if (geom.kind === "polyline" || geom.kind === "rectangle" || geom.kind === "circle") throw new Error("Lengthen leaves closed Annotations alone");
  throw new Error("Lengthen works on a Line, an Arrow, an open Polyline, or an Arc");
}

export function lengthenShapeOn(sheet: Sheet, input: { shapeId: string; point: Point; mode: LengthenMode; value: number }): Sheet {
  const shape = requireShape(sheet, input.shapeId);
  const geom = lengthenedGeom(shape, input.point, input.mode, input.value);
  return { ...sheet, shapes: sheet.shapes.map((item) => (item.id === shape.id ? { ...item, geom } : item)) };
}
