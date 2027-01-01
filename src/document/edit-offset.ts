import { isLayerLocked } from "./layers.ts";
import { hasArcs, offsetBulged, signedSideOfBulged, withBulges } from "./polyline-arcs.ts";
import { distance, MIN_SEGMENT_IN, offsetSegment, projectOnSegment, signedOffset, type Point } from "./geom.ts";
import { ellipseCenter, isEllipse, type EllipseGeom } from "./ellipse.ts";
import { newShapeId } from "./edit-shared.ts";
import { requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's OFFSET (control sweep 5): a parallel copy of a Line, a Polyline, a
 * Rectangle, a Circle or an Arc, on the side he clicks. With a typed distance
 * the click only says which side; without one the copy runs through the click.
 * The copy keeps the original's Layer, line and fill, as AutoCAD's does.
 */

export const OFFSET_KINDS = ["line", "wall", "polyline", "rectangle", "circle", "arc"] as const;

const OFFSET_NAMES = "a Line, a Wall, a Polyline, a Rectangle, a Circle, an Ellipse, or an Arc";

/** What a refused Offset pick is called, so the note names it (D#9: an Arrow click did nothing, silently). */
const OFFSET_REFUSED: Readonly<Record<string, string>> = {
  arrow: "an Arrow", text: "a Text box", callout: "a Callout", cloud: "a Cloud", dimension: "a Dimension", polygon: "a Polygon",
  curve: "a curve", pen: "Pen ink", freehand: "Freehand ink", spline: "a Spline", zone: "a Location", divider: "a Location divider", pathway: "a Pathway",
};

/** Not a "Click ..." line: those are the command bar's own, and stay off the toast. */
export function offsetRefusal(kind: string): string {
  return `Offset can't copy ${OFFSET_REFUSED[kind] ?? "that Annotation"}. Pick a Line, Wall, Polyline, Rectangle, Circle, Ellipse or Arc`;
}

export function canOffset(shape: Pick<Shape, "geom">): boolean {
  return (OFFSET_KINDS as readonly string[]).includes(shape.geom.kind) || isEllipse(shape.geom);
}

/** The miter point where two offset segments meet; their shared end when they run parallel. */
function meet(p: { a: Point; b: Point }, q: { a: Point; b: Point }): Point {
  const r = { x: p.b.xIn - p.a.xIn, y: p.b.yIn - p.a.yIn };
  const s = { x: q.b.xIn - q.a.xIn, y: q.b.yIn - q.a.yIn };
  const cross = r.x * s.y - r.y * s.x;
  if (Math.abs(cross) < 1e-9) return p.b;
  const t = ((q.a.xIn - p.a.xIn) * s.y - (q.a.yIn - p.a.yIn) * s.x) / cross;
  return { xIn: p.a.xIn + r.x * t, yIn: p.a.yIn + r.y * t };
}

/** The side of the run nearest the click, signed as `signedOffset` signs it, and how far. */
function nearestSide(points: readonly Point[], closed: boolean, through: Point): number {
  let best = { gap: Infinity, signed: 0 };
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    if (distance(a, b) < MIN_SEGMENT_IN) continue;
    const gap = distance(projectOnSegment(through, a, b).point, through);
    if (gap < best.gap) best = { gap, signed: signedOffset(a, b, through) };
  }
  return best.signed;
}

function offsetRun(points: readonly Point[], closed: boolean, d: number): Point[] {
  const runs: { a: Point; b: Point }[] = [];
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    if (distance(a, b) >= MIN_SEGMENT_IN) runs.push(offsetSegment(a, b, d));
  }
  if (runs.length === 0) throw new Error("That Polyline has no length to offset");
  if (!closed) return [runs[0]!.a, ...runs.slice(1).map((run, i) => meet(runs[i]!, run)), runs.at(-1)!.b];
  return runs.map((run, i) => meet(runs[(i + runs.length - 1) % runs.length]!, run));
}

