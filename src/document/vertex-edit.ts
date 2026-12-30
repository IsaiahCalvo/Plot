import { cloudRing } from "./cloud.ts";
import { calloutFollowing } from "./callout-bend.ts";
import type { Point } from "./geom.ts";
import type { Sheet } from "./sheet.ts";
import type { Cubic } from "./ink.ts";
import { addCalloutArrow, moveCalloutArrowTip, removeCalloutArrow } from "./callout-arrows.ts";
import { calloutAnchor, calloutLeaderRuns, cloudFromRing, isTurnedRectangle, type CalloutGeom, type PolylineGeom, type Shape, type ShapeGeom } from "./shapes.ts";
import { bulgesOf, bulgeThrough, insertVertexBulges, nearestOnSeg, removeVertexBulges, segMidpoint, setSegBulge, withBulges } from "./polyline-arcs.ts";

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
  /** The last point of the run follows the others and has no grip (a callout's box end). */
  readonly fixedLast?: true;
  /**
   * A Callout's extra arrows (`more`): one entry per tip after the run, the box end that tip's
   * line leaves from. Those tips are lone grips with no sides.
   */
  readonly extraFrom?: readonly Point[];
  /** A Polyline's bulges (polyline-arcs.ts), one per vertex: a side with one is an arc. */
  readonly bulges?: readonly number[];
};

export type VertexOp =
  | { readonly op: "move"; readonly index: number; readonly point: Point }
  /** `curve`: a straight Line or Arrow bends into a curve through the point, as Survey's middle dot does. */
  | { readonly op: "insert"; readonly after: number; readonly point: Point; readonly curve?: true }
  | { readonly op: "remove"; readonly index: number }
  /** draw.io's Clear waypoints: an open run keeps only its two ends. */
  | { readonly op: "clear" }
  /** A Callout's new arrow, pointing at `point` (AutoCAD's MLEADEREDIT Add leader). */
  | { readonly op: "addArrow"; readonly point: Point }
  /** A Callout without arrow `arrow`: 0 is its own tip, 1 on its extra ones. */
  | { readonly op: "removeArrow"; readonly arrow: number }
  /** A Polyline's side `after` bent into the arc through `point` (Ctrl-drag of its middle grip). */
  | { readonly op: "bend"; readonly after: number; readonly point: Point }
  /** A Polyline's side `after` given this bulge: Make arc, or 0 for Make straight. */
  | { readonly op: "bulge"; readonly after: number; readonly bulge: number };

export function vertexSpec(geom: ShapeGeom): VertexSpec | null {
  switch (geom.kind) {
    case "polyline":
      // A hatch region (hatch-fill.ts) follows the lines it filled, not grips: it moves, turns and scales whole.
      if (geom.region === "hatch") return null;
      return { points: geom.points, closed: geom.closed, min: geom.closed ? 3 : 2, canInsert: true, ...(bulgesOf(geom) ? { bulges: bulgesOf(geom)! } : {}) };
    case "zone":
      return { points: geom.points, closed: true, min: 3, canInsert: true };
    case "cloud":
      return { points: cloudRing(geom), closed: true, min: 3, canInsert: true };
    // draw.io's waypoints: a Line or an Arrow takes a vertex on a side's middle.
    // The first one is its bend point (`mid`); a Line given a second becomes a
    // Polyline. An Arrow keeps one, because a Polyline has no heads.
    case "line":
      return { points: geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], closed: false, min: 2, canInsert: !(geom.mid && geom.curved) };
    case "arrow":
      return { points: geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], closed: false, min: 2, canInsert: geom.mid === null };
    // An angle's grips: its corner, both sides and the arc (which carries the words);
    // a radius or diameter's: the center, the circle and the words.
    case "dimension":
      if (geom.measure === "angle" && geom.vertex && geom.at) return { points: [geom.vertex, geom.a, geom.b, geom.at], closed: false, min: 4, canInsert: false };
      if (geom.measure && geom.at) return { points: [geom.a, geom.b, geom.at], closed: false, min: 3, canInsert: false };
      return { points: [geom.a, geom.b], closed: false, min: 2, canInsert: false };
    case "wall":
    case "divider":
    case "matchline":
      return { points: [geom.a, geom.b], closed: false, min: 2, canInsert: false };
    // Survey's callout: the tip, one bend point, and the box end, which follows the box.
    // Its extra arrows' tips follow the run, each a grip of its own.
    case "callout": {
      const anchor = calloutAnchor(geom);
      const run = geom.knee ? [geom.tip, geom.knee, anchor] : [geom.tip, anchor];
      const more = geom.more ?? [];
      const extra = more.length ? { extraFrom: calloutLeaderRuns(geom).slice(1).map((leader) => leader[leader.length - 1]!) } : {};
      return { points: [...run, ...more.map((leader) => leader.tip)], closed: false, min: 2, canInsert: !geom.knee, fixedLast: true, ...extra };
    }
    // AutoCAD's fit point grips on a Spline: a grip where each span meets the next. The
    // count is fixed: a grip moves, with the curve's handles on both sides, so the curve
    // stays smooth through it. A Freehand stroke has a joint every few pixels, so it has none.
    case "curve": {
      if (!geom.spline) return null;
      const joints = curveJoints(geom.cubics);
      return joints.points.length >= 2 ? { points: joints.points, closed: joints.closed, min: joints.points.length, canInsert: false } : null;
    }
    default:
      return null;
  }
}

