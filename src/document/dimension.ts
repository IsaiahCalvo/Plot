import { requireFinite, requirePoint, type Point } from "./geom.ts";
import { dimensionFigure, figureOutline, figureSegments } from "./dimension-figure.ts";

/**
 * A Dimension: a Shape that states the distance between two points, drawn the
 * way a drafter draws one — two extension lines, a dimension line with arrow,
 * tick or dot ends, and the length above it in feet and inches read through the
 * Sheet's Drawing Scale. Rayon's flow (docs/research/rayon-live-study.md §7):
 * "Set start point", "Set end point or type distance", "Place dimension".
 *
 * Every length here is in Viewport inches, like every other Shape. Nothing in
 * this file knows the DOM or the PDF; the screen and the print both read
 * `dimensionLayout` so they cannot disagree.
 */

export type DimensionEnds = "arrow" | "tick" | "dot";

/** What an end is tied to: a Shape's vertex, a Shape segment's middle, or a Device's center. */
export type DimensionLink =
  | { readonly kind: "vertex"; readonly shapeId: string; readonly index: number }
  | { readonly kind: "mid"; readonly shapeId: string; readonly index: number }
  | { readonly kind: "device"; readonly deviceId: string };

/**
 * What a Dimension measures besides a length (AutoCAD's DIMANGULAR, DIMRADIUS,
 * DIMDIAMETER). Missing means a length, so every job from before reads as one.
 */
export type DimensionMeasure = "angle" | "radius" | "diameter";

export const DIMENSION_MEASURES: readonly DimensionMeasure[] = ["angle", "radius", "diameter"];

export function isDimensionMeasure(value: unknown): value is DimensionMeasure {
  return value === "angle" || value === "radius" || value === "diameter";
}

export type DimensionGeom = {
  readonly kind: "dimension";
  readonly a: Point;
  readonly b: Point;
  /** Null: aligned with a→b. A number: the dimension line's fixed direction (0 is horizontal). */
  readonly angleRad: number | null;
  /** Signed distance, paper inches, from `a` to the dimension line along its normal. */
  readonly offsetIn: number;
  readonly textPt: number;
  readonly ends: DimensionEnds;
  /** The real-world step the length rounds to, in inches (1/8 means eighths). */
  readonly roundIn: number;
  readonly aLink: DimensionLink | null;
  readonly bLink: DimensionLink | null;
  /**
   * AutoCAD's text override: words printed in place of the length. `<>` stands
   * for the measured length, so `<> TYP.` reads `12'-6" TYP.`. Missing means
   * the length alone; old jobs have no such field.
   */
  readonly words?: string;
  /**
   * Missing: the length from `a` to `b`. "angle": the angle at `vertex`
   * between the rays out to `a` and `b`, its arc drawn through `at`.
   * "radius" and "diameter": a circle centered on `a` passing through `b`,
   * the leader running out to the words at `at`.
   */
  readonly measure?: DimensionMeasure;
  readonly vertex?: Point;
  readonly at?: Point;
  /** An angle's rounding step in degrees (AutoCAD's DIMADEC); missing is 1°. */
  readonly roundDeg?: number;
};

export type DimensionStyle = Pick<DimensionGeom, "textPt" | "ends" | "roundIn">;

export const DIMENSION_TEXT_PT = [6, 8, 10, 12, 14] as const;
export const DIMENSION_ROUND_IN = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1] as const;
export const DEFAULT_DIMENSION_STYLE: DimensionStyle = { textPt: 8, ends: "arrow", roundIn: 1 / 8 };
export const DEFAULT_DIMENSION_OFFSET_IN = 0.35;
export const DIMENSION_WEIGHT_IN = 0.008;
export const DIMENSION_WORDS_MAX = 80;
export const DIMENSION_ROUND_DEG = [1, 0.5, 0.1, 0.01] as const;

/** Words as saved: trimmed, capped, and undefined when empty so the field stays out of the PLT. */
export function cleanDimensionWords(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const words = value.replace(/\s+/g, " ").trim().slice(0, DIMENSION_WORDS_MAX);
  return words ? words : undefined;
}

/** The label a Dimension shows: its words with `<>` as the measured length, or the length alone. */
export function dimensionWordsText(measured: string, words: string | undefined): string {
  return words ? words.replaceAll("<>", measured) : measured;
}

