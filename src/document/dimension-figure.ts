// Angle, radius and diameter geometry ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft
// contributors, MIT OR Apache-2.0 (crates/render/src/dim/variants.rs: `draw_angular`, `draw_radius_or_diameter`;
// crates/engine/src/cmd/annotate/angular.rs: which quadrant a two-line pick measures).

import {
  ARROW_HALF_WIDTH_IN,
  ARROW_LENGTH_IN,
  DIMENSION_WEIGHT_IN,
  DOT_RADIUS_IN,
  EXT_GAP_IN,
  EXT_OVERSHOOT_IN,
  TEXT_GAP_IN,
  TICK_HALF_IN,
  dimensionEndMarks,
  dimensionLayout,
  dimensionTextWidthIn,
  dimensionWordsText,
  type DimensionEnds,
  type DimensionGeom,
  type DimensionMark,
} from "./dimension.ts";
import { formatDimensionLength } from "./dimension-format.ts";
import type { Point } from "./geom.ts";
import { lineCrossing, type Seg } from "./measure-geom.ts";

/**
 * Every mark a Dimension paints, whatever it measures, so the desk, the PDF
 * and the DXF draw one picture: strokes, extension lines, arcs, end marks and
 * where the words sit. Arcs run from `startRad` the way the angle grows on the
 * page (y down, so clockwise on screen), through `sweepRad`.
 */
export type DimensionArc = { readonly c: Point; readonly r: number; readonly startRad: number; readonly sweepRad: number };

export type DimensionFigure = {
  readonly lines: readonly (readonly [Point, Point])[];
  readonly ext: readonly (readonly [Point, Point])[];
  readonly arcs: readonly DimensionArc[];
  readonly marks: readonly DimensionMark[];
  readonly textAt: Point;
  readonly textDeg: number;
  readonly textSizeIn: number;
  /** Which end of the words sits on `textAt`: words off a leader start at its end. Missing is the middle. */
  readonly textAnchor?: "start" | "end";
};

const TAU = Math.PI * 2;
const CENTER_MARK_IN = 0.045;

function wrap(rad: number): number {
  return ((rad % TAU) + TAU) % TAU;
}

function angleOf(from: Point, to: Point): number {
  return Math.atan2(to.yIn - from.yIn, to.xIn - from.xIn);
}

function unit(from: Point, to: Point, fallback: Point = { xIn: 1, yIn: 0 }): Point {
  const len = Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn);
  return len > 1e-9 ? { xIn: (to.xIn - from.xIn) / len, yIn: (to.yIn - from.yIn) / len } : fallback;
}

function along(p: Point, v: Point, t: number): Point {
  return { xIn: p.xIn + v.xIn * t, yIn: p.yIn + v.yIn * t };
}

function polar(c: Point, r: number, rad: number): Point {
  return { xIn: c.xIn + Math.cos(rad) * r, yIn: c.yIn + Math.sin(rad) * r };
}

/**
 * AutoCAD's three-point angle: the arc runs from the ray to `a` round to the
 * ray to `b` when `at` lies in that sweep, else the other way round, so an arc
 * placed outside the corner measures the angle outside it (CADCraft's rule).
 */
export function angleSpan(vertex: Point, a: Point, b: Point, at: Point): { startRad: number; sweepRad: number; aFirst: boolean } {
  const ta = angleOf(vertex, a);
  const tb = angleOf(vertex, b);
  const s = wrap(tb - ta);
  if (wrap(angleOf(vertex, at) - ta) <= s) {
    return { startRad: ta, sweepRad: s, aFirst: true };
  }
  return { startRad: tb, sweepRad: TAU - s, aFirst: false };
}

/**
 * Two picked lines and where the arc goes: the corner where they meet, and a
 * point on each line on the side of the corner the arc sits in. Two crossing
 * lines make four corners; the one holding `at` is the one measured, as
 * AutoCAD's DIMANGULAR picks it. Each point is that line's far end on that
 * side, so its extension line starts where the line stops. Null when parallel.
 */