const same = (a: Point, b: Point): boolean => Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9;

/** Where a curve's spans meet: the start, then each span's end. A closed curve's last end is its start. */
function curveJoints(cubics: readonly Cubic[]): { points: Point[]; closed: boolean } {
  if (cubics.length === 0) return { points: [], closed: false };
  const points = [cubics[0]!.p0, ...cubics.map((c) => c.p1)];
  const closed = cubics.length >= 2 && same(points[0]!, points[points.length - 1]!);
  return { points: closed ? points.slice(0, -1) : points, closed };
}

/** Each moved joint takes the handle on either side with it, as an anchor point does in any pen tool. */
function curveWithJoints(cubics: readonly Cubic[], next: readonly Point[]): Cubic[] {
  const { points: old, closed } = curveJoints(cubics);
  const n = cubics.length;
  const out = cubics.map((c) => ({ ...c }));
  const shift = (p: Point, dx: number, dy: number): Point => ({ xIn: p.xIn + dx, yIn: p.yIn + dy });
  old.forEach((was, j) => {
    const now = next[j];
    if (!now || same(was, now)) return;
    const dx = now.xIn - was.xIn;
    const dy = now.yIn - was.yIn;
    // The span that starts at this joint, and the one that ends at it.
    const starts = j < n ? j : -1;
    const ends = j > 0 ? j - 1 : closed ? n - 1 : -1;
    if (starts >= 0) out[starts] = { ...out[starts]!, p0: now, c1: shift(out[starts]!.c1, dx, dy) };
    if (ends >= 0) out[ends] = { ...out[ends]!, p1: now, c2: shift(out[ends]!.c2, dx, dy) };
  });
  return out;
}

/**
 * A Shape that shows its box first and its point grips on a double-click: a turned
 * Rectangle and a Cloud (Survey's), and a curve, whose box is how it has always been sized and turned.
 */
export function startsOnBox(shape: Shape): boolean {
  return isTurnedRectangle(shape) || shape.geom.kind === "cloud" || (shape.geom.kind === "curve" && shape.geom.spline === true);
}

export function hasVertices(shape: Shape): boolean {
  return vertexSpec(shape.geom) !== null;
}

/** How many points make the run with sides: all of them but a Callout's extra arrow tips. */
export function vertexRunLength(spec: VertexSpec): number {
  return spec.points.length - (spec.extraFrom?.length ?? 0);
}

