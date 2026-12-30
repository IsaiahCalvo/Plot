import { isShapeLocked } from "./mark-facts.ts";
import { textGeomWithLook, type TextLook } from "./text-look.ts";
import { parseBulges } from "./polyline-arcs.ts";
import { borderedGeom, parseTextBackground, type TextBackground } from "./text-background.ts";
import { requireCloudSize } from "./cloud.ts";
import { canCloud, CLOUD_REFUSAL, marksRevision } from "./cloud-border.ts";
import { withCloudBump } from "./cloud-bump.ts";
import { cleanRevision } from "./cloud-delta.ts";
import { calloutFollowing } from "./callout-bend.ts";
import { fitTextGeom } from "./print-text.ts";
import { parseTextSize, TEXT_SIZE_MAX_PT, TEXT_SIZE_MIN_PT, textSizeLabel } from "./text-size.ts";
import { widthsOn } from "./pen-type.ts";
import type { CalloutHead } from "./callout-head.ts";
import { carvePolyline, ERASE_RADIUS_IN, fitCubics, requireInkPoints, PEN_KEEP_IN } from "./ink.ts";
import { splineCubics, splinePoints, type SplineKnots, type SplineMethod } from "./spline.ts";
import { isLayerHidden, isLayerLocked, LAYER_CLOUDS, LAYER_PICTURES, LAYER_SHAPES } from "./layers.ts";
import {
  constrainSegmentTo15,
  distance,
  MAX_POLY_POINTS,
  MIN_SEGMENT_IN,
  requirePoint,
  samePoint,
  snapStraight,
  wallEdges,
  DEFAULT_WALL_THICKNESS_IN,
  type Point,
} from "./geom.ts";
import {
  arcFromConstruction,
  bendLineGeom,
  ellipseFromConstruction,
  defaultHeads,
  defaultStroke,
  deleteShapeOn,
  distanceToShape,
  requireSize,
  requireViewportDrop,
  requireViewportPoint,
  rotateShapeAbout,
  turnPoint,
  type ArcConstruction,
  type Arrowheads,
  type CalloutGeom,
  type CircleConstruction,
  parsePolylineFill,
  type PolylineFill,
  type Shape,
  type StrokeStyle,
} from "./shapes.ts";
import { byLayerAfterEdit } from "./layer-style.ts";
import { traceOf, withUnderlayTrace } from "./trace.ts";

import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { trimShapeOn } from "./trim.ts";

export const DEFAULT_TEXT_WIDTH_IN = 2.4;
export const DEFAULT_TEXT_HEIGHT_IN = 0.85;
export const MIN_TEXT_IN = 0.35;

export type DrawStrokeInput = Partial<StrokeStyle>;

function refuseLocked(sheet: Sheet, verb: string): void {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error(`The Annotations Layer is locked on this Page. Unlock it in Layers to ${verb}.`);
  }
}

function strokeOf(input?: DrawStrokeInput): StrokeStyle {
  return defaultStroke(input);
}

