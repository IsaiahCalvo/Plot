import { cloudRing } from "./cloud.ts";
import type { Point } from "./geom.ts";
import type { Sheet } from "./sheet.ts";
import { calloutAnchor, cloudFromRing, type Shape, type ShapeGeom } from "./shapes.ts";

/**
 * Vertex editing, the model draw.io uses for its waypoints and LibreCAD for its
 * grips (docs/research/survey-interaction-model.md): a grip on every vertex, drag
 * one to move it, a ghost grip on the middle of each side adds a vertex there,
 * and Delete, Alt-click or a double-click on a grip takes one away. Survey has
 * the move (useSVGInteraction `vertex-N`, polyDraft `movePolyVertexPoints`) but
 * not the add or the remove, so those two come from draw.io.
 *
 * Pure: the gesture layer previews with these and commits with these.
 */

export type VertexSpec = {
  /** Every editable vertex, in order. */
  readonly points: readonly Point[];
  /** True when the last vertex runs back to the first. */
  readonly closed: boolean;
  /** The fewest vertices the Shape can have. Removing below it is refused. */
  readonly min: number;
  /** True when a side's middle takes a new vertex. */
  readonly canInsert: boolean;
  /** The last point follows the others and has no grip (a callout's box end). */
  readonly fixedLast?: true;
};

export type VertexOp =
  | { readonly op: "move"; readonly index: number; readonly point: Point }
  | { readonly op: "insert"; readonly after: number; readonly point: Point }
  | { readonly op: "remove"; readonly index: number }
  /** draw.io's Clear waypoints: an open run keeps only its two ends. */
  | { readonly op: "clear" };

export function vertexSpec(geom: ShapeGeom): VertexSpec | null {
  switch (geom.kind) {
    case "polyline":
      // A hatch region (hatch-fill.ts) follows the lines it filled, not grips: it moves, turns and scales whole.
      if (geom.region === "hatch") return null;
      return { points: geom.points, closed: geom.closed, min: geom.closed ? 3 : 2, canInsert: true };
    case "zone":
      return { points: geom.points, closed: true, min: 3, canInsert: true };
    case "cloud":
      return { points: cloudRing(geom), closed: true, min: 3, canInsert: true };
    // draw.io's waypoints: a Line or an Arrow takes a vertex on a side's middle.
    // The first one is its bend point (`mid`); a Line given a second becomes a
    // Polyline. An Arrow keeps one, because a Polyline has no heads.
    case "line":
      return { points: geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], closed: false, min: 2, canInsert: true };
    case "arrow":
      return { points: geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], closed: false, min: 2, canInsert: geom.mid === null };
    case "wall":
    case "divider":
    case "matchline":
    case "dimension":
      return { points: [geom.a, geom.b], closed: false, min: 2, canInsert: false };
    // Survey's callout: the tip, one bend point, and the box end, which follows the box.
    case "callout": {
      const anchor = calloutAnchor(geom);
      return { points: geom.knee ? [geom.tip, geom.knee, anchor] : [geom.tip, anchor], closed: false, min: 2, canInsert: !geom.knee, fixedLast: true };
    }
    default:
      return null;
  }
}

export function hasVertices(shape: Shape): boolean {
  return vertexSpec(shape.geom) !== null;
}

/** The ghost grips: the middle of every side that can take a vertex. */
export function vertexMidpoints(spec: VertexSpec): { after: number; point: Point }[] {
  if (!spec.canInsert) {
    return [];
  }
  const sides = spec.closed ? spec.points.length : spec.points.length - 1;
  const out: { after: number; point: Point }[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = spec.points[i]!;
    const b = spec.points[(i + 1) % spec.points.length]!;
    out.push({ after: i, point: { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 } });
  }
  return out;
}

/** True when an open run has bends between its ends to clear. */
export function canClearVertices(spec: VertexSpec): boolean {
  return !spec.closed && spec.points.length > 2;
}

/**
 * The side nearest `point` and the spot on it straight across from `point`,
 * where draw.io's Add waypoint puts the new vertex. Null for a lone point.
 */