/** Paper gaps, in inches, as a drafter spaces them. */
export const EXT_GAP_IN = 1 / 16;
export const EXT_OVERSHOOT_IN = 3 / 32;
export const TEXT_GAP_IN = 1 / 32;
export const ARROW_LENGTH_IN = 0.09;
export const ARROW_HALF_WIDTH_IN = 0.028;
export const TICK_HALF_IN = 0.05;
export const DOT_RADIUS_IN = 0.022;

export type DimensionLayout = {
  /** Unit vector along the dimension line, and its normal (y is down the page). */
  readonly u: Point;
  readonly n: Point;
  /** Where the dimension line meets each extension line. */
  readonly lineA: Point;
  readonly lineB: Point;
  readonly extA: readonly [Point, Point] | null;
  readonly extB: readonly [Point, Point] | null;
  /** The measured length, paper inches. */
  readonly lengthIn: number;
  /** Text baseline center, and the turn in degrees (screen, y down) it reads at. */
  readonly textAt: Point;
  readonly textDeg: number;
  readonly textSizeIn: number;
};

function sub(a: Point, b: Point): Point {
  return { xIn: a.xIn - b.xIn, yIn: a.yIn - b.yIn };
}

function dot(a: Point, b: Point): number {
  return a.xIn * b.xIn + a.yIn * b.yIn;
}

function along(p: Point, v: Point, t: number): Point {
  return { xIn: p.xIn + v.xIn * t, yIn: p.yIn + v.yIn * t };
}

/** The dimension line's direction for these ends: aligned follows a→b. */
export function dimensionDirection(a: Point, b: Point, angleRad: number | null): Point {
  if (angleRad !== null) {
    return { xIn: Math.cos(angleRad), yIn: Math.sin(angleRad) };
  }
  const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  return len > 1e-9 ? { xIn: (b.xIn - a.xIn) / len, yIn: (b.yIn - a.yIn) / len } : { xIn: 1, yIn: 0 };
}

function normalOf(u: Point): Point {
  return { xIn: -u.yIn, yIn: u.xIn };
}

function extension(from: Point, to: Point, n: Point, fallbackSign: number): readonly [Point, Point] | null {
  const d = dot(sub(to, from), n);
  if (Math.abs(d) < EXT_GAP_IN) {
    return null;
  }
  const sign = Math.sign(d) || fallbackSign || 1;
  return [along(from, n, sign * EXT_GAP_IN), along(to, n, sign * EXT_OVERSHOOT_IN)];
}

/** Every mark a Dimension paints, in Viewport inches. The screen and the PDF both draw this. */
export function dimensionLayout(geom: Pick<DimensionGeom, "a" | "b" | "angleRad" | "offsetIn" | "textPt">): DimensionLayout {
  const u = dimensionDirection(geom.a, geom.b, geom.angleRad);
  const n = normalOf(u);
  const lineA = along(geom.a, n, geom.offsetIn);
  const lineB = along(geom.b, n, geom.offsetIn + dot(sub(geom.a, geom.b), n));
  const sign = Math.sign(geom.offsetIn);
  const extA = extension(geom.a, lineA, n, sign);
  const extB = extension(geom.b, lineB, n, sign);
  const lengthIn = Math.abs(dot(sub(geom.b, geom.a), u));
  // Text reads left to right, or bottom to top on a vertical run, and sits above the line.
  let deg = (Math.atan2(u.yIn, u.xIn) * 180) / Math.PI;
  if (deg >= 90 - 1e-6) {
    deg -= 180;
  } else if (deg < -90 - 1e-6) {
    deg += 180;
  }
  const rad = (deg * Math.PI) / 180;
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const mid = { xIn: (lineA.xIn + lineB.xIn) / 2, yIn: (lineA.yIn + lineB.yIn) / 2 };
  return {
    u,
    n,
    lineA,
    lineB,
    extA,
    extB,
    lengthIn,
    textAt: along(mid, up, TEXT_GAP_IN + DIMENSION_WEIGHT_IN),
    textDeg: deg,
    textSizeIn: geom.textPt / 72,
  };
}

/** One painted end mark. A tick is a stroke; an arrow and a dot are filled. */
export type DimensionMark =
  | { readonly kind: "arrow"; readonly points: readonly [Point, Point, Point] }
  | { readonly kind: "tick"; readonly from: Point; readonly to: Point }
  | { readonly kind: "dot"; readonly at: Point; readonly r: number };