function requireDistinct(a: Point, b: Point, label: string): void {
  if (samePoint(a, b) || distance(a, b) < MIN_SEGMENT_IN) {
    throw new Error(`${label} needs two different points`);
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

export function drawWallOn(
  sheet: Sheet,
  input: { a: Point; b: Point; stroke?: DrawStrokeInput; thicknessIn?: number },
): Sheet {
  refuseLocked(sheet, "draw");
  const a = requireViewportPoint(sheet, input.a, "Wall");
  const b = requireViewportPoint(sheet, input.b, "Wall");
  requireDistinct(a, b, "Wall");
  const edges = wallEdges(a, b, input.thicknessIn ?? DEFAULT_WALL_THICKNESS_IN);
  let next = sheet;
  for (const edge of [edges.left, edges.right]) {
    next = drawLineOn(next, { a: edge.a, b: edge.b, stroke: input.stroke });
  }
  return next;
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

/** A drawn Polyline's arc segments (polyline-arcs.ts), kept when there is one bulge per point. */
function polylineBulgesOf(bulges: readonly number[] | undefined, count: number): { bulges?: readonly number[] } {
  const list = parseBulges(bulges, count);
  return list ? { bulges: list } : {};
}

export function drawPolylineOn(
  sheet: Sheet,
  input: { points: readonly Point[]; closed?: boolean; stroke?: DrawStrokeInput; fill?: PolylineFill; source?: "osm"; bulges?: readonly number[] },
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
    geom: {
      kind: "polyline",
      points,
      closed: input.closed === true,
      ...(input.closed && parsePolylineFill(input.fill) ? { fill: input.fill } : {}),
      ...(input.closed && input.source === "osm" ? { source: "osm" as const } : {}),
      ...polylineBulgesOf(input.bulges, points.length),
    },

  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/**
 * A Polygon. A traced one (trace.ts) may carry the building axis its first
 * edge set; the Underlay keeps it when it had none, in the same undo step.
 */
export function drawPolygonOn(
  sheet: Sheet,
  input: { points: readonly Point[]; stroke?: DrawStrokeInput; fill?: PolylineFill; source?: "osm"; traceAxisDeg?: number },
): Sheet {
  const drawn = drawPolylineOn(sheet, { points: input.points, stroke: input.stroke, fill: input.fill, source: input.source, closed: true });
  const underlay = drawn.viewport.underlay;
  if (input.traceAxisDeg === undefined || !underlay || traceOf(underlay).axisDeg !== undefined) {
    return drawn;
  }
  return { ...drawn, viewport: { ...drawn.viewport, underlay: withUnderlayTrace(underlay, { axisDeg: input.traceAxisDeg }) } };
}

/**
 * The four corners of a Rectangle drawn at `turnDeg` (page y down, as a Shape's
 * turn): `a` and `b` are opposite corners, its sides run along the turn and
 * square to it, as AutoCAD's RECTANG with a Rotation draws.
 */
export function turnedRectangleCorners(a: Point, b: Point, turnDeg: number): Point[] {
  const local = turnPoint(b, -turnDeg, a);
  return [a, { xIn: local.xIn, yIn: a.yIn }, local, { xIn: a.xIn, yIn: local.yIn }].map((point, i) => (i === 0 ? point : turnPoint(point, turnDeg, a)));
}

/** A turn a Rectangle draws square at, or 0: within a hundredth of a degree of a right angle is square. */
export function rectangleTurnOf(turnDeg: number | undefined): number {
  if (turnDeg === undefined || !Number.isFinite(turnDeg)) return 0;
  const folded = ((turnDeg % 90) + 90) % 90;
  return folded < 0.01 || folded > 89.99 ? 0 : folded;
}

export function drawRectangleOn(sheet: Sheet, input: { a: Point; b: Point; stroke?: DrawStrokeInput; turnDeg?: number }): Sheet {
  refuseLocked(sheet, "draw");
  const a = requireViewportPoint(sheet, input.a, "Rectangle");
  const b = requireViewportPoint(sheet, input.b, "Rectangle");
  const turn = rectangleTurnOf(input.turnDeg);
  if (turn) {
    // At an angle it is a turned four-corner Polygon, the Shape Rotate makes of a Rectangle (isTurnedRectangle).
    const corners = turnedRectangleCorners(a, b, turn);
    const local = turnPoint(b, -turn, a);
    if (Math.abs(local.xIn - a.xIn) < MIN_SEGMENT_IN || Math.abs(local.yIn - a.yIn) < MIN_SEGMENT_IN) {
      throw new Error("Rectangle needs width and height");
    }
    corners.forEach((corner) => requireViewportPoint(sheet, corner, "Rectangle"));
    const drawn = drawPolylineOn(sheet, { points: corners, stroke: input.stroke, closed: true });
    const made = drawn.shapes[drawn.shapes.length - 1]!;
    return { ...drawn, shapes: [...drawn.shapes.slice(0, -1), { ...made, turnDeg: turn }] };
  }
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

/** The largest picture a Sheet takes, in bytes as stored (a phone photo is 2 to 5 MB). */
export const MAX_PICTURE_BYTES_BASE64 = 16 * 1024 * 1024;

/**
 * Place a photo on the Sheet, as AutoCAD's IMAGEATTACH and Visio's Insert
 * Picture: a box of its own that moves, sizes and prints like a Shape
 * (Englewood 14: a camera deck keys interior cameras to photos of where they
 * hang, each with the camera's tag called out on it).
 */
export function drawPictureOn(
  sheet: Sheet,
  input: { a: Point; b: Point; mimeType: string; bytesBase64: string; widthPx: number; heightPx: number; id?: string },
): Sheet {
  refuseLocked(sheet, "place a picture");
  const a = requireViewportPoint(sheet, input.a, "Picture");
  const b = requireViewportPoint(sheet, input.b, "Picture");
  if (Math.abs(a.xIn - b.xIn) < MIN_SEGMENT_IN || Math.abs(a.yIn - b.yIn) < MIN_SEGMENT_IN) throw new Error("A picture needs width and height");
  const mime = input.mimeType.trim().toLowerCase().replace("image/jpg", "image/jpeg");
  if (mime !== "image/jpeg" && mime !== "image/png") throw new Error("A picture is a JPEG or a PNG.");
  if (!input.bytesBase64 || input.bytesBase64.length > MAX_PICTURE_BYTES_BASE64) throw new Error("That picture is too big for a Page. Save it smaller (under about 12 MB) and place it again.");
  if (!(input.widthPx >= 1 && input.heightPx >= 1)) throw new Error("Plot can't read that picture's size.");
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_PICTURES,
    // A picture prints no outline (print-shapes.ts paints only its pixels).
    stroke: strokeOf(),
    geom: {
      kind: "image",
      a: { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn) },
      b: { xIn: Math.max(a.xIn, b.xIn), yIn: Math.max(a.yIn, b.yIn) },
      mimeType: mime,
      bytesBase64: input.bytesBase64,
      widthPx: Math.round(input.widthPx),
      heightPx: Math.round(input.heightPx),
    },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawCircleOn(
  sheet: Sheet,
  input: { construction: CircleConstruction; points: readonly Point[]; stroke?: DrawStrokeInput; turnDeg?: number },
): Sheet {
  refuseLocked(sheet, "draw");
  const points = requirePointsInViewport(sheet, input.points, input.construction === "box" ? "Ellipse" : "Circle");
  const geom = ellipseFromConstruction(input.construction, points);
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom,
  };
  // An Ellipse in a box can be turned about its middle; a circle looks the same at any turn.
  const turned = input.turnDeg && geom.kind !== "circle" ? rotateShapeAbout(shape, input.turnDeg) : shape;
  return { ...sheet, shapes: [...sheet.shapes, turned] };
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
    throw new Error("That Annotation is not on this Page");
  }
  if (current.geom.kind !== "line" && current.geom.kind !== "arrow") {
    throw new Error("Only a Line or an Arrow bends");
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
  input: { shapeId: string; stroke?: DrawStrokeInput; heads?: Partial<Arrowheads>; border?: "cloud" | "line" },
): Sheet {
  refuseLocked(sheet, "restyle");
  const current = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!current) {
    throw new Error("That Annotation is not on this Page");
  }
  const stroke = defaultStroke({ ...current.stroke, ...input.stroke, byLayer: byLayerAfterEdit(current.stroke.byLayer, input.stroke ?? {}) });
  let geom = current.geom;
  if (geom.kind === "arrow" && input.heads) {
    geom = { ...geom, heads: defaultHeads({ ...geom.heads, ...input.heads }) };
  }
  if (input.border === "cloud" && !canCloud(current)) {
    throw new Error(CLOUD_REFUSAL);
  }
  const { border: _old, ...rest } = current;
  const border = input.border === undefined ? current.border : input.border === "cloud" ? "cloud" : undefined;
  if (input.border === "cloud") geom = borderedGeom(geom);
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) => (shape.id === current.id ? { ...rest, stroke, geom, ...(border ? { border } : {}) } : shape)),
  };
}

