import { distance, samePoint, type Point } from "./geom.ts";
import { rectCorners, type Shape, type ShapeGeom } from "./shapes.ts";
import { bulgeArc, hasArcs, polylinePath, polySegments } from "./polyline-arcs.ts";
import { ellipseRing, isEllipse } from "./ellipse.ts";
import { fitCubics, flattenCubics, polylineLength } from "./ink.ts";
import type { Sheet } from "./sheet.ts";
import { newShapeId, requireShape } from "./edit-shared.ts";

/**
 * A straight-sided Shape seen as a run of points: a Line, an Arrow, a
 * Polyline, a Polygon, or a Rectangle. Join, Explode, Break and Divide all
 * work on this form and turn the pieces back into Shapes.
 */
export type Path = { readonly points: readonly Point[]; readonly closed: boolean };

export const JOIN_TOL_IN = 0.02;

export function pathOf(geom: ShapeGeom): Path | null {
  if ((geom.kind === "line" || geom.kind === "arrow") && geom.mid === null) {
    return { points: [geom.a, geom.b], closed: false };
  }
  if (geom.kind === "polyline") {
    // Arc segments come as fine chords here, so Join, Break and Divide keep the curve's shape.
    return { points: polylinePath(geom), closed: geom.closed };
  }
  if (geom.kind === "rectangle") {
    return { points: rectCorners(geom.a, geom.b), closed: true };
  }
  return null;
}

/** The same for Break and Divide, which cut curves too: an Ellipse is a ring, a Spline or Pen ink an open run. */
export function cutPathOf(geom: ShapeGeom): Path | null {
  if (isEllipse(geom)) return { points: ellipseRing(geom), closed: true };
  if (geom.kind === "curve") return { points: flattenCubics(geom.cubics, 24), closed: false };
  return pathOf(geom);
}

/** The points walked in order, with the closing point repeated for a closed path. */
export function walk(path: Path): Point[] {
  return path.closed && path.points.length > 0 ? [...path.points, path.points[0]!] : [...path.points];
}

export function pathLength(path: Path): number {
  const pts = walk(path);
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) total += distance(pts[i - 1]!, pts[i]!);
  return total;
}

/** A piece of a source Shape, as a Shape of its own with a fresh id. */
export function shapeFromPiece(source: Shape, points: readonly Point[], closed = false, keep = { start: true, end: true }): Shape {
  const clean = points.filter((point, index) => index === 0 || !samePoint(point, points[index - 1]!, 1e-6));
  if (!closed && clean.length === 2 && (source.geom.kind === "line" || source.geom.kind === "arrow")) {
    if (source.geom.kind === "arrow") {
      const heads = { ...source.geom.heads, start: source.geom.heads.start && keep.start, end: source.geom.heads.end && keep.end };
      return { ...source, id: newShapeId(), geom: { kind: "arrow", a: clean[0]!, b: clean[1]!, mid: null, heads } };
    }
    return { ...source, id: newShapeId(), geom: { kind: "line", a: clean[0]!, b: clean[1]!, mid: null } };
  }
  // A piece of a curve stays a curve, as Trim leaves it.
  if (source.geom.kind === "curve" && clean.length > 2 && polylineLength(clean) > 0.05) return { ...source, id: newShapeId(), geom: { kind: "curve", cubics: fitCubics(clean) } };
  return { ...source, id: newShapeId(), geom: { kind: "polyline", points: clean, closed } };
}

/** Puts `pieces` where `sourceId` was, so the draw order holds. */
export function replaceWith(sheet: Sheet, sourceIds: readonly string[], pieces: readonly Shape[]): Sheet {
  const drop = new Set(sourceIds);
  const at = sheet.shapes.findIndex((shape) => drop.has(shape.id));
  const kept = sheet.shapes.filter((shape) => !drop.has(shape.id));
  const index = at < 0 ? kept.length : sheet.shapes.slice(0, at).filter((shape) => !drop.has(shape.id)).length;
  return { ...sheet, shapes: [...kept.slice(0, index), ...pieces, ...kept.slice(index)] };
}