/**
 * An Ellipse grown or shrunk by one distance all round (the Circle button draws one by default, and Offset refused
 * it, KAL-1016). A turned Ellipse keeps its turn: its two axes come off its own ends.
 */
function offsetEllipse(g: EllipseGeom, through: Point, distanceIn: number | null): EllipseGeom {
  const c = ellipseCenter(g);
  const axis = (p: Point) => ({ x: p.xIn - c.xIn, y: p.yIn - c.yIn });
  const u = axis(g.cubics[0]!.p0);
  const v = axis(g.cubics[1]!.p0);
  const rx = Math.hypot(u.x, u.y);
  const ry = Math.hypot(v.x, v.y);
  if (!(rx > MIN_SEGMENT_IN && ry > MIN_SEGMENT_IN)) throw new Error("That Ellipse is too small to offset");
  const along = (p: Point) => {
    const q = axis(p);
    return { x: (q.x * u.x + q.y * u.y) / rx, y: (q.x * v.x + q.y * v.y) / ry };
  };
  const at = along(through);
  // Above 1 the click is outside the Ellipse grown by `d`.
  const past = (d: number) => Math.hypot(at.x / (rx + d), at.y / (ry + d)) > 1;
  const least = -Math.min(rx, ry);
  let d: number;
  if (distanceIn !== null) d = past(0) ? distanceIn : -distanceIn;
  else {
    let lo = least;
    let hi = Math.hypot(at.x, at.y);
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (past(mid)) lo = mid;
      else hi = mid;
    }
    d = hi;
  }
  if (Math.abs(d) < MIN_SEGMENT_IN) throw new Error("Click off the Ellipse to set the offset");
  if (d - least < MIN_SEGMENT_IN) throw new Error("That offset is bigger than the Ellipse");
  const move = (p: Point): Point => {
    const q = along(p);
    const x = (q.x * (rx + d)) / rx;
    const y = (q.y * (ry + d)) / ry;
    return { xIn: c.xIn + (x * u.x) / rx + (y * v.x) / ry, yIn: c.yIn + (x * u.y) / rx + (y * v.y) / ry };
  };
  return { ...g, cubics: g.cubics.map((cubic) => ({ p0: move(cubic.p0), c1: move(cubic.c1), c2: move(cubic.c2), p1: move(cubic.p1) })) };
}