/** The ghost grips: the middle of every side that can take a vertex. */
export function vertexMidpoints(spec: VertexSpec): { after: number; point: Point; arc?: true }[] {
  if (!spec.canInsert) {
    return [];
  }
  const n = vertexRunLength(spec);
  const sides = spec.closed ? n : n - 1;
  const out: { after: number; point: Point; arc?: true }[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = spec.points[i]!;
    const b = spec.points[(i + 1) % n]!;
    const bulge = spec.bulges?.[i] ?? 0;
    // An arc side's grip sits on the arc; dragging it reshapes the arc instead of adding a corner.
    out.push({ after: i, point: segMidpoint(a, b, bulge), ...(bulge !== 0 ? { arc: true as const } : {}) });
  }
  return out;
}

/** True when an open run has bends between its ends to clear. */
export function canClearVertices(spec: VertexSpec): boolean {
  const n = vertexRunLength(spec);
  return !spec.closed && n > 2 && spec.min < n;
}

/**
 * The side nearest `point` and the spot on it straight across from `point`,
 * where draw.io's Add waypoint puts the new vertex. Null for a lone point.
 */
export function nearestSide(spec: VertexSpec, point: Point): { after: number; point: Point; distance: number } | null {
  const n = vertexRunLength(spec);
  const sides = spec.closed ? n : n - 1;
  let best: { after: number; point: Point; distance: number } | null = null;
  for (let i = 0; i < sides; i += 1) {
    const a = spec.points[i]!;
    const b = spec.points[(i + 1) % n]!;
    const at = nearestOnSeg(point, a, b, spec.bulges?.[i] ?? 0);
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
  const n = vertexRunLength(spec);
  if (index >= n) {
    return spec.extraFrom?.[index - n] ?? null;
  }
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
    throw new Error("That point is not on this Annotation");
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
      if (points.length !== 3) {
        const { curved: _bend, ...straight } = geom;
        return { ...straight, a: points[0]!, b: points[points.length - 1]!, mid: null } as ShapeGeom;
      }
      return { ...geom, a: points[0]!, b: points[2]!, mid: points[1]! };
    case "wall":
    case "divider":
    case "matchline":
      return { ...geom, a: points[0]!, b: points[1]! };
    case "dimension": {
      if (geom.measure === "angle") return { ...geom, vertex: points[0]!, a: points[1]!, b: points[2]!, at: points[3]! };
      if (geom.measure) return { ...geom, a: points[0]!, b: points[1]!, at: points[2]! };
      // A dragged end is his point now, not a tie to what it measured.
      const aLink = points[0] === geom.a ? geom.aLink : null;
      const bLink = points[1] === geom.b ? geom.bLink : null;
      return { ...geom, a: points[0]!, b: points[1]!, aLink, bLink };
    }
    case "callout": {
      const { knee: _old, ...rest } = geom;
      if (points.length < 3) return { ...rest, tip: points[0]! };
      const [tip, knee] = points as [Point, Point];
      const next = { ...rest, tip, knee };
      // Only the tip moved: a bend he never moved goes with it.
      return geom.knee && knee.xIn === geom.knee.xIn && knee.yIn === geom.knee.yIn ? calloutFollowing(geom, next) : next;
    }
    case "curve":
      return { ...geom, cubics: curveWithJoints(geom.cubics, points) };
    default:
      return geom;
  }
}

