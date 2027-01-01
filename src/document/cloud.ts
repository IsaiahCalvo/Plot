import { distance, pointOnSegment, type Point } from "./geom.ts";

/** Survey's bump, 28 pt, as the drawn border has it (revision-cloud.ts). */
export const CLOUD_SCALLOP_IN = 28 / 72;
/** The bumps a Cloud's line takes: inches of the Page, inside Survey's own limits on any paper. Absent is 28 pt. */
export function cleanBump(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return undefined;
  const bumpIn = Math.min(4, Math.max(0.1, raw));
  return Math.abs(bumpIn - CLOUD_SCALLOP_IN) < 1e-6 ? undefined : bumpIn;
}
export const MIN_CLOUD_IN = 0.45;

export function cloudCorners(a: Point, b: Point): { x0: number; y0: number; x1: number; y1: number } {
  return {
    x0: Math.min(a.xIn, b.xIn),
    y0: Math.min(a.yIn, b.yIn),
    x1: Math.max(a.xIn, b.xIn),
    y1: Math.max(a.yIn, b.yIn),
  };
}

function scallopSide(from: Point, to: Point, nx: number, ny: number, bumpIn: number): Point[] {
  const len = distance(from, to);
  if (len < 1e-6) {
    return [to];
  }
  const count = Math.max(3, Math.round(len / bumpIn));
  const radius = len / count / 2;
  const points: Point[] = [];
  for (let i = 0; i < count; i += 1) {
    const startT = i / count;
    const endT = (i + 1) / count;
    const steps = 7;
    for (let step = 1; step <= steps; step += 1) {
      const t = startT + (endT - startT) * (step / steps);
      const along = pointOnSegment(from, to, t);
      const bulge = Math.sin(Math.PI * (step / steps)) * radius;
      points.push({ xIn: along.xIn + nx * bulge, yIn: along.yIn + ny * bulge });
    }
  }
  return points;
}

/**
 * The scalloped outline. A Cloud is a box until one of its corners is dragged
 * on its own; from then on it carries its own ring of `points`, and the
 * scallops follow each side of that ring, bulging outward.
 */
export function cloudOutline(a: Point, b: Point, points?: readonly Point[] | null, bumpIn = CLOUD_SCALLOP_IN): Point[] {
  if (points && points.length >= 3) {
    return cloudRingOutline(points, bumpIn);
  }
  const { x0, y0, x1, y1 } = cloudCorners(a, b);
  const tl = { xIn: x0, yIn: y0 };
  const tr = { xIn: x1, yIn: y0 };
  const br = { xIn: x1, yIn: y1 };
  const bl = { xIn: x0, yIn: y1 };
  return [
    tl,
    ...scallopSide(tl, tr, 0, -1, bumpIn),
    ...scallopSide(tr, br, 1, 0, bumpIn),
    ...scallopSide(br, bl, 0, 1, bumpIn),
    ...scallopSide(bl, tl, -1, 0, bumpIn),
  ];
}

export function requireCloudSize(a: Point, b: Point): void {
  if (Math.abs(a.xIn - b.xIn) < MIN_CLOUD_IN || Math.abs(a.yIn - b.yIn) < MIN_CLOUD_IN) {
    throw new Error("Cloud needs a wider area");
  }
}

/** Twice the signed area, y down: positive runs the way tl, tr, br, bl does. */
function ringTurn(points: readonly Point[]): number {
  let sum = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    sum += p.xIn * q.yIn - q.xIn * p.yIn;
  });
  return sum;
}

function cloudRingOutline(points: readonly Point[], bumpIn: number): Point[] {
  const sign = ringTurn(points) >= 0 ? 1 : -1;
  const out: Point[] = [points[0]!];
  points.forEach((from, i) => {
    const to = points[(i + 1) % points.length]!;
    const len = distance(from, to);
    if (len < 1e-6) {
      return;
    }
    const nx = (sign * (to.yIn - from.yIn)) / len;
    const ny = (sign * -(to.xIn - from.xIn)) / len;
    out.push(...scallopSide(from, to, nx, ny, bumpIn));
  });
  return out;
}

/** The corners a Cloud is edited by: its own ring, or its box as tl, tr, br, bl. */
export function cloudRing(geom: { a: Point; b: Point; points?: readonly Point[] | null }): Point[] {
  if (geom.points && geom.points.length >= 3) {
    return [...geom.points];
  }
  const { x0, y0, x1, y1 } = cloudCorners(geom.a, geom.b);
  return [
    { xIn: x0, yIn: y0 },
    { xIn: x1, yIn: y0 },
    { xIn: x1, yIn: y1 },
    { xIn: x0, yIn: y1 },
  ];
}
