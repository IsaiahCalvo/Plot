import { distance, MIN_SEGMENT_IN, pointOnSegment, projectOnSegment, type Point } from "./geom.ts";

export const PEN_SAMPLE_IN = 0.035;
/** Survey's eraser is 20 pt across. */
export const ERASE_RADIUS_IN = 10 / 72;
export const MIN_INK_IN = 0.08;
export const CUBIC_SAMPLE_STEPS = 8;

export type Cubic = {
  readonly p0: Point;
  readonly c1: Point;
  readonly c2: Point;
  readonly p1: Point;
};

export function thinPoints(points: readonly Point[], minDist = PEN_SAMPLE_IN): Point[] {
  if (points.length === 0) {
    return [];
  }
  const next: Point[] = [points[0]!];
  for (let i = 1; i < points.length; i += 1) {
    const point = points[i]!;
    const last = next[next.length - 1]!;
    if (distance(last, point) >= minDist || i === points.length - 1) {
      if (i === points.length - 1 && distance(last, point) < MIN_SEGMENT_IN) {
        continue;
      }
      next.push(point);
    }
  }
  return next;
}

export function polylineLength(points: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += distance(points[i - 1]!, points[i]!);
  }
  return length;
}

/** Closer than this two points of a Pen stroke are one: the smoothed curve keeps its short pieces (ink-steady.ts). */
export const PEN_KEEP_IN = 0.002;

export function requireInkPoints(points: readonly Point[], label: string, minDist = PEN_SAMPLE_IN / 2): Point[] {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error(`${label} needs a stroke`);
  }
  const thinned = thinPoints(points, minDist);
  if (thinned.length < 2 || polylineLength(thinned) < MIN_INK_IN) {
    throw new Error(`${label} is too short`);
  }
  return thinned;
}

export function bezierPoint(cubic: Cubic, t: number): Point {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  return {
    xIn: uu * u * cubic.p0.xIn + 3 * uu * t * cubic.c1.xIn + 3 * u * tt * cubic.c2.xIn + tt * t * cubic.p1.xIn,
    yIn: uu * u * cubic.p0.yIn + 3 * uu * t * cubic.c1.yIn + 3 * u * tt * cubic.c2.yIn + tt * t * cubic.p1.yIn,
  };
}

export function sampleCubic(cubic: Cubic, steps = CUBIC_SAMPLE_STEPS): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    points.push(bezierPoint(cubic, i / steps));
  }
  return points;
}

export function flattenCubics(cubics: readonly Cubic[], steps = CUBIC_SAMPLE_STEPS): Point[] {
  const points: Point[] = [];
  for (const cubic of cubics) {
    const sampled = sampleCubic(cubic, steps);
    if (points.length > 0) {
      sampled.shift();
    }
    points.push(...sampled);
  }
  return points;
}

export function fitCubics(points: readonly Point[]): Cubic[] {
  const pts = thinPoints(points);
  if (pts.length < 2) {
    throw new Error("Freehand needs a stroke");
  }
  if (polylineLength(pts) < MIN_INK_IN) {
    throw new Error("Freehand is too short");
  }
  if (pts.length === 2) {
    const a = pts[0]!;
    const b = pts[1]!;
    const dx = (b.xIn - a.xIn) / 3;
    const dy = (b.yIn - a.yIn) / 3;
    return [
      {
        p0: a,
        c1: { xIn: a.xIn + dx, yIn: a.yIn + dy },
        c2: { xIn: a.xIn + 2 * dx, yIn: a.yIn + 2 * dy },
        p1: b,
      },
    ];
  }
  const cubics: Cubic[] = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? pts[i + 1]!;
    cubics.push({
      p0: p1,
      c1: { xIn: p1.xIn + (p2.xIn - p0.xIn) / 6, yIn: p1.yIn + (p2.yIn - p0.yIn) / 6 },
      c2: { xIn: p2.xIn - (p3.xIn - p1.xIn) / 6, yIn: p2.yIn - (p3.yIn - p1.yIn) / 6 },
      p1: p2,
    });
  }
  return cubics;
}