export function nearestSide(spec: VertexSpec, point: Point): { after: number; point: Point; distance: number } | null {
  const sides = spec.closed ? spec.points.length : spec.points.length - 1;
  let best: { after: number; point: Point; distance: number } | null = null;
  for (let i = 0; i < sides; i += 1) {
    const a = spec.points[i]!;
    const b = spec.points[(i + 1) % spec.points.length]!;
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((point.xIn - a.xIn) * dx + (point.yIn - a.yIn) * dy) / length));
    const at = { xIn: a.xIn + dx * t, yIn: a.yIn + dy * t };
    const distance = Math.hypot(point.xIn - at.xIn, point.yIn - at.yIn);
    if (!best || distance < best.distance) best = { after: i, point: at, distance };
  }
  return best;
}

/**
 * The vertex a Shift-drag measures its 15 degree steps from: the one before,
 * or, for the first vertex of an open run, the one after. Null for a lone tip.
 */
export function vertexAnchor(spec: VertexSpec, index: number): Point | null {
  const n = spec.points.length;
  if (n < 2) {
    return null;
  }
  if (index > 0) {
    return spec.points[index - 1]!;
  }
  return spec.closed ? spec.points[n - 1]! : spec.points[1]!;
}

function requireIndex(spec: VertexSpec, index: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= spec.points.length) {
    throw new Error("That point is not on this Shape");
  }
}

function requirePoint(point: Point): Point {
  if (!Number.isFinite(point.xIn) || !Number.isFinite(point.yIn)) {
    throw new Error("That vertex point is not a number");
  }
  return { xIn: point.xIn, yIn: point.yIn };
}

/** The same Shape with a new vertex list. */
function withPoints(geom: ShapeGeom, points: readonly Point[]): ShapeGeom {
  switch (geom.kind) {
    case "polyline":
    case "zone":
      return { ...geom, points: [...points] };
    case "cloud":
      return cloudFromRing(points);
    case "line":
    case "arrow":
      if (points.length > 3 && geom.kind === "line") {
        return { kind: "polyline", points: [...points], closed: false };
      }
      return { ...geom, a: points[0]!, b: points[points.length - 1]!, mid: points.length === 3 ? points[1]! : null };
    case "wall":
    case "divider":
    case "matchline":
      return { ...geom, a: points[0]!, b: points[1]! };
    case "dimension": {
      // A dragged end is his point now, not a tie to what it measured.
      const aLink = points[0] === geom.a ? geom.aLink : null;
      const bLink = points[1] === geom.b ? geom.bLink : null;
      return { ...geom, a: points[0]!, b: points[1]!, aLink, bLink };
    }
    case "callout": {
      const { knee: _old, ...rest } = geom;
      return points.length >= 3 ? { ...rest, tip: points[0]!, knee: points[1]! } : { ...rest, tip: points[0]! };
    }
    default:
      return geom;
  }
}

export function applyVertexOp(geom: ShapeGeom, op: VertexOp): ShapeGeom {
  const spec = vertexSpec(geom);
  if (!spec) {
    throw new Error("That Shape has no points to edit");
  }
  const points = [...spec.points];
  if (op.op === "move") {
    requireIndex(spec, op.index);
    points[op.index] = requirePoint(op.point);
    return withPoints(geom, points);
  }
  if (op.op === "insert") {
    if (!spec.canInsert) {
      throw new Error("That Shape takes no new points");
    }
    const sides = spec.closed ? points.length : points.length - 1;
    if (!Number.isInteger(op.after) || op.after < 0 || op.after >= sides) {
      throw new Error("That side is not on this Shape");
    }
    points.splice(op.after + 1, 0, requirePoint(op.point));
    return withPoints(geom, points);
  }
  if (op.op === "clear") {
    if (!canClearVertices(spec)) {
      throw new Error("That Shape has no bends to take out");
    }
    return withPoints(geom, [points[0]!, points[points.length - 1]!]);
  }
  requireIndex(spec, op.index);
  if (points.length <= spec.min) {
    throw new Error(spec.min >= 3 ? `A closed Shape keeps at least ${spec.min} corners` : "That Shape keeps its ends");
  }
  points.splice(op.index, 1);
  return withPoints(geom, points);
}

export function editShapeVertex(shape: Shape, op: VertexOp): Shape {
  return { ...shape, geom: applyVertexOp(shape.geom, op) };
}

export function editShapeVertexOn(sheet: Sheet, shapeId: string, op: VertexOp): Sheet {
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (!found) {
    throw new Error("That Shape is not on this Sheet");
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === shapeId ? editShapeVertex(shape, op) : shape)) };
}
