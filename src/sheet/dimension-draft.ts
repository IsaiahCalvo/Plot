import {
  DEFAULT_DIMENSION_OFFSET_IN,
  dimensionDirection,
  linearAngleForCursor,
  offsetForCursor,
  type DimensionGeom,
  type DimensionLink,
} from "../document/dimension.ts";
import { angleFromLines } from "../document/dimension-figure.ts";
import type { Point } from "../document/geom.ts";
import { annotate, annotateModes } from "./annotate-state.ts";

/**
 * The Dimension the command would place if he clicked now. Pure over the
 * session, so the overlay previews exactly what the click commits.
 *
 * - Place step: the two points are set; the cursor picks the side and, for a
 *   Linear dimension, horizontal or vertical (AutoCAD's DIMLINEAR rule).
 * - Chained: each next point shares the first dimension's line and direction.
 * - Baseline: each next point measures from the same first point, its line one
 *   step farther out than the last (AutoCAD's DIMBASELINE).
 */
export function draftDimension(cursor: Point | null, typedOffsetIn: number | null = null): DimensionGeom | null {
  const style = annotateModes.style;
  const base = { kind: "dimension" as const, ...style };
  if (annotateModes.kind !== "length") {
    return draftMeasure(cursor);
  }
  if (annotate.chainLine && annotate.a && cursor) {
    const { angleRad, through } = annotate.chainLine;
    const u = dimensionDirection(annotate.a, cursor, angleRad);
    const offsetIn = (through.xIn - annotate.a.xIn) * -u.yIn + (through.yIn - annotate.a.yIn) * u.xIn;
    return { ...base, a: annotate.a, b: cursor, angleRad, offsetIn, aLink: annotate.aLink, bLink: annotate.snapLink ?? null };
  }
  if (annotate.step !== "place" || !annotate.a || !annotate.b) {
    return null;
  }
  const a = annotate.a;
  const b = annotate.b;
  const at = cursor ?? null;
  const angleRad = annotateModes.orient === "aligned" ? null : at ? linearAngleForCursor(a, b, at) : Math.abs(b.xIn - a.xIn) >= Math.abs(b.yIn - a.yIn) ? 0 : Math.PI / 2;
  let offsetIn = at ? offsetForCursor(a, b, angleRad, at) : -DEFAULT_DIMENSION_OFFSET_IN;
  if (typedOffsetIn !== null) {
    offsetIn = (Math.sign(offsetIn) || -1) * typedOffsetIn;
  }
  return { ...base, a, b, angleRad, offsetIn, aLink: annotate.aLink, bLink: annotate.bLink };
}

/** An angle, radius or diameter at its place step, with the arc or words at `cursor`. */
function draftMeasure(cursor: Point | null): DimensionGeom | null {
  if (annotate.step !== "place" || !cursor) {
    return null;
  }
  const base = { kind: "dimension" as const, ...annotateModes.style, angleRad: null, offsetIn: 0, aLink: null, bLink: null };
  const kind = annotateModes.kind;
  if (kind === "angle") {
    const legs = annotate.lines ? angleFromLines(annotate.lines.a, annotate.lines.b, cursor) : annotate.vertex && annotate.a && annotate.b ? { vertex: annotate.vertex, a: annotate.a, b: annotate.b } : null;
    return legs ? { ...base, measure: "angle", ...legs, at: cursor } : null;
  }
  const ring = annotate.ring;
  if (!ring || kind === "length") {
    return null;
  }
  const len = Math.hypot(cursor.xIn - ring.c.xIn, cursor.yIn - ring.c.yIn);
  const u = len > 1e-9 ? { xIn: (cursor.xIn - ring.c.xIn) / len, yIn: (cursor.yIn - ring.c.yIn) / len } : { xIn: 1, yIn: 0 };
  return { ...base, measure: kind, a: ring.c, b: { xIn: ring.c.xIn + u.xIn * ring.r, yIn: ring.c.yIn + u.yIn * ring.r }, at: cursor };
}

/** For the next link of a chain: the direction the first one settled on, and a point on its line. */
export function chainLineOf(geom: DimensionGeom): { angleRad: number; through: Point } {
  const u = dimensionDirection(geom.a, geom.b, geom.angleRad);
  const angleRad = Math.atan2(u.yIn, u.xIn);
  const nx = -u.yIn;
  const ny = u.xIn;
  const dot = (geom.a.xIn - geom.b.xIn) * nx + (geom.a.yIn - geom.b.yIn) * ny;
  return { angleRad, through: { xIn: geom.b.xIn + nx * (geom.offsetIn + dot), yIn: geom.b.yIn + ny * (geom.offsetIn + dot) } };
}

/**
 * AutoCAD's DIMDLI: the paper gap between stacked baseline lines. Its 0.38 is
 * 3/8 in here; a big label gets more room so two rows of text never touch.
 */
export const BASELINE_STEP_IN = 3 / 8;

export function baselineStepIn(textPt: number): number {
  return Math.max(BASELINE_STEP_IN, (2.5 * textPt) / 72);
}

/**
 * For the next baseline Dimension: the same direction, and a line one step
 * farther from the measured points than this one. Out is the side the line
 * already sits on; a line between its two points steps the way it leans from `a`.
 */
export function baselineLineOf(geom: DimensionGeom): { angleRad: number; through: Point } {
  const { angleRad, through } = chainLineOf(geom);
  const nx = -Math.sin(angleRad);
  const ny = Math.cos(angleRad);
  const fromA = geom.offsetIn;
  const fromB = geom.offsetIn + (geom.a.xIn - geom.b.xIn) * nx + (geom.a.yIn - geom.b.yIn) * ny;
  const side = Math.sign(fromA) === Math.sign(fromB) && fromA !== 0 ? Math.sign(fromA) : Math.sign(fromA) || -1;
  const step = side * baselineStepIn(geom.textPt);
  return { angleRad, through: { xIn: through.xIn + nx * step, yIn: through.yIn + ny * step } };
}

export type DimensionRun = "chained" | "baseline";

/** Where a run goes on after `geom`: chained starts at its end, baseline keeps its first point. */
export function continueFrom(geom: DimensionGeom, run: DimensionRun): { a: Point; aLink: DimensionLink | null; chainLine: { angleRad: number; through: Point } } {
  if (run === "baseline") {
    return { a: geom.a, aLink: geom.aLink, chainLine: baselineLineOf(geom) };
  }
  return { a: geom.b, aLink: geom.bLink, chainLine: chainLineOf(geom) };
}

/** Go on with a run from `geom`: Chained from its end, Baseline from its first point. */
export function continueRun(geom: DimensionGeom, run: DimensionRun): void {
  const next = continueFrom(geom, run);
  annotate.chainLine = next.chainLine;
  annotate.a = next.a;
  annotate.aLink = next.aLink;
  annotate.last = geom;
  annotate.b = null;
  annotate.bLink = null;
  annotate.step = "end";
}

export type { DimensionLink };