export function dimensionEndMarks(layout: DimensionLayout, ends: DimensionEnds): DimensionMark[] {
  const span = Math.hypot(layout.lineB.xIn - layout.lineA.xIn, layout.lineB.yIn - layout.lineA.yIn);
  const w = span > 1e-9 ? { xIn: (layout.lineB.xIn - layout.lineA.xIn) / span, yIn: (layout.lineB.yIn - layout.lineA.yIn) / span } : layout.u;
  const nn = normalOf(w);
  const out: DimensionMark[] = [];
  for (const [at, sign] of [[layout.lineA, 1], [layout.lineB, -1]] as const) {
    if (ends === "dot") {
      out.push({ kind: "dot", at, r: DOT_RADIUS_IN });
    } else if (ends === "tick") {
      const t = { xIn: (w.xIn + nn.xIn) / Math.SQRT2, yIn: (w.yIn + nn.yIn) / Math.SQRT2 };
      out.push({ kind: "tick", from: along(at, t, -TICK_HALF_IN), to: along(at, t, TICK_HALF_IN) });
    } else {
      const base = along(at, w, sign * Math.min(ARROW_LENGTH_IN, span / 2));
      out.push({ kind: "arrow", points: [at, along(base, nn, ARROW_HALF_WIDTH_IN), along(base, nn, -ARROW_HALF_WIDTH_IN)] });
    }
  }
  return out;
}

/** A rough width for the text, for boxes and hit tests: Arial digits run about 0.56 em. */
export function dimensionTextWidthIn(text: string, textPt: number): number {
  return text.length * 0.56 * (textPt / 72);
}

/** The strokes a Dimension paints, as segments: the dimension line and both extension lines. */
export function dimensionSegments(geom: DimensionGeom): [Point, Point][] {
  if (geom.measure) {
    return figureSegments(dimensionFigure(geom, ""));
  }
  const layout = dimensionLayout(geom);
  const out: [Point, Point][] = [[layout.lineA, layout.lineB]];
  if (layout.extA) {
    out.push([layout.extA[0], layout.extA[1]]);
  }
  if (layout.extB) {
    out.push([layout.extB[0], layout.extB[1]]);
  }
  return out;
}

/** Every point a Dimension covers, text included, so its box holds all of it. */
export function dimensionOutline(geom: DimensionGeom, text = dimensionWordsText(geom.measure === "angle" ? "000.0°" : geom.measure ? "R 00'-00 0/0\"" : "00'-00 0/0\"", geom.words)): Point[] {
  if (geom.measure) {
    return figureOutline(dimensionFigure(geom, text), text, geom.textPt);
  }
  const layout = dimensionLayout(geom);
  const rad = (layout.textDeg * Math.PI) / 180;
  const r = { xIn: Math.cos(rad), yIn: Math.sin(rad) };
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const half = dimensionTextWidthIn(text, geom.textPt) / 2;
  const top = along(layout.textAt, up, layout.textSizeIn * 0.8);
  return [
    geom.a,
    geom.b,
    layout.lineA,
    layout.lineB,
    along(layout.textAt, r, -half),
    along(layout.textAt, r, half),
    along(top, r, -half),
    along(top, r, half),
  ];
}

/** Carry a Dimension through any affine move of the page: move, turn, flip, scale. */
export function mapDimension(geom: DimensionGeom, map: (point: Point) => Point): DimensionGeom {
  if (geom.measure) {
    // Every part is a point, so any move of the page carries it whole.
    return { ...geom, a: map(geom.a), b: map(geom.b), ...(geom.vertex ? { vertex: map(geom.vertex) } : {}), ...(geom.at ? { at: map(geom.at) } : {}) };
  }
  const layout = dimensionLayout(geom);
  const a = map(geom.a);
  const b = map(geom.b);
  let angleRad = geom.angleRad;
  if (angleRad !== null) {
    const tip = map(along(geom.a, layout.u, 1));
    angleRad = Math.atan2(tip.yIn - a.yIn, tip.xIn - a.xIn);
  }
  const n = normalOf(dimensionDirection(a, b, angleRad));
  const offsetIn = dot(sub(map(layout.lineA), a), n);
  return { ...geom, a, b, angleRad, offsetIn };
}

