import { distance, pointOnSegment, type Point } from "./geom.ts";

export const CLOUD_SCALLOP_IN = 0.3;
export const MIN_CLOUD_IN = 0.45;

export function cloudCorners(a: Point, b: Point): { x0: number; y0: number; x1: number; y1: number } {
  return {
    x0: Math.min(a.xIn, b.xIn),
    y0: Math.min(a.yIn, b.yIn),
    x1: Math.max(a.xIn, b.xIn),
    y1: Math.max(a.yIn, b.yIn),
  };
}

function scallopSide(from: Point, to: Point, nx: number, ny: number): Point[] {
  const len = distance(from, to);
  if (len < 1e-6) {
    return [to];
  }
  const count = Math.max(3, Math.round(len / CLOUD_SCALLOP_IN));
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

export function cloudOutline(a: Point, b: Point): Point[] {
  const { x0, y0, x1, y1 } = cloudCorners(a, b);
  const tl = { xIn: x0, yIn: y0 };
  const tr = { xIn: x1, yIn: y0 };
  const br = { xIn: x1, yIn: y1 };
  const bl = { xIn: x0, yIn: y1 };
  return [
    tl,
    ...scallopSide(tl, tr, 0, -1),
    ...scallopSide(tr, br, 1, 0),
    ...scallopSide(br, bl, 0, 1),
    ...scallopSide(bl, tl, -1, 0),
  ];
}

export function requireCloudSize(a: Point, b: Point): void {
  if (Math.abs(a.xIn - b.xIn) < MIN_CLOUD_IN || Math.abs(a.yIn - b.yIn) < MIN_CLOUD_IN) {
    throw new Error("Cloud needs a wider area");
  }
}