export function angleFromLines(l1: Seg, l2: Seg, at: Point): { vertex: Point; a: Point; b: Point } | null {
  const vertex = lineCrossing(l1, l2);
  if (!vertex) return null;
  const d1 = unit(l1.a, l1.b);
  const d2 = unit(l2.a, l2.b);
  const w = { xIn: at.xIn - vertex.xIn, yIn: at.yIn - vertex.yIn };
  const cross = (p: Point, q: Point): number => p.xIn * q.yIn - p.yIn * q.xIn;
  let r1 = d1;
  let r2 = d2;
  for (const s1 of [1, -1]) {
    for (const s2 of [1, -1]) {
      const p = { xIn: d1.xIn * s1, yIn: d1.yIn * s1 };
      const q = { xIn: d2.xIn * s2, yIn: d2.yIn * s2 };
      const turn = cross(p, q);
      if (cross(p, w) * turn >= 0 && cross(w, q) * turn >= 0 && w.xIn * (p.xIn + q.xIn) + w.yIn * (p.yIn + q.yIn) >= 0) {
        r1 = p;
        r2 = q;
      }
    }
  }
  const reach = (seg: Seg, r: Point): Point => {
    const t = Math.max(...[seg.a, seg.b].map((p) => (p.xIn - vertex.xIn) * r.xIn + (p.yIn - vertex.yIn) * r.yIn));
    return along(vertex, r, Math.max(t, 1e-3));
  };
  return { vertex, a: reach(l1, r1), b: reach(l2, r2) };
}

/** The angle an "angle" Dimension measures, in degrees from 0 to 360. */
export function dimensionAngleDeg(geom: DimensionGeom): number {
  const vertex = geom.vertex ?? geom.a;
  return (angleSpan(vertex, geom.a, geom.b, geom.at ?? geom.b).sweepRad * 180) / Math.PI;
}

/** Degrees the way a drawing says them: rounded to the step, no trailing zeros. */
export function formatAngleDeg(deg: number, stepDeg = 1): string {
  const step = stepDeg > 0 ? stepDeg : 1;
  const places = Math.max(0, Math.min(4, Math.ceil(-Math.log10(step) - 1e-9)));
  const rounded = Math.round(deg / step) * step;
  return `${Number(rounded.toFixed(places))}°`;
}

/** A circle's radius from a radius or diameter Dimension, paper inches. */
export function dimensionRadiusIn(geom: DimensionGeom): number {
  return Math.hypot(geom.b.xIn - geom.a.xIn, geom.b.yIn - geom.a.yIn);
}

/** The number a Dimension states, before its words: a length, an angle, or R / Ø and a length. */
export function dimensionMeasured(geom: DimensionGeom, scale: number | null): string {
  if (geom.measure === "angle") return formatAngleDeg(dimensionAngleDeg(geom), geom.roundDeg ?? 1);
  if (geom.measure === "radius") return `R ${formatDimensionLength(dimensionRadiusIn(geom), scale, geom.roundIn)}`;
  if (geom.measure === "diameter") return `Ø ${formatDimensionLength(dimensionRadiusIn(geom) * 2, scale, geom.roundIn)}`;
  return formatDimensionLength(dimensionLayout(geom).lengthIn, scale, geom.roundIn);
}

/** What a Dimension prints: its words with `<>` as the measured value, or the value alone. */
export function dimensionLabel(geom: DimensionGeom, scale: number | null): string {
  return dimensionWordsText(dimensionMeasured(geom, scale), geom.words);
}

/** One end mark with its tip at `at`, the mark's body running back along `inward`. */
export function endMarkAt(at: Point, inward: Point, ends: DimensionEnds, room: number): DimensionMark {
  const nn = { xIn: -inward.yIn, yIn: inward.xIn };
  if (ends === "dot") return { kind: "dot", at, r: DOT_RADIUS_IN };
  if (ends === "tick") {
    const t = { xIn: (inward.xIn + nn.xIn) / Math.SQRT2, yIn: (inward.yIn + nn.yIn) / Math.SQRT2 };
    return { kind: "tick", from: along(at, t, -TICK_HALF_IN), to: along(at, t, TICK_HALF_IN) };
  }
  const base = along(at, inward, Math.min(ARROW_LENGTH_IN, Math.max(room, 0.01)));
  return { kind: "arrow", points: [at, along(base, nn, ARROW_HALF_WIDTH_IN), along(base, nn, -ARROW_HALF_WIDTH_IN)] };
}

