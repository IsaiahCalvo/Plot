import { adjustHeldShape, turnHeldShapeOutline } from "../vendor/survey-feel/utils/heldShapeAdjust.js";
import { fitStroke, type StrokeFit } from "../vendor/survey-feel/utils/holdToShape.js";
import { ellipseInBox } from "./ellipse.ts";
import { turnPoint, type Arrowheads, type Point, type ShapeGeom } from "./shapes.ts";

/**
 * Hold to shape (KAL-1062). Draw with the Pen, keep holding, and the sketch
 * turns into the clean shape it looks like; keep holding and drag to size and
 * turn it. Survey, Walkthru and Plot read the sketch with the same code
 * (Survey's shapeReader.js, copied), so one sketch gives one shape in all
 * three. This file only puts Plot's inches in and Plot's Annotations out. Pure.
 */

/** A read shape, in 96ths of an inch: the page's px at 100%. */
export type InkShape = StrokeFit;

const PX = 96;
const px = (p: Point): { x: number; y: number } => ({ x: p.xIn * PX, y: p.yIn * PX });
const inches = (p: { x: number; y: number }): Point => ({ xIn: p.x / PX, yIn: p.y / PX });

/** The shape a stroke reads as at this zoom, or null to keep it as ink. */
export function inkShape(stroke: readonly Point[], zoom = 1): InkShape | null {
  return fitStroke(stroke.map(px), { scale: zoom });
}

/** The held shape sized and turned, so the spot the Pen held (`grab`) follows it to `at`. */
export function dragInkShape(shape: InkShape, grab: Point, at: Point): InkShape {
  return adjustHeldShape(shape, px(grab), px(at));
}

/** A held shape as the Annotation Plot keeps: which tool would have drawn it, and with what. */
export type InkMark =
  | { readonly kind: "line"; readonly a: Point; readonly b: Point }
  | { readonly kind: "arrow"; readonly a: Point; readonly b: Point }
  /** `a` and `b` are opposite corners of the turned box (draw.ts turnedRectangleCorners). */
  | { readonly kind: "rectangle"; readonly a: Point; readonly b: Point; readonly turnDeg: number; readonly corners: readonly Point[] }
  | { readonly kind: "circle"; readonly center: Point; readonly rim: Point; readonly r: number }
  /** `a` and `b` are the corners of its box before the turn. */
  | { readonly kind: "ellipse"; readonly a: Point; readonly b: Point; readonly turnDeg: number }
  | { readonly kind: "polygon"; readonly points: readonly Point[] };

export function inkMark(shape: InkShape): InkMark {
  if ("vertices" in shape) return { kind: "polygon", points: shape.vertices.map(inches) };
  const { start: s, end: e } = shape;
  if (shape.kind === "line" || shape.kind === "arrow") return { kind: shape.kind, a: inches(s), b: inches(e) };
  const angle = shape.angle ?? 0;
  if (shape.kind === "rect") {
    const corners = turnHeldShapeOutline([s, { x: e.x, y: s.y }, e, { x: s.x, y: e.y }], shape).map(inches);
    return { kind: "rectangle", a: corners[0]!, b: corners[2]!, turnDeg: angle % 90, corners };
  }
  const a = inches(s);
  const b = inches(e);
  const w = Math.abs(b.xIn - a.xIn);
  const h = Math.abs(b.yIn - a.yIn);
  if (Math.abs(w - h) > Math.max(w, h) * 1e-6) return { kind: "ellipse", a, b, turnDeg: angle % 180 };
  const center = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
  return { kind: "circle", center, rim: { xIn: center.xIn + w / 2, yIn: center.yIn }, r: w / 2 };
}

/** What a held shape shows as while the Pen is still down. */
export function inkMarkGeom(mark: InkMark, heads: Arrowheads): ShapeGeom {
  if (mark.kind === "line") return { kind: "line", a: mark.a, b: mark.b, mid: null };
  if (mark.kind === "arrow") return { kind: "arrow", a: mark.a, b: mark.b, mid: null, heads };
  if (mark.kind === "circle") return { kind: "circle", cx: mark.center.xIn, cy: mark.center.yIn, r: mark.r, construction: "radius" };
  if (mark.kind === "polygon") return { kind: "polyline", points: mark.points, closed: true };
  if (mark.kind === "rectangle") return mark.turnDeg ? { kind: "polyline", points: mark.corners, closed: true } : { kind: "rectangle", a: mark.a, b: mark.b };
  const geom = ellipseInBox(mark.a, mark.b);
  if (!mark.turnDeg) return geom;
  const middle = { xIn: (mark.a.xIn + mark.b.xIn) / 2, yIn: (mark.a.yIn + mark.b.yIn) / 2 };
  const turn = (p: Point): Point => turnPoint(p, mark.turnDeg, middle);
  return { ...geom, cubics: geom.cubics.map((c) => ({ p0: turn(c.p0), c1: turn(c.c1), c2: turn(c.c2), p1: turn(c.p1) })) };
}
