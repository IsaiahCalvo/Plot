import type { Point } from "./geom.ts";
import type { Cubic } from "./ink.ts";

/**
 * AutoCAD's SPLINE (Autodesk Help, "SPLINE (Command)"), kept as Plot's curve of cubic pieces.
 * - Fit "creates a degree 3 (cubic) B-spline" through the fit points (tolerance 0, so it passes
 *   through every one). Knots set how the pieces blend: Chord (by the distance between points),
 *   Square root (centripetal, "usually produces gentler curves") or Uniform (equal, "often overshoots").
 * - CV makes the spline from control vertices, "a control frame" it is pulled toward; degree 3.
 * - Close makes it "periodic", smooth all the way round.
 * Plot leaves out the tangency, tolerance and degree options; its ends are natural (no bend at the ends).
 */

export type SplineMethod = "fit" | "cv";
export type SplineKnots = "chord" | "sqrt" | "uniform";

type V = { x: number; y: number };
const v = (p: Point): V => ({ x: p.xIn, y: p.yIn });
const pt = (q: V): Point => ({ xIn: q.x, yIn: q.y });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k });
const lerp = (a: V, b: V, t: number): V => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Points with repeats taken out; a closed run also drops a last point back on the first. */
export function splinePoints(points: readonly Point[], closed: boolean): Point[] {
  const out = points.filter((p, i) => i === 0 || Math.hypot(p.xIn - points[i - 1]!.xIn, p.yIn - points[i - 1]!.yIn) > 1e-6);
  if (closed && out.length > 2 && Math.hypot(out[0]!.xIn - out.at(-1)!.xIn, out[0]!.yIn - out.at(-1)!.yIn) <= 1e-6) out.pop();
  return out;
}

/** Solves a small dense system (Gaussian elimination with pivoting), for each of x and y. */
function solve(m: number[][], rhs: V[]): V[] {
  const n = rhs.length;
  const a = m.map((row) => [...row]);
  const b = rhs.map((r) => ({ ...r }));
  for (let c = 0; c < n; c += 1) {
    let pivot = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(a[r]![c]!) > Math.abs(a[pivot]![c]!)) pivot = r;
    [a[c], a[pivot]] = [a[pivot]!, a[c]!];
    [b[c], b[pivot]] = [b[pivot]!, b[c]!];
    const d = a[c]![c]!;
    if (Math.abs(d) < 1e-14) continue;
    for (let r = 0; r < n; r += 1) {
      if (r === c) continue;
      const f = a[r]![c]! / d;
      if (f === 0) continue;
      for (let k = c; k < n; k += 1) a[r]![k]! -= f * a[c]![k]!;
      b[r] = sub(b[r]!, mul(b[c]!, f));
    }
  }
  return b.map((r, i) => mul(r, 1 / (a[i]![i]! || 1)));
}

function spans(ps: readonly V[], closed: boolean, knots: SplineKnots): number[] {
  const count = closed ? ps.length : ps.length - 1;
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = Math.hypot(ps[(i + 1) % ps.length]!.x - ps[i]!.x, ps[(i + 1) % ps.length]!.y - ps[i]!.y);
    out.push(knots === "uniform" ? 1 : knots === "sqrt" ? Math.sqrt(d) || 1e-6 : d || 1e-6);
  }
  return out;
}

/** Fit: the cubic that passes through every point, smooth in its bend (C2), as Bézier pieces. */
export function fitSpline(points: readonly Point[], closed: boolean, knots: SplineKnots = "chord"): Cubic[] {
  const ps = splinePoints(points, closed).map(v);
  const n = ps.length;
  if (n < 2) throw new Error("A spline needs two points");
  if (n === 2 || (closed && n < 3)) {
    const [a, b] = ps as [V, V];
    return [{ p0: pt(a), c1: pt(lerp(a, b, 1 / 3)), c2: pt(lerp(a, b, 2 / 3)), p1: pt(b) }];
  }
  const h = spans(ps, closed, knots);
  const m: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const rhs: V[] = new Array<V>(n);
  const P = (i: number): V => ps[(i + n) % n]!;
  const H = (i: number): number => h[(i + h.length) % h.length]!;
  for (let i = 0; i < n; i += 1) {
    if (!closed && i === 0) {
      m[0]![0] = 2;
      m[0]![1] = 1;
      rhs[0] = mul(sub(P(1), P(0)), 3 / H(0));
      continue;
    }
    if (!closed && i === n - 1) {
      m[i]![i - 1] = 1;
      m[i]![i] = 2;
      rhs[i] = mul(sub(P(i), P(i - 1)), 3 / H(i - 1));
      continue;
    }
    const h0 = H(i - 1);
    const h1 = H(i);
    m[i]![(i - 1 + n) % n] = h1;
    m[i]![i] = 2 * (h0 + h1);
    m[i]![(i + 1) % n] = h0;
    rhs[i] = mul(add(mul(sub(P(i), P(i - 1)), h1 / h0), mul(sub(P(i + 1), P(i)), h0 / h1)), 3);
  }
  const d = solve(m, rhs);
  const pieces: Cubic[] = [];
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i += 1) {
    const a = P(i);
    const b = P(i + 1);
    const k = H(i) / 3;
    pieces.push({ p0: pt(a), c1: pt(add(a, mul(d[i]!, k))), c2: pt(sub(b, mul(d[(i + 1) % n]!, k))), p1: pt(b) });
  }
  return pieces;
}

