import { distance, normalizeAngle, projectOnSegment, sweepCcw, type Point } from "./geom.ts";
import type { Shape, ShapeGeom } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { circleHitAngles, newShapeId, rayHits, requireShape } from "./edit-shared.ts";
import { pathLength, pathOf, replaceWith, shapeFromPiece, walk, type Path } from "./edit-path.ts";

/**
 * Break (`BR`) and Divide (`DD`). Break cuts one Shape at a picked point, or
 * at every place another Shape crosses it. Divide cuts it into equal pieces
 * by count, or into pieces of a set length. Pieces stay on the Shape's Layer
 * with its stroke.
 */

const MIN_PIECE_IN = 0.01;

function cumulative(pts: readonly Point[]): number[] {
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) cum.push(cum[i - 1]! + distance(pts[i - 1]!, pts[i]!));
  return cum;
}

function slice(pts: readonly Point[], cum: readonly number[], s0: number, s1: number): Point[] {
  const at = (s: number): Point => {
    for (let i = 1; i < pts.length; i += 1) {
      if (s <= cum[i]! + 1e-9) {
        const span = cum[i]! - cum[i - 1]!;
        const t = span < 1e-12 ? 0 : (s - cum[i - 1]!) / span;
        return { xIn: pts[i - 1]!.xIn + (pts[i]!.xIn - pts[i - 1]!.xIn) * t, yIn: pts[i - 1]!.yIn + (pts[i]!.yIn - pts[i - 1]!.yIn) * t };
      }
    }
    return pts[pts.length - 1]!;
  };
  const inner = pts.filter((_, i) => cum[i]! > s0 + 1e-9 && cum[i]! < s1 - 1e-9);
  return [at(s0), ...inner, at(s1)];
}

/** Cut a path at stations (distances along it). A closed path wraps round. */
export function cutPath(path: Path, stations: readonly number[]): Point[][] {
  const length = pathLength(path);
  const cuts = [...new Set(stations.map((s) => Math.round(s * 1e6) / 1e6))]
    .filter((s) => (path.closed ? s >= 0 && s < length : s > MIN_PIECE_IN && s < length - MIN_PIECE_IN))
    .sort((a, b) => a - b);
  if (cuts.length === 0) return [];
  if (!path.closed) {
    const pts = walk(path);
    const cum = cumulative(pts);
    const edges = [0, ...cuts, length];
    return edges.slice(1).map((end, i) => slice(pts, cum, edges[i]!, end));
  }
  const once = walk(path);
  const pts = [...once, ...once.slice(1)];
  const cum = cumulative(pts);
  return cuts.map((start, i) => slice(pts, cum, start, i + 1 < cuts.length ? cuts[i + 1]! : cuts[0]! + length));
}

/** Distance along the path to the point on it nearest `point`. */
export function stationOf(path: Path, point: Point): number {
  const pts = walk(path);
  let best = { gap: Number.POSITIVE_INFINITY, s: 0 };
  let run = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const hit = projectOnSegment(point, pts[i - 1]!, pts[i]!);
    const span = distance(pts[i - 1]!, pts[i]!);
    if (hit.distance < best.gap) best = { gap: hit.distance, s: run + hit.t * span };
    run += span;
  }
  return best.s;
}

function crossingStations(path: Path, others: readonly ShapeGeom[]): number[] {
  const pts = walk(path);
  const stations: number[] = [];
  let run = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const span = distance(pts[i - 1]!, pts[i]!);
    if (span > 1e-9) {
      const dir = { x: (pts[i]!.xIn - pts[i - 1]!.xIn) / span, y: (pts[i]!.yIn - pts[i - 1]!.yIn) / span };
      for (const other of others) {
        for (const t of rayHits(pts[i - 1]!, dir, other, -1e-9)) if (t <= span + 1e-9) stations.push(run + t);
      }
    }
    run += span;
  }
  return stations;
}

type Round = Extract<ShapeGeom, { kind: "circle" | "arc" }>;