/** The copy's geometry: `distanceIn` when typed, else as far as the click. */
function offsetGeom(shape: Shape, through: Point, distanceIn: number | null): Shape["geom"] {
  const g = shape.geom;
  if (g.kind === "line") {
    const signed = signedOffset(g.a, g.b, through);
    const d = distanceIn === null ? signed : Math.sign(signed || 1) * distanceIn;
    if (Math.abs(d) < MIN_SEGMENT_IN) throw new Error("Click off the Line to set the offset");
    const edge = offsetSegment(g.a, g.b, d);
    return { ...g, a: edge.a, b: edge.b, mid: g.mid ? offsetSegment(g.a, g.mid, d).b : null };
  }
  if (g.kind === "wall") {
    // A parallel Wall of the same build, as OFFSET copies any line. Its doors and windows stay with the
    // first Wall. A click on a Wall then a side did nothing and said nothing (Calvary B02, 2026-11-10).
    const signed = signedOffset(g.a, g.b, through);
    const d = distanceIn === null ? signed : Math.sign(signed || 1) * distanceIn;
    if (Math.abs(d) < MIN_SEGMENT_IN) throw new Error("Click off the Wall to set the offset");
    const edge = offsetSegment(g.a, g.b, d);
    return { ...g, a: edge.a, b: edge.b, openings: [] };
  }
  if (g.kind === "polyline" && hasArcs(g)) {
    const signed = signedSideOfBulged(g, through);
    const d = distanceIn === null ? signed : Math.sign(signed || 1) * distanceIn;
    if (Math.abs(d) < MIN_SEGMENT_IN) throw new Error("Click off the Polyline to set the offset");
    const moved = offsetBulged(g, d);
    return withBulges({ ...g, points: moved.points }, moved.bulges);
  }
  if (g.kind === "polyline") {
    const signed = nearestSide(g.points, g.closed, through);
    const d = distanceIn === null ? signed : Math.sign(signed || 1) * distanceIn;
    if (Math.abs(d) < MIN_SEGMENT_IN) throw new Error("Click off the Polyline to set the offset");
    return { ...g, points: offsetRun(g.points, g.closed, d) };
  }
  if (g.kind === "rectangle") {
    const x0 = Math.min(g.a.xIn, g.b.xIn);
    const x1 = Math.max(g.a.xIn, g.b.xIn);
    const y0 = Math.min(g.a.yIn, g.b.yIn);
    const y1 = Math.max(g.a.yIn, g.b.yIn);
    const inside = through.xIn > x0 && through.xIn < x1 && through.yIn > y0 && through.yIn < y1;
    const gap = Math.min(...[through.xIn - x0, x1 - through.xIn, through.yIn - y0, y1 - through.yIn].map(Math.abs));
    const out = inside ? -(distanceIn ?? gap) : distanceIn ?? Math.max(Math.abs(Math.min(0, through.xIn - x0, x1 - through.xIn)), Math.abs(Math.min(0, through.yIn - y0, y1 - through.yIn)));
    if (Math.abs(out) < MIN_SEGMENT_IN) throw new Error("Click off the Rectangle to set the offset");
    if (x1 - x0 + 2 * out < MIN_SEGMENT_IN || y1 - y0 + 2 * out < MIN_SEGMENT_IN) throw new Error("That offset is bigger than the Rectangle");
    return { ...g, a: { xIn: x0 - out, yIn: y0 - out }, b: { xIn: x1 + out, yIn: y1 + out } };
  }
  if (isEllipse(g)) return offsetEllipse(g, through, distanceIn);
  if (g.kind === "circle" || g.kind === "arc") {
    const reach = Math.hypot(through.xIn - g.cx, through.yIn - g.cy);
    const r = distanceIn === null ? reach : reach < g.r ? g.r - distanceIn : g.r + distanceIn;
    if (Math.abs(r - g.r) < MIN_SEGMENT_IN) throw new Error(`Click off the ${g.kind === "arc" ? "Arc" : "Circle"} to set the offset`);
    if (!(r > MIN_SEGMENT_IN)) throw new Error(`That offset is bigger than the ${g.kind === "arc" ? "Arc" : "Circle"}`);
    return { ...g, r };
  }
  throw new Error(`Offset works on ${OFFSET_NAMES}`);
}

/** The copy Offset would make through `through`, for the preview while he picks the side (D#9). Null where it can't. */
export function offsetPreview(shape: Shape, through: Point, distanceIn: number | null): Shape | null {
  if (!canOffset(shape)) return null;
  try {
    return { ...shape, geom: offsetGeom(shape, through, distanceIn) } as Shape;
  } catch {
    return null;
  }
}

export function offsetShapeOn(sheet: Sheet, input: { shapeId: string; through: Point; distanceIn?: number | null }): { sheet: Sheet; made: Shape } {
  const shape = sheet.shapes.find((item) => item.id === input.shapeId);
  if (!shape) throw new Error("That Annotation is not on this Page");
  if (!canOffset(shape)) throw new Error(`Offset works on ${OFFSET_NAMES}`);
  if (isLayerLocked(sheet.layerStates, shape.layerId)) throw new Error("That Annotation's Layer is locked on this Page. Unlock it in Layers to offset it.");
  const through = requireViewportPoint(sheet, input.through, "Offset");
  const typed = input.distanceIn ?? null;
  if (typed !== null && !(typed > 0 && Number.isFinite(typed))) throw new Error("Type an offset above 0");
  const made: Shape = { ...shape, id: newShapeId(), geom: offsetGeom(shape, through, typed) } as Shape;
  return { sheet: { ...sheet, shapes: [...sheet.shapes, made] }, made };
}