export function constrainDrawPoint(from: Point, to: Point, shiftHeld: boolean): Point {
  return constrainSegmentTo15(from, requirePoint(to, "Draw point"), shiftHeld);
}

function requireShapeText(text: string): string {
  if (typeof text !== "string") {
    throw new Error("Type some text");
  }
  const next = text.replace(/\r\n/g, "\n").trim();
  if (next.length === 0) {
    throw new Error("Type some text");
  }
  if (next.length > 2000) {
    throw new Error("That text is too long");
  }
  return next;
}

function clampTextBox(
  sheet: Sheet,
  origin: Point,
  widthIn: number,
  heightIn: number,
): { origin: Point; widthIn: number; heightIn: number } {
  const view = viewportBoxInches(sheet);
  const size = requireSize(Math.max(widthIn, MIN_TEXT_IN), Math.max(heightIn, MIN_TEXT_IN), "Text box");
  const width = Math.min(size.widthIn, Math.max(MIN_TEXT_IN, view.w - 0.08));
  const height = Math.min(size.heightIn, Math.max(MIN_TEXT_IN, view.h - 0.08));
  const xIn = Math.min(Math.max(0.02, origin.xIn), Math.max(0.02, view.w - width - 0.02));
  const yIn = Math.min(Math.max(0.02, origin.yIn), Math.max(0.02, view.h - height - 0.02));
  return { origin: { xIn, yIn }, widthIn: width, heightIn: height };
}

