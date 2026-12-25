import { distance, normalizeAngle, pointOnCircle, sweepCcw, type Point } from "./geom.ts";
import { bulgesOf } from "./polyline-arcs.ts";
import type { Shape, ShapeGeom } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { circleHitAngles, rayHits, requireShape } from "./edit-shared.ts";

/**
 * Rayon's Extend (`TX`): click near an end of a Line, an Arrow, an open
 * Polyline, or an Arc, and that end grows until it meets the nearest other
 * Shape. The end nearest the click is the one that moves, the AutoCAD rule.
 */

function boundaries(sheet: Sheet, shapeId: string): ShapeGeom[] {
  return sheet.shapes.filter((shape) => shape.id !== shapeId).map((shape) => shape.geom);
}

function unit(from: Point, to: Point): { x: number; y: number } | null {
  const len = distance(from, to);
  return len < 1e-9 ? null : { x: (to.xIn - from.xIn) / len, y: (to.yIn - from.yIn) / len };
}

/** How far the end at `tip`, coming from `back`, can travel before it meets a boundary. */
function reach(tip: Point, back: Point, others: readonly ShapeGeom[]): Point | null {
  const dir = unit(back, tip);
  if (!dir) {
    return null;
  }
  let best = Number.POSITIVE_INFINITY;
  for (const other of others) {
    for (const t of rayHits(tip, dir, other)) {
      best = Math.min(best, t);
    }
  }
  return Number.isFinite(best) ? { xIn: tip.xIn + dir.x * best, yIn: tip.yIn + dir.y * best } : null;
}

function extendArc(geom: Extract<ShapeGeom, { kind: "arc" }>, click: Point, others: readonly ShapeGeom[]): ShapeGeom | null {
  const start = pointOnCircle(geom.cx, geom.cy, geom.r, geom.startRad);
  const end = pointOnCircle(geom.cx, geom.cy, geom.r, geom.endRad);
  const atEnd = distance(click, end) <= distance(click, start);
  const room = Math.PI * 2 - sweepCcw(geom.startRad, geom.endRad);
  let best = Number.POSITIVE_INFINITY;
  for (const other of others) {
    for (const angle of circleHitAngles(geom.cx, geom.cy, geom.r, other)) {
      const delta = atEnd ? normalizeAngle(angle - geom.endRad) : normalizeAngle(geom.startRad - angle);
      if (delta > 1e-6 && delta < room - 1e-6) {
        best = Math.min(best, delta);
      }
    }
  }
  if (!Number.isFinite(best)) {
    return null;
  }
  return atEnd
    ? { ...geom, endRad: normalizeAngle(geom.endRad + best) }
    : { ...geom, startRad: normalizeAngle(geom.startRad - best) };
}

/** The extended geometry, or null when nothing lies ahead of that end. Throws for kinds Extend cannot grow. */
export function extendedGeom(shape: Shape, click: Point, others: readonly ShapeGeom[]): ShapeGeom | null {
  const geom = shape.geom;
  if ((geom.kind === "line" || geom.kind === "arrow") && geom.mid === null) {
    const atB = distance(click, geom.b) <= distance(click, geom.a);
    const hit = atB ? reach(geom.b, geom.a, others) : reach(geom.a, geom.b, others);
    if (!hit) return null;
    return atB ? { ...geom, b: hit } : { ...geom, a: hit };
  }
  if (geom.kind === "polyline" && !geom.closed && geom.points.length >= 2) {
    const points = [...geom.points];
    const first = points[0]!;
    const last = points[points.length - 1]!;
    const atLast = distance(click, last) <= distance(click, first);
    // An arc end would need the arc carried on round; Extend leaves it as it is.
    if ((bulgesOf(geom)?.[atLast ? points.length - 2 : 0] ?? 0) !== 0) return null;
    const hit = atLast ? reach(last, points[points.length - 2]!, others) : reach(first, points[1]!, others);
    if (!hit) return null;
    if (atLast) points[points.length - 1] = hit;
    else points[0] = hit;
    return { ...geom, points };
  }
  if (geom.kind === "arc") {
    return extendArc(geom, click, others);
  }
  if (geom.kind === "line" || geom.kind === "arrow") {
    throw new Error("Straighten that bent Line before you extend it");
  }
  throw new Error("Extend works on a Line, an Arrow, an open Polyline, or an Arc");
}

export function extendShapeOn(sheet: Sheet, input: { shapeId: string; point: Point }): Sheet {
  const shape = requireShape(sheet, input.shapeId);
  const geom = extendedGeom(shape, input.point, boundaries(sheet, shape.id));
  if (!geom) {
    throw new Error("Nothing to extend to. Extend stops at another Annotation.");
  }
  return { ...sheet, shapes: sheet.shapes.map((item) => (item.id === shape.id ? { ...item, geom } : item)) };
}
