import type { FillStyle } from "./fill-style.ts";
import type { Point } from "./geom.ts";
import { LAYER_SHAPES } from "./layers.ts";
import { SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import { MAX_WEIGHT_IN, MIN_WEIGHT_IN, type Shape, type ShapeGeom, type StrokeStyle } from "./shapes.ts";
import type { Xy } from "./svg-matrix.ts";
import type { ItemPaint, SvgDrawing, SvgItem } from "./svg-read.ts";
import { TEXT_SIZE_MAX_PT, TEXT_SIZE_MIN_PT } from "./text-size.ts";

/**
 * An SVG drawing (svg-read.ts) as Plot Annotations on a Page: lines,
 * Polylines, Rectangles, Circles and words, each keeping its stroke color and
 * weight and its fill. It comes in at its true size (96 drawing pixels to the
 * inch, as browsers and Rayon read it) unless that is bigger than the room
 * given, then it shrinks to fit. It lands centered on `at`, kept inside the
 * Viewport.
 */

export const SVG_PX_PER_IN = 96;
/** How far a simplified outline may stray from the drawn one, paper inches. */
const SIMPLIFY_IN = 0.0015;
/** A drawing with more than this is too much for one Page. */
export const MAX_SVG_SHAPES = 5000;
export const MAX_SVG_POINTS = 80000;

export type SvgPlacement = {
  /** Where its middle lands, Viewport inches. */
  readonly at: Point;
  /** The Viewport's size, inches: the drawing stays inside it. */
  readonly room: { readonly w: number; readonly h: number };
  /** The share of the Viewport a big drawing shrinks to. */
  readonly fitShare?: number;
  readonly newId: () => string;
};

export type SvgShapes = {
  readonly shapes: readonly Shape[];
  /** Paper inches per drawing pixel; under 1/96 when it shrank to fit. */
  readonly scale: number;
  readonly shrunk: boolean;
  readonly skipped: number;
};

type Box = { x0: number; y0: number; x1: number; y1: number };

function itemPoints(item: SvgItem): readonly Xy[] {
  switch (item.kind) {
    case "poly":
      return item.points;
    case "line":
    case "box":
      return [item.a, item.b];
    case "circle":
      return [{ x: item.c.x - item.r, y: item.c.y - item.r }, { x: item.c.x + item.r, y: item.c.y + item.r }];
    case "text": {
      const w = item.text.length * item.sizePx * 0.55;
      const r = (item.rotDeg * Math.PI) / 180;
      return [item.at, { x: item.at.x + w * Math.cos(r), y: item.at.y + w * Math.sin(r) }, { x: item.at.x, y: item.at.y - item.sizePx }];
    }
  }
}

function boundsOf(items: readonly SvgItem[]): Box | null {
  let box: Box | null = null;
  for (const item of items) {
    for (const p of itemPoints(item)) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      box = box ? { x0: Math.min(box.x0, p.x), y0: Math.min(box.y0, p.y), x1: Math.max(box.x1, p.x), y1: Math.max(box.y1, p.y) } : { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    }
  }
  return box;
}

/** Douglas–Peucker on an open run of points. */
export function simplify(points: readonly Point[], tol: number): Point[] {
  if (points.length <= 2) return [...points];
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const a = points[i]!;
    const b = points[j]!;
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    let far = -1;
    let best = tol;
    for (let k = i + 1; k < j; k += 1) {
      const p = points[k]!;
      const d = len < 1e-12 ? Math.hypot(p.xIn - a.xIn, p.yIn - a.yIn) : Math.abs((b.xIn - a.xIn) * (a.yIn - p.yIn) - (a.xIn - p.xIn) * (b.yIn - a.yIn)) / len;
      if (d > best) {
        best = d;
        far = k;
      }
    }
    if (far >= 0) {
      keep[far] = true;
      stack.push([i, far], [far, j]);
    }
  }
  return points.filter((_, k) => keep[k]);
}

