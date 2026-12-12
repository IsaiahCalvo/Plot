import { regularWidthIn } from "./print-text.ts";
import { polylinePath } from "./polyline-arcs.ts";
import type { Point, Shape } from "./shapes.ts";

/**
 * A line style with letters in it, as —C— marks a cable run and —FO— a fibre run on a shop drawing (AutoCAD's
 * lettered linetypes; KAL-749). The line breaks where the letters sit, and the letters turn with the line but
 * never read upside down. The desk (draw-ui.ts) and print (print-shapes.ts) both lay it out here, so they match.
 */

export const LETTERS_MAX = 8;
/** The letters' size in points of paper. */
export const LETTER_PT = 8;
/** About how far apart the letters repeat along the line, in paper inches. */
export const LETTER_EVERY_IN = 2;

export type LetterLabel = {
  /** The middle of the letters. */
  readonly at: Point;
  /** Turn on the page, y down, in degrees, kept in (-90, 90]. */
  readonly angleDeg: number;
  /** Where the baseline starts, for a renderer that draws text from its left end. */
  readonly start: Point;
};

export type LetterLayout = {
  readonly runs: readonly (readonly Point[])[];
  readonly labels: readonly LetterLabel[];
  readonly sizePt: number;
  readonly text: string;
};

/** Trims and caps what someone typed; empty means no letters. */
export function cleanLetters(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, LETTERS_MAX);
}

/** The points a lettered shape runs through, or null when the shape can't carry letters. */
export function letterPath(shape: Shape): { points: readonly Point[]; closed: boolean } | null {
  const geom = shape.geom;
  if (geom.kind === "line") return { points: geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], closed: false };
  if (geom.kind === "polyline" && geom.region !== "hatch") return { points: polylinePath(geom), closed: geom.closed === true };
  return null;
}

/** The lettered layout for a shape, or null when it has no letters or can't carry them. */
export function letterLayoutOf(shape: Shape): LetterLayout | null {
  const text = cleanLetters(shape.stroke.letters);
  const path = letterPath(shape);
  if (!text || !path) return null;
  return layoutLetters(path.points, path.closed, text);
}

type Leg = { a: Point; b: Point; from: number; length: number };

export function layoutLetters(points: readonly Point[], closed: boolean, text: string, sizePt = LETTER_PT, everyIn = LETTER_EVERY_IN): LetterLayout {
  const ring = closed && points.length > 2 ? [...points, points[0]!] : [...points];
  const legs: Leg[] = [];
  let total = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const a = ring[i]!;
    const b = ring[i + 1]!;
    const length = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    if (length > 1e-9) legs.push({ a, b, from: total, length });
    total += length;
  }
  const sizeIn = sizePt / 72;
  const widthIn = regularWidthIn(text, sizePt);
  const half = widthIn / 2 + sizeIn * 0.35;
  const count = Math.max(1, Math.round(total / everyIn));
  const gaps: { from: number; to: number; leg: Leg; mid: number }[] = [];
  for (let k = 0; k < count; k += 1) {
    const want = ((k + 0.5) * total) / count;
    const leg = legs.find((l) => want <= l.from + l.length) ?? legs[legs.length - 1];
    // Letters sit on one straight leg, never across a corner; a leg too short for them gets none.
    if (!leg || leg.length < half * 2 + sizeIn * 0.5) continue;
    const mid = Math.min(Math.max(want, leg.from + half), leg.from + leg.length - half);
    const prev = gaps[gaps.length - 1];
    if (prev && mid - half < prev.to + sizeIn) continue;
    gaps.push({ from: mid - half, to: mid + half, leg, mid });
  }
  return { runs: cutRuns(legs, gaps), labels: gaps.map((gap) => labelOn(gap.leg, gap.mid, widthIn, sizeIn)), sizePt, text };
}

function pointOn(leg: Leg, at: number): Point {
  const t = (at - leg.from) / leg.length;
  return { xIn: leg.a.xIn + (leg.b.xIn - leg.a.xIn) * t, yIn: leg.a.yIn + (leg.b.yIn - leg.a.yIn) * t };
}

function cutRuns(legs: readonly Leg[], gaps: readonly { from: number; to: number }[]): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  let g = 0;
  for (const leg of legs) {
    if (run.length === 0) run.push(leg.a);
    while (g < gaps.length && gaps[g]!.from < leg.from + leg.length) {
      const gap = gaps[g]!;
      run.push(pointOn(leg, gap.from));
      runs.push(run);
      run = [pointOn(leg, gap.to)];
      g += 1;
    }
    run.push(leg.b);
  }
  if (run.length > 1) runs.push(run);
  return runs.filter((r) => r.length > 1);
}

function labelOn(leg: Leg, mid: number, widthIn: number, sizeIn: number): LetterLabel {
  let angle = Math.atan2(leg.b.yIn - leg.a.yIn, leg.b.xIn - leg.a.xIn);
  if (angle > Math.PI / 2 + 1e-9) angle -= Math.PI;
  if (angle <= -Math.PI / 2 + 1e-9) angle += Math.PI;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const at = pointOn(leg, mid);
  // Capitals stand about 0.7 of the size, so the baseline sits 0.35 of it below the line's middle.
  const drop = sizeIn * 0.35;
  const start = { xIn: at.xIn - (widthIn / 2) * c - drop * s, yIn: at.yIn - (widthIn / 2) * s + drop * c };
  return { at, angleDeg: Math.round(((angle * 180) / Math.PI) * 1000) / 1000, start };
}