/** A text turn that reads left to right, or bottom to top. */
function readable(deg: number): number {
  if (deg >= 90 - 1e-6) return deg - 180;
  if (deg < -90 - 1e-6) return deg + 180;
  return deg;
}

/** An extension line out along a ray from where the drawn line stops to just past the arc. */
function rayExtension(vertex: Point, leg: Point, r: number): readonly [Point, Point] | null {
  const dir = unit(vertex, leg);
  const reach = Math.hypot(leg.xIn - vertex.xIn, leg.yIn - vertex.yIn);
  return r > reach + EXT_GAP_IN ? [along(vertex, dir, reach + EXT_GAP_IN), along(vertex, dir, r + EXT_OVERSHOOT_IN)] : null;
}

function angleFigure(geom: DimensionGeom): DimensionFigure {
  const vertex = geom.vertex ?? geom.a;
  const at = geom.at ?? geom.b;
  const r = Math.max(Math.hypot(at.xIn - vertex.xIn, at.yIn - vertex.yIn), 1e-3);
  const span = angleSpan(vertex, geom.a, geom.b, at);
  const end = span.startRad + span.sweepRad;
  const first = span.aFirst ? geom.a : geom.b;
  const second = span.aFirst ? geom.b : geom.a;
  const ext = [rayExtension(vertex, first, r), rayExtension(vertex, second, r)].filter((e): e is readonly [Point, Point] => e !== null);
  const room = (r * span.sweepRad) / 2;
  const marks = [
    endMarkAt(polar(vertex, r, span.startRad), { xIn: -Math.sin(span.startRad), yIn: Math.cos(span.startRad) }, geom.ends, room),
    endMarkAt(polar(vertex, r, end), { xIn: Math.sin(end), yIn: -Math.cos(end) }, geom.ends, room),
  ];
  // The words sit outside the arc at its middle, turned along it as a length's words run along its line.
  const mid = span.startRad + span.sweepRad / 2;
  const radial = { xIn: Math.cos(mid), yIn: Math.sin(mid) };
  const deg = readable((Math.atan2(Math.cos(mid), -Math.sin(mid)) * 180) / Math.PI);
  const rad = (deg * Math.PI) / 180;
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const sizeIn = geom.textPt / 72;
  const facesOut = up.xIn * radial.xIn + up.yIn * radial.yIn >= 0;
  const lift = TEXT_GAP_IN + DIMENSION_WEIGHT_IN + (facesOut ? 0 : sizeIn * 0.8);
  return {
    lines: [],
    ext,
    arcs: [{ c: vertex, r, startRad: span.startRad, sweepRad: span.sweepRad }],
    marks,
    textAt: along(polar(vertex, r, mid), radial, lift),
    textDeg: deg,
    textSizeIn: sizeIn,
  };
}

/**
 * A radius or diameter: words outside the circle hang off a leader that ends
 * at the circle with its mark; words inside sit on the line from the center
 * (radius) or across the circle (diameter). A small cross marks the center.
 */