/** Where the dimension line sits for a placement cursor: its signed distance from `a`. */
export function offsetForCursor(a: Point, b: Point, angleRad: number | null, cursor: Point): number {
  const n = normalOf(dimensionDirection(a, b, angleRad));
  return dot(sub(cursor, a), n);
}

/**
 * AutoCAD's DIMLINEAR rule for a linear (not aligned) Dimension: drag above or
 * below the two points for a horizontal one, off to a side for a vertical one.
 */
export function linearAngleForCursor(a: Point, b: Point, cursor: Point): number {
  const outX = cursor.xIn < Math.min(a.xIn, b.xIn) || cursor.xIn > Math.max(a.xIn, b.xIn);
  const outY = cursor.yIn < Math.min(a.yIn, b.yIn) || cursor.yIn > Math.max(a.yIn, b.yIn);
  if (outY && !outX) {
    return 0;
  }
  if (outX && !outY) {
    return Math.PI / 2;
  }
  return Math.abs(b.xIn - a.xIn) >= Math.abs(b.yIn - a.yIn) ? 0 : Math.PI / 2;
}

function parseLink(value: unknown): DimensionLink | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const v = value as Record<string, unknown>;
  if (v.kind === "device" && typeof v.deviceId === "string") {
    return { kind: "device", deviceId: v.deviceId };
  }
  if ((v.kind === "vertex" || v.kind === "mid") && typeof v.shapeId === "string" && Number.isInteger(v.index) && (v.index as number) >= 0) {
    return { kind: v.kind, shapeId: v.shapeId, index: v.index as number };
  }
  return null;
}

export function isDimensionEnds(value: unknown): value is DimensionEnds {
  return value === "arrow" || value === "tick" || value === "dot";
}

/**
 * A saved Dimension of a kind this Plot does not know (a newer Plot's). The
 * reader leaves it out rather than drawing it as a length or refusing the job.
 */
export function isUnknownDimension(value: unknown): boolean {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const geom = (value as { geom?: unknown }).geom;
  if (typeof geom !== "object" || geom === null) {
    return false;
  }
  const g = geom as Record<string, unknown>;
  return g.kind === "dimension" && g.measure !== undefined && !isDimensionMeasure(g.measure);
}

function parseMeasure(value: Record<string, unknown>): Pick<DimensionGeom, "measure" | "vertex" | "at" | "roundDeg"> {
  if (!isDimensionMeasure(value.measure)) {
    return {};
  }
  const at = requirePoint(value.at, "Dimension place");
  const roundDeg = typeof value.roundDeg === "number" && value.roundDeg > 0 && value.roundDeg <= 15 ? { roundDeg: value.roundDeg } : {};
  if (value.measure === "angle") {
    return { measure: "angle", vertex: requirePoint(value.vertex, "Dimension corner"), at, ...roundDeg };
  }
  return { measure: value.measure, at };
}

/** Read a Dimension back out of a PLT. Missing style reads as the default; bad points refuse. */
export function parseDimensionGeom(value: Record<string, unknown>): DimensionGeom {
  const a = requirePoint(value.a, "Dimension start");
  const b = requirePoint(value.b, "Dimension end");
  const angleRad = value.angleRad === null || value.angleRad === undefined ? null : requireFinite(value.angleRad as number, "Dimension angle");
  const offsetIn = requireFinite((value.offsetIn ?? 0) as number, "Dimension offset");
  const textPt = typeof value.textPt === "number" && value.textPt >= 2 && value.textPt <= 72 ? value.textPt : DEFAULT_DIMENSION_STYLE.textPt;
  const roundIn = typeof value.roundIn === "number" && value.roundIn > 0 && value.roundIn <= 12 ? value.roundIn : DEFAULT_DIMENSION_STYLE.roundIn;
  const words = cleanDimensionWords(value.words);
  return {
    kind: "dimension",
    a,
    b,
    angleRad,
    offsetIn,
    textPt,
    ends: isDimensionEnds(value.ends) ? value.ends : DEFAULT_DIMENSION_STYLE.ends,
    roundIn,
    aLink: parseLink(value.aLink),
    bLink: parseLink(value.bLink),
    ...(words ? { words } : {}),
    ...parseMeasure(value),
  };
}