export function drawPenOn(sheet: Sheet, input: { points: readonly Point[]; stroke?: DrawStrokeInput; pen?: "pro" | "calligraphy"; widths?: readonly number[] }): Sheet {
  refuseLocked(sheet, "draw");
  const points = requirePointsInViewport(sheet, requireInkPoints(input.points, "Pen", PEN_KEEP_IN), "Pen");
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "pen", points, ...(input.pen && input.widths?.length === input.points.length ? { pen: input.pen, widths: widthsOn(input.points, input.widths, points) } : {}) },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawFreehandOn(sheet: Sheet, input: { points: readonly Point[]; stroke?: DrawStrokeInput }): Sheet {
  refuseLocked(sheet, "draw");
  const points = requirePointsInViewport(sheet, requireInkPoints(input.points, "Freehand"), "Freehand");
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "curve", cubics: fitCubics(points) },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/** AutoCAD's SPLINE (spline.ts): fit points or control vertices, open or closed, kept as a curve. */
export function drawSplineOn(sheet: Sheet, input: { points: readonly Point[]; method: SplineMethod; knots: SplineKnots; closed: boolean; stroke?: DrawStrokeInput }): Sheet {
  refuseLocked(sheet, "draw");
  const points = requirePointsInViewport(sheet, splinePoints(input.points, input.closed), "Spline");
  if (points.length < (input.closed ? 3 : 2)) throw new Error(input.closed ? "A closed spline needs three points" : "A spline needs two points");
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: { kind: "curve", cubics: splineCubics(points, input), spline: true },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawCloudOn(sheet: Sheet, input: { a: Point; b: Point; stroke?: DrawStrokeInput; revision?: string }): Sheet {
  refuseLocked(sheet, "draw");
  const a = requireViewportPoint(sheet, input.a, "Cloud");
  const b = requireViewportPoint(sheet, input.b, "Cloud");
  requireCloudSize(a, b);
  const revision = cleanRevision(input.revision);
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_CLOUDS,
    stroke: strokeOf(withCloudBump(input.stroke ?? {})),
    geom: { kind: "cloud", a, b },
    ...(revision ? { revision } : {}),
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/** The number in a cloud's delta triangle. Blank takes the triangle off. */
export function setCloudRevisionOn(sheet: Sheet, input: { shapeId: string; revision: string }): Sheet {
  refuseLocked(sheet, "restyle");
  const current = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!current) throw new Error("That Annotation is not on this Page");
  if (!marksRevision(current)) throw new Error("Only a cloud shows a revision number.");
  if (typeof input.revision === "string" && input.revision.trim().length > 4) {
    throw new Error("Type a revision number of 4 characters or fewer, like 2.");
  }
  const revision = cleanRevision(input.revision);
  const { revision: _old, ...rest } = current;
  const next: Shape = { ...rest, ...(revision ? { revision } : {}) };
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === current.id ? next : shape)) };
}