/** A closed ring simplified with its start kept (the ring is cut at its farthest point so DP has two ends). */
function simplifyRing(points: readonly Point[], tol: number): Point[] {
  if (points.length <= 3) return [...points];
  const a = points[0]!;
  let far = 1;
  for (let k = 2; k < points.length; k += 1) {
    if (Math.hypot(points[k]!.xIn - a.xIn, points[k]!.yIn - a.yIn) > Math.hypot(points[far]!.xIn - a.xIn, points[far]!.yIn - a.yIn)) far = k;
  }
  const first = simplify(points.slice(0, far + 1), tol);
  const second = simplify([...points.slice(far), a], tol);
  return [...first, ...second.slice(1, -1)];
}

const round = (n: number): number => Math.round(n * 1e5) / 1e5;

function strokeOf(paint: ItemPaint, scale: number): StrokeStyle {
  // A fill-only outline (most logos) takes a hairline in its fill color, so it reads as one solid piece.
  const ink = paint.stroke ?? paint.fill;
  const weightIn = paint.stroke ? Math.min(MAX_WEIGHT_IN, Math.max(MIN_WEIGHT_IN, paint.strokeWidth * scale)) : MIN_WEIGHT_IN;
  const alpha = (ink?.alpha ?? 1) * paint.opacity;
  const dash = paint.stroke && paint.dash.some((n) => n > 0) ? paint.dash.map((n) => round(n * scale)) : [];
  return { weightIn: round(weightIn), dash, color: ink?.color ?? "#000000", ...(alpha < 1 ? { opacity: Math.round(alpha * 100) / 100 } : {}) };
}

function fillOf(paint: ItemPaint): FillStyle | undefined {
  if (!paint.fill) return undefined;
  const alpha = paint.fill.alpha * paint.opacity;
  return { kind: "solid", color: paint.fill.color, ...(alpha < 1 ? { opacity: Math.round(alpha * 100) / 100 } : {}) };
}

function textShape(item: Extract<SvgItem, { kind: "text" }>, to: (p: Xy) => Point, scale: number, id: string): Shape {
  const sizePt = Math.min(TEXT_SIZE_MAX_PT, Math.max(TEXT_SIZE_MIN_PT, Math.round(item.sizePx * scale * 72 * 100) / 100));
  const sizeIn = sizePt / 72;
  const lineIn = (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
  const base = to(item.at);
  // Lifted words print their baseline this far below the box's top (print-lifted-text.ts).
  const drop = SHAPE_TEXT_PAD_Y_IN + (lineIn - sizeIn) / 2 + sizeIn * 0.8;
  const turn = Math.round(item.rotDeg * 100) / 100;
  return {
    id,
    layerId: LAYER_SHAPES,
    stroke: { weightIn: MIN_WEIGHT_IN, dash: [], color: item.color, ...(item.opacity < 1 ? { opacity: Math.round(item.opacity * 100) / 100 } : {}) },
    geom: {
      kind: "text",
      origin: { xIn: round(base.xIn - SHAPE_TEXT_PAD_X_IN), yIn: round(base.yIn - drop) },
      widthIn: round(item.text.length * sizeIn * 0.55 + 2 * SHAPE_TEXT_PAD_X_IN),
      heightIn: round(lineIn + 2 * SHAPE_TEXT_PAD_Y_IN),
      text: item.text,
      background: "none",
      sizePt,
      align: "left",
      face: item.bold ? "bold" : "regular",
      family: "arial",
      ...(item.italic ? { italic: true as const } : {}),
      ...(turn ? { rotDeg: turn } : {}),
    },
  };
}

function geomOf(item: Exclude<SvgItem, { kind: "text" }>, to: (p: Xy) => Point, scale: number): ShapeGeom | null {
  const pt = (p: Point): Point => ({ xIn: round(p.xIn), yIn: round(p.yIn) });
  switch (item.kind) {
    case "line":
      return { kind: "line", a: pt(to(item.a)), b: pt(to(item.b)), mid: null };
    case "box": {
      const a = to(item.a);
      const b = to(item.b);
      return { kind: "rectangle", a: pt({ xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn) }), b: pt({ xIn: Math.max(a.xIn, b.xIn), yIn: Math.max(a.yIn, b.yIn) }) };
    }
    case "circle": {
      const c = to(item.c);
      return { kind: "circle", cx: round(c.xIn), cy: round(c.yIn), r: round(item.r * scale), construction: "radius" };
    }
    case "poly": {
      const mapped = item.points.map(to);
      const points = (item.closed ? simplifyRing(mapped, SIMPLIFY_IN) : simplify(mapped, SIMPLIFY_IN)).map(pt);
      if (points.length < 2) return null;
      if (points.length === 2 || (item.closed && points.length < 3)) return { kind: "line", a: points[0]!, b: points[1]!, mid: null };
      const holes = (item.holes ?? []).map((ring) => simplifyRing(ring.map(to), SIMPLIFY_IN).map(pt)).filter((ring) => ring.length >= 3);
      return { kind: "polyline", points, closed: item.closed, ...(item.closed && holes.length ? { holes } : {}) };
    }
  }
}