export function distanceToPolyline(point: Point, points: readonly Point[]): number {
  if (points.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  if (points.length === 1) {
    return distance(point, points[0]!);
  }
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < points.length; i += 1) {
    best = Math.min(best, projectOnSegment(point, points[i - 1]!, points[i]!).distance);
  }
  return best;
}

function pointNearSwipe(point: Point, swipe: readonly Point[], radius: number): boolean {
  if (swipe.length === 1) {
    return distance(point, swipe[0]!) <= radius;
  }
  for (let i = 1; i < swipe.length; i += 1) {
    if (projectOnSegment(point, swipe[i - 1]!, swipe[i]!).distance <= radius) {
      return true;
    }
  }
  return false;
}

/** The stretches of the segment a-b that lie outside the swipe, as [from, to] shares of its length. */
function keptStretches(a: Point, b: Point, swipe: readonly Point[], radius: number): [number, number][] {
  const near = (t: number): boolean => pointNearSwipe(pointOnSegment(a, b, t), swipe, radius);
  const samples = Math.max(2, Math.ceil(distance(a, b) / (radius / 4)));
  /** Where the eraser's edge crosses, between a share that stays and one that goes. */
  const edge = (from: number, to: number): number => {
    const start = near(from);
    let low = from;
    let high = to;
    for (let i = 0; i < 12; i += 1) {
      const middle = (low + high) / 2;
      if (near(middle) === start) low = middle;
      else high = middle;
    }
    return (low + high) / 2;
  };
  const kept: [number, number][] = [];
  let was = near(0);
  let from = 0;
  for (let i = 1; i <= samples; i += 1) {
    const t = i / samples;
    const now = near(t);
    if (now === was) continue;
    const at = edge((i - 1) / samples, t);
    if (now) kept.push([from, at]);
    else from = at;
    was = now;
  }
  if (!was) kept.push([from, 1]);
  return kept;
}

/** Cut the ink where the eraser's edge crosses it, and keep what is left. */
export function carvePolyline(points: readonly Point[], swipe: readonly Point[], radius = ERASE_RADIUS_IN): Point[][] {
  if (points.length < 2 || swipe.length === 0) {
    return [ [...points] ];
  }
  const pieces: Point[][] = [];
  let current: Point[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const kept = keptStretches(a, b, swipe, radius);
    if (current.length > 0 && kept[0]?.[0] !== 0) {
      pieces.push(current);
      current = [];
    }
    for (const [from, to] of kept) {
      if (from > 0 && current.length > 0) {
        pieces.push(current);
        current = [];
      }
      if (current.length === 0) current.push(from === 0 ? a : pointOnSegment(a, b, from));
      current.push(to === 1 ? b : pointOnSegment(a, b, to));
      if (to < 1) {
        pieces.push(current);
        current = [];
      }
    }
  }
  if (current.length >= 2) pieces.push(current);
  return pieces.filter((piece) => piece.length >= 2 && polylineLength(piece) >= MIN_INK_IN);
}

export function parseCubics(value: unknown): Cubic[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("A freehand curve is damaged.");
  }
  return value.map((item, index) => {
    if (typeof item !== "object" || item === null) {
      throw new Error("A freehand curve is damaged.");
    }
    const record = item as { p0?: unknown; c1?: unknown; c2?: unknown; p1?: unknown };
    return {
      p0: requireNamedPoint(record.p0, "A point on a freehand curve"),
      c1: requireNamedPoint(record.c1, "A point on a freehand curve"),
      c2: requireNamedPoint(record.c2, "A point on a freehand curve"),
      p1: requireNamedPoint(record.p1, "A point on a freehand curve"),
    };
  });
}

function requireNamedPoint(value: unknown, label: string): Point {
  if (typeof value !== "object" || value === null) {
    throw new Error(`${label} is damaged.`);
  }
  const record = value as { xIn?: unknown; yIn?: unknown };
  if (typeof record.xIn !== "number" || !Number.isFinite(record.xIn) || typeof record.yIn !== "number" || !Number.isFinite(record.yIn)) {
    throw new Error(`${label} is damaged.`);
  }
  return { xIn: record.xIn, yIn: record.yIn };
}
