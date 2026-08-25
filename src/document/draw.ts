import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import {
  constrainSegmentTo15,
  distance,
  MAX_POLY_POINTS,
  MIN_SEGMENT_IN,
  requirePoint,
  samePoint,
  snapStraight,
  type Point,
} from "./geom.ts";
import {
  arcFromConstruction,
  bendLineGeom,
  circleFromConstruction,
  defaultHeads,
  defaultStroke,
  deleteShapeOn,
  requireViewportPoint,
  type ArcConstruction,
  type Arrowheads,
  type CircleConstruction,
  type Shape,
  type StrokeStyle,
} from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

export type DrawStrokeInput = Partial<StrokeStyle>;

function refuseLocked(sheet: Sheet, verb: string): void {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error(`Shapes is locked on this Sheet. Cannot ${verb}.`);
  }
}

function strokeOf(input?: DrawStrokeInput): StrokeStyle {
  return defaultStroke(input);
}

function requireDistinct(a: Point, b: Point, label: string): void {
  if (samePoint(a, b) || distance(a, b) < MIN_SEGMENT_IN) {
    throw new Error(`${label} needs two distinct points`);
  }
}

function requirePointsInViewport(sheet: Sheet, points: readonly Point[], label: string): Point[] {
  return points.map((point, index) => requireViewportPoint(sheet, point, `${label} point ${index + 1}`));
}

export function drawLineOn(
  sheet: Sheet,
  input: { a: Point; b: Point; stroke?: DrawStrokeInput; mid?: Point | null },
): Sheet {
  refuseLocked(sheet, "draw");
  const a = requireViewportPoint(sheet, input.a, "Line");
  const b = requireViewportPoint(sheet, input.b, "Line");
  requireDistinct(a, b, "Line");
  const mid = input.mid ? requireViewportPoint(sheet, input.mid, "Line bend") : null;
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "line", a, b, mid },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawArrowOn(
  sheet: Sheet,
  input: { a: Point; b: Point; stroke?: DrawStrokeInput; heads?: Partial<Arrowheads>; mid?: Point | null },
): Sheet {
  refuseLocked(sheet, "draw");
  const a = requireViewportPoint(sheet, input.a, "Arrow");
  const b = requireViewportPoint(sheet, input.b, "Arrow");
  requireDistinct(a, b, "Arrow");
  const mid = input.mid ? requireViewportPoint(sheet, input.mid, "Arrow bend") : null;
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "arrow", a, b, mid, heads: defaultHeads(input.heads) },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawPolylineOn(
  sheet: Sheet,
  input: { points: readonly Point[]; closed?: boolean; stroke?: DrawStrokeInput },
): Sheet {
  refuseLocked(sheet, "draw");
  if (!Array.isArray(input.points) || input.points.length < 2) {
    throw new Error(input.closed ? "Polygon needs at least three points" : "Polyline needs at least two points");
  }
  if (input.points.length > MAX_POLY_POINTS) {
    throw new Error("That polyline has too many points");
  }
  const points = requirePointsInViewport(sheet, input.points, input.closed ? "Polygon" : "Polyline");
  if (input.closed && points.length < 3) {
    throw new Error("Polygon needs at least three points");
  }
  for (let i = 1; i < points.length; i += 1) {
    requireDistinct(points[i - 1]!, points[i]!, input.closed ? "Polygon" : "Polyline");
  }
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "polyline", points, closed: input.closed === true },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawPolygonOn(sheet: Sheet, input: { points: readonly Point[]; stroke?: DrawStrokeInput }): Sheet {
  return drawPolylineOn(sheet, { ...input, closed: true });
}

export function drawRectangleOn(sheet: Sheet, input: { a: Point; b: Point; stroke?: DrawStrokeInput }): Sheet {
  refuseLocked(sheet, "draw");
  const a = requireViewportPoint(sheet, input.a, "Rectangle");
  const b = requireViewportPoint(sheet, input.b, "Rectangle");
  if (Math.abs(a.xIn - b.xIn) < MIN_SEGMENT_IN || Math.abs(a.yIn - b.yIn) < MIN_SEGMENT_IN) {
    throw new Error("Rectangle needs width and height");
  }
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "rectangle", a, b },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawCircleOn(
  sheet: Sheet,
  input: { construction: CircleConstruction; points: readonly Point[]; stroke?: DrawStrokeInput },
): Sheet {
  refuseLocked(sheet, "draw");
  const points = requirePointsInViewport(sheet, input.points, "Circle");
  const geom = circleFromConstruction(input.construction, points);
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawArcOn(
  sheet: Sheet,
  input: { construction: ArcConstruction; points: readonly Point[]; stroke?: DrawStrokeInput },
): Sheet {
  refuseLocked(sheet, "draw");
  const points = requirePointsInViewport(sheet, input.points, "Arc");
  const geom = arcFromConstruction(input.construction, points);
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function bendShapeOn(sheet: Sheet, input: { shapeId: string; mid: Point | null; zoom?: number }): Sheet {
  refuseLocked(sheet, "bend");
  const current = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!current) {
    throw new Error("That Shape is not on this Sheet");
  }
  if (current.geom.kind !== "line" && current.geom.kind !== "arrow") {
    throw new Error("Bend a Line or Arrow");
  }
  let mid = input.mid;
  if (mid) {
    mid = requireViewportPoint(sheet, mid, "Bend");
    mid = snapStraight(current.geom.a, current.geom.b, mid, input.zoom ?? 1);
  }
  const next: Shape = { ...current, geom: bendLineGeom(current.geom, mid) };
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === next.id ? next : shape)) };
}

export function setShapeStrokeOn(
  sheet: Sheet,
  input: { shapeId: string; stroke?: DrawStrokeInput; heads?: Partial<Arrowheads> },
): Sheet {
  refuseLocked(sheet, "restyle");
  const current = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!current) {
    throw new Error("That Shape is not on this Sheet");
  }
  const stroke = defaultStroke({ ...current.stroke, ...input.stroke });
  let geom = current.geom;
  if (geom.kind === "arrow" && input.heads) {
    geom = { ...geom, heads: defaultHeads({ ...geom.heads, ...input.heads }) };
  }
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) => (shape.id === current.id ? { ...shape, stroke, geom } : shape)),
  };
}

export function constrainDrawPoint(from: Point, to: Point, shiftHeld: boolean): Point {
  return constrainSegmentTo15(from, requirePoint(to, "Draw point"), shiftHeld);
}

export { deleteShapeOn, snapStraight, constrainSegmentTo15 };