function radialFigure(geom: DimensionGeom, text: string): DimensionFigure {
  const c = geom.a;
  const r = Math.max(dimensionRadiusIn(geom), 1e-3);
  const at = geom.at ?? geom.b;
  const u = unit(c, at, unit(c, geom.b));
  const tip = along(c, u, r);
  const outside = Math.hypot(at.xIn - c.xIn, at.yIn - c.yIn) > r;
  const lines: (readonly [Point, Point])[] = [];
  const marks: DimensionMark[] = [];
  const back = { xIn: -u.xIn, yIn: -u.yIn };
  if (geom.measure === "diameter") {
    const far = along(c, u, -r);
    lines.push([far, tip]);
    marks.push(endMarkAt(far, u, geom.ends, r), endMarkAt(tip, back, geom.ends, r));
  } else if (!outside) {
    lines.push([c, tip]);
    marks.push(endMarkAt(tip, back, geom.ends, r / 2));
  }
  if (outside) {
    lines.push([tip, at]);
    if (geom.measure !== "diameter") marks.push(endMarkAt(tip, u, geom.ends, ARROW_LENGTH_IN));
  }
  const m = CENTER_MARK_IN;
  const ext: (readonly [Point, Point])[] = [
    [{ xIn: c.xIn - m, yIn: c.yIn }, { xIn: c.xIn + m, yIn: c.yIn }],
    [{ xIn: c.xIn, yIn: c.yIn - m }, { xIn: c.xIn, yIn: c.yIn + m }],
  ];
  const sizeIn = geom.textPt / 72;
  const right = u.xIn >= 0;
  const side = outside ? (right ? 1 : -1) * TEXT_GAP_IN * 2 : 0;
  const anchor = outside ? { textAnchor: right ? ("start" as const) : ("end" as const) } : {};
  return { lines, ext, arcs: [], marks, textAt: { xIn: at.xIn + side, yIn: at.yIn + sizeIn * 0.35 }, textDeg: 0, textSizeIn: sizeIn, ...anchor };
}

/** The whole picture of a Dimension. `text` is the label it prints (dimensionLabel). */
export function dimensionFigure(geom: DimensionGeom, text: string): DimensionFigure {
  if (geom.measure === "angle") return angleFigure(geom);
  if (geom.measure === "radius" || geom.measure === "diameter") return radialFigure(geom, text);
  const layout = dimensionLayout(geom);
  return {
    lines: [[layout.lineA, layout.lineB]],
    ext: [layout.extA, layout.extB].filter((e): e is readonly [Point, Point] => e !== null),
    arcs: [],
    marks: dimensionEndMarks(layout, geom.ends),
    textAt: layout.textAt,
    textDeg: layout.textDeg,
    textSizeIn: layout.textSizeIn,
  };
}

/** Points along an arc, for hit tests, boxes and a PDF path. */
export function arcPoints(arc: DimensionArc, steps = Math.max(16, Math.ceil(arc.sweepRad / (Math.PI / 180)))): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => polar(arc.c, arc.r, arc.startRad + (arc.sweepRad * i) / steps));
}

/** The strokes of a figure as segments: lines, extension lines and each arc in short pieces. */
export function figureSegments(fig: DimensionFigure): [Point, Point][] {
  const out: [Point, Point][] = [...fig.lines, ...fig.ext].map(([p, q]) => [p, q]);
  for (const arc of fig.arcs) {
    const pts = arcPoints(arc, Math.max(8, Math.ceil(arc.sweepRad / (Math.PI / 32))));
    for (let i = 1; i < pts.length; i += 1) out.push([pts[i - 1]!, pts[i]!]);
  }
  return out;
}

/** The four corners of the words as printed, turned with them. */
export function figureTextCorners(fig: DimensionFigure, text: string, textPt: number): Point[] {
  const rad = (fig.textDeg * Math.PI) / 180;
  const r = { xIn: Math.cos(rad), yIn: Math.sin(rad) };
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const w = dimensionTextWidthIn(text, textPt);
  const [from, to] = fig.textAnchor === "start" ? [0, w] : fig.textAnchor === "end" ? [-w, 0] : [-w / 2, w / 2];
  const top = along(fig.textAt, up, fig.textSizeIn * 0.8);
  return [along(fig.textAt, r, from), along(fig.textAt, r, to), along(top, r, to), along(top, r, from)];
}

/** Every point a figure covers, words included, so a box holds all of it. */
export function figureOutline(fig: DimensionFigure, text: string, textPt: number): Point[] {
  return [...figureSegments(fig).flat(), ...figureTextCorners(fig, text, textPt)];
}