/** A new box keeps the default (White with border) unless a known other background is asked for. */
function backgroundOf(value: unknown): { background?: TextBackground } {
  const background = parseTextBackground(value);
  return background && background !== "border" ? { background } : {};
}

/** A Text box or Callout's own size from an action (text-size.ts), with the side its words sit on. */
function textSizeInput(sizePt: number | undefined, align?: "left" | "center"): { sizePt?: number; align?: "left" | "center"; weight?: "regular" } {
  if (sizePt === undefined) return align === "center" ? { align } : {};
  const size = parseTextSize(sizePt);
  if (size === null) throw new Error(`Pick a text size from ${textSizeLabel(TEXT_SIZE_MIN_PT)} to ${textSizeLabel(TEXT_SIZE_MAX_PT)}`);
  // A note drawn at a size is set regular, as Schneider's plan notes are; a centered closet tag stays bold (UI audit 22).
  return { sizePt: size, ...(align ? { align } : {}), ...(align === "center" ? {} : { weight: "regular" as const }) };
}

export function drawTextOn(
  sheet: Sheet,
  input: { origin: Point; widthIn?: number; heightIn?: number; text: string; stroke?: DrawStrokeInput; background?: TextBackground; sizePt?: number; align?: "left" | "center"; look?: TextLook },
): Sheet {
  refuseLocked(sheet, "draw");
  const origin = requireViewportDrop(sheet, input.origin.xIn, input.origin.yIn, "Text box");
  const box = clampTextBox(sheet, origin, input.widthIn ?? DEFAULT_TEXT_WIDTH_IN, input.heightIn ?? DEFAULT_TEXT_HEIGHT_IN);
  const plain = fitTextGeom({ kind: "text" as const, ...box, text: requireShapeText(input.text), ...backgroundOf(input.background), ...textSizeInput(input.sizePt, input.align ?? "left") });
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    // Its weight said outright, and one line's turn, typeface and lean (text-look.ts).
    geom: input.look ? textGeomWithLook(plain, input.look) : plain,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function drawCalloutOn(
  sheet: Sheet,
  input: { tip: Point; knee?: Point; origin: Point; widthIn?: number; heightIn?: number; text: string; stroke?: DrawStrokeInput; background?: TextBackground; sizePt?: number; look?: TextLook; head?: CalloutHead },
): Sheet {
  refuseLocked(sheet, "draw");
  const tip = requireViewportPoint(sheet, input.tip, "Callout");
  const origin = requireViewportDrop(sheet, input.origin.xIn, input.origin.yIn, "Callout");
  const box = clampTextBox(sheet, origin, input.widthIn ?? DEFAULT_TEXT_WIDTH_IN, input.heightIn ?? DEFAULT_TEXT_HEIGHT_IN);
  const drawnBox = { origin: input.origin, widthIn: input.widthIn ?? DEFAULT_TEXT_WIDTH_IN, heightIn: input.heightIn ?? DEFAULT_TEXT_HEIGHT_IN };
  const knee = input.knee ? { knee: requireViewportPoint(sheet, input.knee, "Callout bend") } : {};
  const placed: CalloutGeom = { kind: "callout", tip, ...knee, ...box, text: "" };
  // A box held inside the Viewport takes its own bend with it.
  const bend = placed.knee ? calloutFollowing({ ...placed, ...drawnBox, tip: input.tip }, placed) : placed;
  const plain = fitTextGeom({ kind: "callout" as const, tip, ...(bend.knee ? { knee: bend.knee } : {}), ...box, text: requireShapeText(input.text), ...backgroundOf(input.background), ...textSizeInput(input.sizePt), ...(input.head && input.head !== "solid" ? { head: input.head } : {}) });
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: strokeOf(input.stroke),
    geom: input.look ? textGeomWithLook(plain, input.look) : plain,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function editShapeTextOn(sheet: Sheet, input: { shapeId: string; text: string }): Sheet {
  refuseLocked(sheet, "edit");
  const current = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!current) {
    throw new Error("That Annotation is not on this Page");
  }
  if (current.geom.kind !== "text" && current.geom.kind !== "callout") {
    throw new Error("Only a text box or a Callout has text to edit");
  }
  const geom = fitTextGeom({ ...current.geom, text: requireShapeText(input.text) });
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === current.id ? { ...shape, geom } : shape)) };
}

