import type { Point } from "./geom.ts";

/**
 * Philip Schneider's curve fit ("An Algorithm for Automatically Fitting
 * Digitized Curves", Graphics Gems 1990), ported from Takeoff's geometry.js
 * (`fitCurve`): a hand-drawn stroke becomes a few cubic Béziers within
 * `maxError` of every sample. Unit-free, so paper inches work as well as
 * Takeoff's page pixels. Takeoff compared the retry bound to error squared,
 * which only means "a few times the error" in pixels; here it is that, 4×.
 */

export type FitCubic = readonly [Point, Point, Point, Point];

type V = { x: number; y: number };
const v = (p: Point): V => ({ x: p.xIn, y: p.yIn });
const pt = (a: V): Point => ({ xIn: a.x, yIn: a.y });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (a: V, s: number): V => ({ x: a.x * s, y: a.y * s });
const dot = (a: V, b: V): number => a.x * b.x + a.y * b.y;
const len = (a: V): number => Math.hypot(a.x, a.y);
const unit = (a: V): V => (len(a) ? scale(a, 1 / len(a)) : { x: 0, y: 0 });

export function fitCurve(points: readonly Point[], maxError: number): FitCubic[] {
  const ps = dedupe(points).map(v);
  if (ps.length < 2) return [];
  const left = unit(sub(ps[1]!, ps[0]!));
  const right = unit(sub(ps[ps.length - 2]!, ps[ps.length - 1]!));
  return fitCubic(ps, left, right, maxError).map((c) => [pt(c[0]), pt(c[1]), pt(c[2]), pt(c[3])] as const);
}

function dedupe(points: readonly Point[]): Point[] {
  return points.filter((p, i) => i === 0 || p.xIn !== points[i - 1]!.xIn || p.yIn !== points[i - 1]!.yIn);
}

type C = [V, V, V, V];

function fitCubic(ps: V[], left: V, right: V, error: number, depth = 0): C[] {
  if (ps.length === 2 || depth > 24) {
    const a = ps[0]!;
    const b = ps[ps.length - 1]!;
    const d = len(sub(b, a)) / 3;
    return [[a, add(a, scale(left, d)), add(b, scale(right, d)), b]];
  }
  let u = chordLength(ps);
  let curve = bezier(ps, u, left, right);
  let max = maxErr(ps, curve, u);
  if (max.error < error) return [curve];
  if (max.error < error * 4) {
    for (let i = 0; i < 4; i += 1) {
      u = u.map((t, k) => newton(curve, ps[k]!, t));
      curve = bezier(ps, u, left, right);
      max = maxErr(ps, curve, u);
      if (max.error < error) return [curve];
    }
  }
  const split = Math.max(1, Math.min(ps.length - 2, max.index));
  const center = unit(sub(ps[split - 1]!, ps[split + 1]!));
  return [...fitCubic(ps.slice(0, split + 1), left, center, error, depth + 1), ...fitCubic(ps.slice(split), scale(center, -1), right, error, depth + 1)];
}

function chordLength(ps: V[]): number[] {
  const u = [0];
  for (let i = 1; i < ps.length; i += 1) u[i] = u[i - 1]! + len(sub(ps[i]!, ps[i - 1]!));
  const total = u[u.length - 1] || 1;
  return u.map((t) => t / total);
}

function basis(t: number): [number, number, number, number] {
  const m = 1 - t;
  return [m * m * m, 3 * t * m * m, 3 * t * t * m, t * t * t];
}

function bezier(ps: V[], u: number[], left: V, right: V): C {
  const first = ps[0]!;
  const last = ps[ps.length - 1]!;
  let c00 = 0;
  let c01 = 0;
  let c11 = 0;
  let x0 = 0;
  let x1 = 0;
  ps.forEach((p, i) => {
    const b = basis(u[i]!);
    const a1 = scale(left, b[1]);
    const a2 = scale(right, b[2]);
    c00 += dot(a1, a1);
    c01 += dot(a1, a2);
    c11 += dot(a2, a2);
    const tmp = sub(p, add(scale(first, b[0] + b[1]), scale(last, b[2] + b[3])));
    x0 += dot(a1, tmp);
    x1 += dot(a2, tmp);
  });
  const det = c00 * c11 - c01 * c01;
  let alphaL = det === 0 ? 0 : (x0 * c11 - x1 * c01) / det;
  let alphaR = det === 0 ? 0 : (c00 * x1 - c01 * x0) / det;
  const seg = len(sub(last, first));
  if (alphaL < 1e-6 * seg || alphaR < 1e-6 * seg) {
    alphaL = seg / 3;
    alphaR = seg / 3;
  }
  const cap = Math.max(seg, 1e-9);
  return [first, add(first, scale(left, Math.min(alphaL, cap))), add(last, scale(right, Math.min(alphaR, cap))), last];
}

export function cubicAt(c: readonly [V, V, V, V], t: number): V {
  const b = basis(t);
  return { x: c[0].x * b[0] + c[1].x * b[1] + c[2].x * b[2] + c[3].x * b[3], y: c[0].y * b[0] + c[1].y * b[1] + c[2].y * b[2] + c[3].y * b[3] };
}

function d1(c: C, t: number): V {
  const m = 1 - t;
  return add(add(scale(sub(c[1], c[0]), 3 * m * m), scale(sub(c[2], c[1]), 6 * m * t)), scale(sub(c[3], c[2]), 3 * t * t));
}

function d2(c: C, t: number): V {
  return add(scale(add(sub(c[2], scale(c[1], 2)), c[0]), 6 * (1 - t)), scale(add(sub(c[3], scale(c[2], 2)), c[1]), 6 * t));
}

function newton(c: C, p: V, t: number): number {
  const diff = sub(cubicAt(c, t), p);
  const q1 = d1(c, t);
  const den = dot(q1, q1) + dot(diff, d2(c, t));
  return den ? Math.max(0, Math.min(1, t - dot(diff, q1) / den)) : t;
}

function maxErr(ps: V[], c: C, u: number[]): { error: number; index: number } {
  let index = Math.floor(ps.length / 2);
  let error = 0;
  for (let i = 1; i < ps.length - 1; i += 1) {
    const d = len(sub(cubicAt(c, u[i]!), ps[i]!));
    if (d > error) {
      error = d;
      index = i;
    }
  }
  return { error, index };
}