function arcsAt(source: Shape, geom: Round, angles: readonly number[]): Shape[] {
  const start = geom.kind === "arc" ? geom.startRad : 0;
  const sweep = geom.kind === "arc" ? sweepCcw(geom.startRad, geom.endRad) : Math.PI * 2;
  const rel = [...new Set(angles.map((a) => normalizeAngle(a - start)))].filter((d) => d > (geom.kind === "arc" ? 1e-6 : -1) && d < sweep - 1e-6).sort((a, b) => a - b);
  const edges = geom.kind === "arc" ? [0, ...rel, sweep] : [...rel, rel[0]! + Math.PI * 2];
  if (geom.kind === "circle" && rel.length < 2) throw new Error("A Circle needs two cuts. Use Divide, or Break it where two Shapes cross it.");
  if (edges.length < 3 && geom.kind === "arc") throw new Error("Pick a point inside the Arc");
  const make = (a: number, b: number): Shape => ({
    ...source,
    id: newShapeId(),
    geom: { kind: "arc", cx: geom.cx, cy: geom.cy, r: geom.r, startRad: normalizeAngle(start + a), endRad: normalizeAngle(start + b), construction: "cse" },
  });
  return edges.slice(1).map((end, i) => make(edges[i]!, end));
}

function piecesOf(source: Shape, pieces: Point[][], closed: boolean): Shape[] {
  return pieces.map((points, i) => shapeFromPiece(source, points, false, { start: closed || i === 0, end: closed || i === pieces.length - 1 }));
}

export type BreakMode = "point" | "crossings";

export function breakShapeOn(sheet: Sheet, input: { shapeId: string; point: Point; mode: BreakMode }): { sheet: Sheet; made: Shape[] } {
  const shape = requireShape(sheet, input.shapeId);
  const others = sheet.shapes.filter((item) => item.id !== shape.id).map((item) => item.geom);
  const geom = shape.geom;
  let made: Shape[];
  if (geom.kind === "circle" || geom.kind === "arc") {
    const angle = Math.atan2(input.point.yIn - geom.cy, input.point.xIn - geom.cx);
    made = arcsAt(shape, geom, input.mode === "point" ? [angle] : others.flatMap((o) => circleHitAngles(geom.cx, geom.cy, geom.r, o)));
  } else {
    const path = pathOf(geom);
    if (!path) throw new Error("Break works on a Line, a Polyline, a Rectangle, a Circle, or an Arc");
    const stations = input.mode === "point" ? [stationOf(path, input.point)] : crossingStations(path, others);
    made = piecesOf(shape, cutPath(path, stations), path.closed);
  }
  if (made.length < 1 || (made.length < 2 && !pathOf(geom)?.closed)) {
    throw new Error(input.mode === "point" ? "Pick a point inside the Shape, not at its end" : "No other Shape crosses it");
  }
  return { sheet: replaceWith(sheet, [shape.id], made), made };
}

export function divideShapeOn(sheet: Sheet, input: { shapeId: string; count?: number; distanceIn?: number }): { sheet: Sheet; made: Shape[] } {
  const shape = requireShape(sheet, input.shapeId);
  const geom = shape.geom;
  const count = input.count === undefined ? null : Math.round(input.count);
  if (count !== null && (!(count >= 2) || count > 100)) throw new Error("Divide into 2 to 100 pieces");
  if (count === null && !(Number(input.distanceIn) > MIN_PIECE_IN)) throw new Error("Type a length for each piece");
  let made: Shape[];
  if (geom.kind === "circle" || geom.kind === "arc") {
    const sweep = geom.kind === "arc" ? sweepCcw(geom.startRad, geom.endRad) : Math.PI * 2;
    const step = count !== null ? sweep / count : input.distanceIn! / geom.r;
    const start = geom.kind === "arc" ? geom.startRad : 0;
    const angles: number[] = [];
    for (let a = step; a < sweep - 1e-6; a += step) angles.push(start + a);
    if (geom.kind === "circle") angles.push(start);
    made = arcsAt(shape, geom, angles);
  } else {
    const path = pathOf(geom);
    if (!path) throw new Error("Divide works on a Line, a Polyline, a Rectangle, a Circle, or an Arc");
    const length = pathLength(path);
    const step = count !== null ? length / count : input.distanceIn!;
    const stations: number[] = path.closed ? [0] : [];
    for (let s = step; s < length - MIN_PIECE_IN; s += step) stations.push(s);
    made = piecesOf(shape, cutPath(path, stations), path.closed);
  }
  if (made.length < 2) throw new Error("That piece is longer than the Shape");
  return { sheet: replaceWith(sheet, [shape.id], made), made };
}