/** Kinds a drag of the eraser passes over: the building itself and placed pictures go by a click or Delete. */
const ERASE_BY_CLICK: ReadonlySet<string> = new Set(["wall", "zone", "matchline", "image"]);

/**
 * The marks a drag of the eraser takes whole: with `whole` (Survey's Full eraser), any mark it touches.
 * Without it (Partial) the eraser only cuts ink and leaves every other mark alone, as in Survey.
 */
export function erasedWhole(sheet: Sheet, path: readonly Point[], whole = false, radiusIn = ERASE_RADIUS_IN): string[] {
  if (!whole) return [];
  const steps = path.flatMap((point, index) => {
    const from = path[index - 1];
    if (!from) return [point];
    const count = Math.max(1, Math.ceil(distance(from, point) / (radiusIn / 2)));
    return Array.from({ length: count }, (_, i) => ({ xIn: from.xIn + ((point.xIn - from.xIn) * (i + 1)) / count, yIn: from.yIn + ((point.yIn - from.yIn) * (i + 1)) / count }));
  });
  return sheet.shapes
    .filter((shape) => !ERASE_BY_CLICK.has(shape.geom.kind))
    .filter((shape) => !isShapeLocked(sheet, shape) && !isLayerHidden(sheet.layerStates, shape.layerId))
    .filter((shape) => steps.some((point) => distanceToShape(point, shape) <= radiusIn + shape.stroke.weightIn / 2))
    .map((shape) => shape.id);
}

/** A drag of the eraser: Partial cuts ink where it passed; Full takes every mark it touched. */
export function partialEraseOn(sheet: Sheet, input: { path: readonly Point[]; whole?: boolean; radiusIn?: number }): Sheet {
  refuseLocked(sheet, "erase");
  if (!Array.isArray(input.path) || input.path.length < 1) {
    throw new Error("Drag over what you want to erase");
  }
  const path = input.path.map((point, index) => requirePoint(point, `Erase point ${index + 1}`));
  const radiusIn = input.radiusIn ?? ERASE_RADIUS_IN;
  if (!(radiusIn > 0)) {
    throw new Error("Eraser size must be more than 0");
  }
  const gone = erasedWhole(sheet, path, input.whole === true, radiusIn);
  const base = gone.reduce((next, id) => deleteShapeOn(next, id), sheet);
  if (input.whole) return base;
  const next: Shape[] = [];
  let carved = false;
  for (const shape of base.shapes) {
    if (shape.geom.kind !== "pen" || isShapeLocked(sheet, shape) || isLayerHidden(sheet.layerStates, shape.layerId)) {
      next.push(shape);
      continue;
    }
    const { points: ink, pen, widths } = shape.geom;
    const pieces = carvePolyline(ink, path, radiusIn);
    const same = pieces.length === 1 && pieces[0]!.length === ink.length && pieces[0]!.every((point, index) => samePoint(point, ink[index]!));
    if (same) {
      next.push(shape);
      continue;
    }
    carved = true;
    for (const [index, points] of pieces.entries()) {
      next.push({ ...shape, id: index === 0 ? shape.id : crypto.randomUUID(), geom: { kind: "pen", points, ...(pen && widths ? { pen, widths: widthsOn(ink, widths, points) } : {}) } });
    }
  }
  return carved ? { ...base, shapes: next } : base;
}

export { deleteShapeOn, snapStraight, constrainSegmentTo15, trimShapeOn };