export function applyVertexOp(geom: ShapeGeom, op: VertexOp): ShapeGeom {
  const spec = vertexSpec(geom);
  if (!spec) {
    throw new Error("That Annotation has no points to edit");
  }
  if (op.op === "addArrow" || op.op === "removeArrow") {
    if (geom.kind !== "callout") throw new Error("Only a Callout has more than one arrow");
    return op.op === "addArrow" ? addCalloutArrow(geom, requirePoint(op.point)) : removeCalloutArrow(geom, op.arrow);
  }
  if (geom.kind === "callout" && spec.extraFrom) {
    const run = vertexRunLength(spec);
    if ((op.op === "move" || op.op === "remove") && op.index >= run) {
      requireIndex(spec, op.index);
      const arrow = op.index - run + 1;
      return op.op === "remove" ? removeCalloutArrow(geom, arrow) : moveCalloutArrowTip(geom, arrow, requirePoint(op.point));
    }
    // His own tip, taken away with no bend behind it: the next arrow takes its place.
    if (op.op === "remove" && op.index === 0 && run === 2) return removeCalloutArrow(geom, 0);
    // Every other edit is on the first arrow's run; the extra arrows stay as they are.
    const { more, ...first } = geom;
    return { ...(applyVertexOp(first, op) as CalloutGeom), more };
  }
  if (op.op === "bend" || op.op === "bulge") {
    if (geom.kind !== "polyline") throw new Error("Only a Polyline's sides bend into arcs");
    const sides = geom.closed ? geom.points.length : geom.points.length - 1;
    if (!Number.isInteger(op.after) || op.after < 0 || op.after >= sides) throw new Error("That side is not on this Annotation");
    const a = geom.points[op.after]!;
    const b = geom.points[(op.after + 1) % geom.points.length]!;
    return setSegBulge(geom, op.after, op.op === "bulge" ? op.bulge : bulgeThrough(a, requirePoint(op.point), b));
  }
  if (geom.kind === "polyline" && spec.bulges && op.op !== "move") return polylineVertexOp(geom, op, spec);
  const points = [...spec.points];
  if (op.op === "move") {
    requireIndex(spec, op.index);
    points[op.index] = requirePoint(op.point);
    return withPoints(geom, points);
  }
  if (op.op === "insert") {
    if (!spec.canInsert) {
      throw new Error("That Annotation takes no new points");
    }
    const sides = spec.closed ? points.length : points.length - 1;
    if (!Number.isInteger(op.after) || op.after < 0 || op.after >= sides) {
      throw new Error("That side is not on this Annotation");
    }
    points.splice(op.after + 1, 0, requirePoint(op.point));
    const next = withPoints(geom, points);
    return op.curve && (next.kind === "line" || next.kind === "arrow") && next.mid ? { ...next, curved: true } : next;
  }
  if (op.op === "clear") {
    if (!canClearVertices(spec)) {
      throw new Error("That Annotation has no bends to take out");
    }
    return withPoints(geom, [points[0]!, points[points.length - 1]!]);
  }
  requireIndex(spec, op.index);
  if (points.length <= spec.min) {
    throw new Error(spec.min >= 3 ? `A closed Annotation keeps at least ${spec.min} corners` : "That Annotation keeps its ends");
  }
  points.splice(op.index, 1);
  return withPoints(geom, points);
}

/** Insert, remove and clear on a Polyline with arcs: the bulges follow the vertices. */
function polylineVertexOp(geom: PolylineGeom, op: VertexOp, spec: VertexSpec): ShapeGeom {
  const plain = applyVertexOp(withBulges(geom, null), op) as PolylineGeom;
  if (op.op === "insert") {
    // A vertex added on an arc lands on the arc, and the arc splits in two.
    const a = geom.points[op.after]!;
    const b = geom.points[(op.after + 1) % geom.points.length]!;
    const bulge = spec.bulges![op.after] ?? 0;
    if (bulge === 0) return withBulges(plain, [...spec.bulges!.slice(0, op.after + 1), 0, ...spec.bulges!.slice(op.after + 1)]);
    const on = nearestOnSeg(op.point, a, b, bulge);
    const points = [...plain.points];
    points[op.after + 1] = on;
    return withBulges({ ...plain, points }, insertVertexBulges(geom, op.after, on));
  }
  if (op.op === "remove") return withBulges(plain, removeVertexBulges(geom, op.index));
  return plain;
}

export function editShapeVertex(shape: Shape, op: VertexOp): Shape {
  return { ...shape, geom: applyVertexOp(shape.geom, op) };
}

export function editShapeVertexOn(sheet: Sheet, shapeId: string, op: VertexOp): Sheet {
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (!found) {
    throw new Error("That Annotation is not on this Page");
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === shapeId ? editShapeVertex(shape, op) : shape)) };
}