/** A Shape Explode can split: one with sides, not a Line or an Arrow, which are one piece already. */
export function canExplode(shape: Shape): boolean {
  return shape.geom.kind !== "line" && shape.geom.kind !== "arrow" && pathOf(shape.geom) !== null;
}

/** Explode: a Polyline, Polygon or Rectangle becomes one Line per side. */
export function explodeShapesOn(sheet: Sheet, shapeIds: readonly string[]): { sheet: Sheet; made: Shape[] } {
  let next = sheet;
  const made: Shape[] = [];
  for (const id of shapeIds) {
    const shape = requireShape(next, id);
    const path = pathOf(shape.geom);
    if (!path || !canExplode(shape)) continue;
    const pts = walk(path);
    const lines: Shape[] = [];
    if (shape.geom.kind === "polyline" && hasArcs(shape.geom)) {
      // AutoCAD's EXPLODE: each straight segment a Line, each arc segment an Arc.
      for (const seg of polySegments(shape.geom)) {
        const arc = bulgeArc(seg.a, seg.b, seg.bulge);
        if (arc) lines.push({ ...shape, id: newShapeId(), geom: { kind: "arc", cx: arc.cx, cy: arc.cy, r: arc.r, startRad: arc.startRad, endRad: arc.endRad, construction: "3point" } });
        else if (distance(seg.a, seg.b) >= 1e-6) lines.push({ ...shape, id: newShapeId(), geom: { kind: "line", a: seg.a, b: seg.b, mid: null } });
      }
      next = replaceWith(next, [id], lines);
      made.push(...lines);
      continue;
    }
    for (let i = 1; i < pts.length; i += 1) {
      if (distance(pts[i - 1]!, pts[i]!) < 1e-6) continue;
      lines.push({ ...shape, id: newShapeId(), geom: { kind: "line", a: pts[i - 1]!, b: pts[i]!, mid: null } });
    }
    next = replaceWith(next, [id], lines);
    made.push(...lines);
  }
  if (made.length === 0) {
    throw new Error("Explode splits a Polyline, a Polygon, or a Rectangle into Lines");
  }
  return { sheet: next, made };
}

/** Join: Lines and open Polylines whose ends touch become one Polyline, closed when the chain comes back. */
export function joinShapesOn(sheet: Sheet, shapeIds: readonly string[]): { sheet: Sheet; made: Shape } {
  const shapes = shapeIds.map((id) => requireShape(sheet, id));
  const open = shapes.filter((shape) => {
    const path = pathOf(shape.geom);
    return path && !path.closed && path.points.length >= 2;
  });
  if (open.length < 2) {
    throw new Error("Join needs two or more Lines or open Polylines");
  }
  let chain = [...pathOf(open[0]!.geom)!.points];
  const used = new Set([open[0]!.id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const shape of open) {
      if (used.has(shape.id)) continue;
      const pts = [...pathOf(shape.geom)!.points];
      const head = chain[0]!;
      const tail = chain[chain.length - 1]!;
      const first = pts[0]!;
      const last = pts[pts.length - 1]!;
      if (samePoint(tail, first, JOIN_TOL_IN)) chain = [...chain, ...pts.slice(1)];
      else if (samePoint(tail, last, JOIN_TOL_IN)) chain = [...chain, ...pts.reverse().slice(1)];
      else if (samePoint(head, last, JOIN_TOL_IN)) chain = [...pts.slice(0, -1), ...chain];
      else if (samePoint(head, first, JOIN_TOL_IN)) chain = [...pts.reverse().slice(0, -1), ...chain];
      else continue;
      used.add(shape.id);
      grew = true;
    }
  }
  if (used.size < 2) {
    throw new Error("Those ends do not touch. Join needs Lines that meet end to end.");
  }
  const closed = chain.length > 3 && samePoint(chain[0]!, chain[chain.length - 1]!, JOIN_TOL_IN);
  const points = closed ? chain.slice(0, -1) : chain;
  const source = open[0]!;
  const made: Shape = { ...source, id: newShapeId(), geom: { kind: "polyline", points, closed } };
  return { sheet: replaceWith(sheet, [...used], [made]), made };
}