function pointCount(shape: Shape): number {
  return shape.geom.kind === "polyline" ? shape.geom.points.length + (shape.geom.holes ?? []).reduce((n, r) => n + r.length, 0) : 2;
}

const NOTHING = "This SVG has no lines, shapes or words Plot can place.";
const TOO_DETAILED = "This SVG is too detailed for one Page. Simplify it first.";

/** The drawing as Shapes, or throws plain words when there is nothing to place or too much. */
export function svgShapes(drawing: SvgDrawing, place: SvgPlacement): SvgShapes {
  const items = drawing.items;
  const box = boundsOf(items);
  if (!box || items.length === 0) throw new Error(NOTHING);
  if (items.length > MAX_SVG_SHAPES) throw new Error(`This SVG has ${items.length.toLocaleString("en-US")} parts. Plot places up to ${MAX_SVG_SHAPES.toLocaleString("en-US")}. Simplify it first.`);
  const raw = items.reduce((sum, item) => sum + (item.kind === "poly" ? item.points.length : 2), 0);
  if (raw > MAX_SVG_POINTS * 4) throw new Error(TOO_DETAILED);
  const share = place.fitShare ?? 0.8;
  const w = Math.max(box.x1 - box.x0, 1e-6);
  const h = Math.max(box.y1 - box.y0, 1e-6);
  const scale = Math.min(1 / SVG_PX_PER_IN, (place.room.w * share) / w, (place.room.h * share) / h);
  const halfW = (w * scale) / 2;
  const halfH = (h * scale) / 2;
  const cx = Math.min(Math.max(place.at.xIn, halfW), place.room.w - halfW);
  const cy = Math.min(Math.max(place.at.yIn, halfH), place.room.h - halfH);
  const mx = (box.x0 + box.x1) / 2;
  const my = (box.y0 + box.y1) / 2;
  const to = (p: Xy): Point => ({ xIn: cx + (p.x - mx) * scale, yIn: cy + (p.y - my) * scale });
  const shapes: Shape[] = [];
  for (const item of items) {
    if (item.kind === "text") {
      shapes.push(textShape(item, to, scale, place.newId()));
      continue;
    }
    const geom = geomOf(item, to, scale);
    if (!geom) continue;
    const filled = geom.kind === "polyline" ? geom.closed : geom.kind !== "line";
    const fill = filled ? fillOf(item) : undefined;
    shapes.push({ id: place.newId(), layerId: LAYER_SHAPES, stroke: strokeOf(item, scale), geom, ...(fill ? { fill } : {}) });
  }
  if (shapes.length === 0) throw new Error(NOTHING);
  if (shapes.reduce((sum, s) => sum + pointCount(s), 0) > MAX_SVG_POINTS) throw new Error(TOO_DETAILED);
  return { shapes, scale, shrunk: scale < 1 / SVG_PX_PER_IN, skipped: drawing.skipped };
}