function toCubic(q: readonly V[]): Cubic {
  if (q.length === 4) return { p0: pt(q[0]!), c1: pt(q[1]!), c2: pt(q[2]!), p1: pt(q[3]!) };
  if (q.length === 3) return { p0: pt(q[0]!), c1: pt(lerp(q[0]!, q[1]!, 2 / 3)), c2: pt(lerp(q[2]!, q[1]!, 2 / 3)), p1: pt(q[2]!) };
  return { p0: pt(q[0]!), c1: pt(lerp(q[0]!, q[1]!, 1 / 3)), c2: pt(lerp(q[0]!, q[1]!, 2 / 3)), p1: pt(q[1]!) };
}

/** CV: a degree 3 B-spline pulled toward the control vertices; open ones start and end on the end vertices. */
export function cvSpline(points: readonly Point[], closed: boolean): Cubic[] {
  const ps = splinePoints(points, closed).map(v);
  const n = ps.length;
  if (n < 2) throw new Error("A spline needs two points");
  if (closed && n >= 3) {
    // A closed (periodic) uniform cubic B-spline: each piece from four vertices in turn.
    const pieces: Cubic[] = [];
    for (let j = 0; j < n; j += 1) {
      const [p0, p1, p2, p3] = [ps[j]!, ps[(j + 1) % n]!, ps[(j + 2) % n]!, ps[(j + 3) % n]!];
      pieces.push({
        p0: pt(mul(add(add(p0, mul(p1, 4)), p2), 1 / 6)),
        c1: pt(mul(add(mul(p1, 4), mul(p2, 2)), 1 / 6)),
        c2: pt(mul(add(mul(p1, 2), mul(p2, 4)), 1 / 6)),
        p1: pt(mul(add(add(p1, mul(p2, 4)), p3), 1 / 6)),
      });
    }
    return pieces;
  }
  const p = Math.min(3, n - 1);
  // A clamped knot vector: the curve starts on the first vertex and ends on the last.
  let knots: number[] = [...new Array<number>(p + 1).fill(0)];
  for (let i = 1; i < n - p; i += 1) knots.push(i);
  knots = [...knots, ...new Array<number>(p + 1).fill(n - p)];
  let ctrl = [...ps];
  // Boehm's knot insertion until each inner knot is there p times: the frame becomes Bézier pieces.
  for (let u = 1; u < n - p; u += 1) {
    while (knots.filter((k) => k === u).length < p) {
      const k = knots.findLastIndex((x) => x <= u);
      const next: V[] = [];
      for (let i = 0; i <= ctrl.length; i += 1) {
        if (i <= k - p) next.push(ctrl[i]!);
        else if (i >= k + 1) next.push(ctrl[i - 1]!);
        else {
          const a = (u - knots[i]!) / (knots[i + p]! - knots[i]!);
          next.push(lerp(ctrl[i - 1]!, ctrl[i]!, a));
        }
      }
      ctrl = next;
      knots = [...knots.slice(0, k + 1), u, ...knots.slice(k + 1)];
    }
  }
  const pieces: Cubic[] = [];
  for (let j = 0; j + p < ctrl.length; j += p) pieces.push(toCubic(ctrl.slice(j, j + p + 1)));
  return pieces;
}

export function splineCubics(points: readonly Point[], input: { method: SplineMethod; knots: SplineKnots; closed: boolean }): Cubic[] {
  return input.method === "cv" ? cvSpline(points, input.closed) : fitSpline(points, input.closed, input.knots);
}
