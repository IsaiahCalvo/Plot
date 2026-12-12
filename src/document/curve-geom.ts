// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/geom/src/intersect.rs (line_line_infinite, line_circle, circle_circle) and
// crates/geom/src/curve.rs (Circle::tangent_points, Circle::common_tangents). See vendor/cadcraft/README.md.
import type { Point } from "./geom.ts";

/** A full circle in paper inches. */
export type CircleIn = { readonly cx: number; readonly cy: number; readonly r: number };

const EPS = 1e-9;

const finite = (p: Point): boolean => Number.isFinite(p.xIn) && Number.isFinite(p.yIn);

/** Where the infinite lines through a1–a2 and b1–b2 cross, or null when parallel. */
export function lineLineInfinite(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
  const rx = a2.xIn - a1.xIn;
  const ry = a2.yIn - a1.yIn;
  const sx = b2.xIn - b1.xIn;
  const sy = b2.yIn - b1.yIn;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-14 * Math.max(Math.hypot(rx, ry) * Math.hypot(sx, sy), 1e-300)) return null;
  const t = ((b1.xIn - a1.xIn) * sy - (b1.yIn - a1.yIn) * sx) / den;
  return { xIn: a1.xIn + rx * t, yIn: a1.yIn + ry * t };
}

/**
 * Where the infinite line through a–b meets a circle, with each point's
 * parameter on the line (0 at a, 1 at b). It measures from the line's
 * closest point to the center, so a long line nearly tangent to a small
 * circle does not report a false hit (the plain quadratic loses the gap).
 */
export function lineCircle(a: Point, b: Point, c: CircleIn): { point: Point; t: number }[] {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const fx = a.xIn - c.cx;
  const fy = a.yIn - c.cy;
  const len2 = dx * dx + dy * dy;
  if (!(len2 >= EPS * EPS && Number.isFinite(len2) && Number.isFinite(c.r) && Number.isFinite(fx) && Number.isFinite(fy))) return [];
  const t = -(fx * dx + fy * dy) / len2;
  const nx = fx + dx * t;
  const ny = fy + dy * t;
  const delta = c.r * c.r - (nx * nx + ny * ny);
  const tolerance = 1e-12 * c.r * c.r;
  if (!Number.isFinite(delta) || delta < -tolerance) return [];
  const foot = { xIn: c.cx + nx, yIn: c.cy + ny };
  if (delta <= tolerance) return [{ point: foot, t }];
  const offset = Math.sqrt(delta / len2);
  // Build the hits around the foot, not from a tiny change in t on a very long line.
  return [
    { point: { xIn: foot.xIn - dx * offset, yIn: foot.yIn - dy * offset }, t: t - offset },
    { point: { xIn: foot.xIn + dx * offset, yIn: foot.yIn + dy * offset }, t: t + offset },
  ];
}

/** Where two full circles cross: none, one (touching) or two points. */
export function circleCircle(c1: CircleIn, c2: CircleIn): Point[] {
  const vx = c2.cx - c1.cx;
  const vy = c2.cy - c1.cy;
  const d = Math.hypot(vx, vy);
  const { r: r1 } = c1;
  const { r: r2 } = c2;
  if (!(Number.isFinite(d) && Number.isFinite(r1) && Number.isFinite(r2)) || d === 0 || r1 < 0 || r2 < 0) return [];
  // Work at the circles' own scale: fixed tolerances misread small secants, raw squares overflow.
  const scale = Math.max(d, r1, r2);
  const ds = d / scale;
  const r1s = r1 / scale;
  const r2s = r2 / scale;
  if (ds > r1s + r2s || ds < Math.abs(r1s - r2s)) return [];
  const a = ((r1s - r2s) * (r1s + r2s) + ds * ds) / (2 * ds);
  const h2 = (r1s - a) * (r1s + a);
  if (h2 < -1e-12) return [];
  const ux = vx / d;
  const uy = vy / d;
  const p = { xIn: c1.cx + ux * a * scale, yIn: c1.cy + uy * a * scale };
  if (!finite(p)) return [];
  if (h2 <= 1e-12) return [p];
  const h = Math.sqrt(h2) * scale;
  const p1 = { xIn: p.xIn - uy * h, yIn: p.yIn + ux * h };
  const p2 = { xIn: p.xIn + uy * h, yIn: p.yIn - ux * h };
  return finite(p1) && finite(p2) ? [p1, p2] : [];
}

/** The two points where lines from `p` touch the circle; none when `p` is on or inside it. */
export function tangentPoints(c: CircleIn, p: Point): Point[] {
  const d = Math.hypot(p.xIn - c.cx, p.yIn - c.cy);
  if (!(d > c.r + EPS) || !Number.isFinite(d)) return [];
  const base = Math.atan2(p.yIn - c.cy, p.xIn - c.cx);
  const off = Math.acos(Math.min(1, Math.max(-1, c.r / d)));
  return [base + off, base - off].map((rad) => ({ xIn: c.cx + c.r * Math.cos(rad), yIn: c.cy + c.r * Math.sin(rad) }));
}

/**
 * Lines that touch both circles, as [point on `a`, point on `b`]: up to two
 * outer (belt) and two inner (crossed) tangents. None for concentric or
 * nested circles; a tangent that touches both at one point is left out.
 */
export function commonTangents(a: CircleIn, b: CircleIn): [Point, Point][] {
  const vx = b.cx - a.cx;
  const vy = b.cy - a.cy;
  const d = Math.hypot(vx, vy);
  if (!(Number.isFinite(d) && Number.isFinite(a.r) && Number.isFinite(b.r)) || d <= EPS) return [];
  const ux = vx / d;
  const uy = vy / d;
  const out: [Point, Point][] = [];
  // s = +1: outer tangents (both circles on one side); -1: inner tangents.
  for (const s of [1, -1]) {
    const c = (a.r - s * b.r) / d;
    if (Math.abs(c) > 1 - EPS) continue;
    const h = Math.sqrt(Math.max(0, 1 - c * c));
    for (const k of [1, -1]) {
      // The tangent line's unit normal, from each center toward its touch point.
      const nx = ux * c - uy * h * k;
      const ny = uy * c + ux * h * k;
      const p = { xIn: a.cx + nx * a.r, yIn: a.cy + ny * a.r };
      const q = { xIn: b.cx + nx * s * b.r, yIn: b.cy + ny * s * b.r };
      if (finite(p) && finite(q) && Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) > EPS) out.push([p, q]);
    }
  }
  return out;
}
