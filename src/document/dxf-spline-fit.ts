import type { Pt } from "./dxf-geom.ts";

/**
 * A SPLINE that keeps only its fit points (a DWG read by acadrust writes R2013+ fit splines
 * this way) as the cubic CAD draws through them: chord-length parameters, knots at those
 * parameters, and the given start and end tangents (Piegl and Tiller,
 * The NURBS Book, 9.2.2, global interpolation with end derivatives).
 */

/** Fit points solved at most; past this the caller falls back to a smooth path. */
const MAX_FIT = 500;

export type FittedSpline = { readonly knots: number[]; readonly control: Pt[] };

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const len = (a: Pt): number => Math.hypot(a.x, a.y);
const scaled = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });

/** The cubic basis functions at u in the span `span` (The NURBS Book A2.2). */
function basis(span: number, u: number, knots: readonly number[]): number[] {
  const n = [1, 0, 0, 0];
  const left = [0, 0, 0, 0];
  const right = [0, 0, 0, 0];
  for (let j = 1; j <= 3; j += 1) {
    left[j] = u - knots[span + 1 - j]!;
    right[j] = knots[span + j]! - u;
    let saved = 0;
    for (let r = 0; r < j; r += 1) {
      const t = n[r]! / (right[r + 1]! + left[j - r]!);
      n[r] = saved + right[r + 1]! * t;
      saved = left[j - r]! * t;
    }
    n[j] = saved;
  }
  return n;
}

/** Solve a dense square system in place (Gaussian elimination with pivoting); null when singular. */
function solve(a: number[][], b: Pt[]): Pt[] | null {
  const m = b.length;
  for (let c = 0; c < m; c += 1) {
    let pivot = c;
    for (let r = c + 1; r < m; r += 1) if (Math.abs(a[r]![c]!) > Math.abs(a[pivot]![c]!)) pivot = r;
    if (Math.abs(a[pivot]![c]!) < 1e-14) return null;
    [a[c], a[pivot]] = [a[pivot]!, a[c]!];
    [b[c], b[pivot]] = [b[pivot]!, b[c]!];
    for (let r = c + 1; r < m; r += 1) {
      const f = a[r]![c]! / a[c]![c]!;
      if (f === 0) continue;
      for (let k = c; k < m; k += 1) a[r]![k]! -= f * a[c]![k]!;
      b[r] = sub(b[r]!, scaled(b[c]!, f));
    }
  }
  const x: Pt[] = new Array(m);
  for (let r = m - 1; r >= 0; r -= 1) {
    let acc = b[r]!;
    for (let k = r + 1; k < m; k += 1) acc = sub(acc, scaled(x[k]!, a[r]![k]!));
    x[r] = scaled(acc, 1 / a[r]![r]!);
  }
  return x;
}

/** The cubic through `fit`, with optional start and end tangent directions (DXF 12/13). Null when it can't be solved. */
export function fitSpline(points: readonly Pt[], start: Pt | null, end: Pt | null, closed: boolean): FittedSpline | null {
  const q = points.filter((p, i) => i === 0 || len(sub(p, points[i - 1]!)) > 1e-12);
  if (closed && q.length > 2 && len(sub(q[0]!, q[q.length - 1]!)) > 1e-12) q.push(q[0]!);
  const n = q.length - 1;
  if (n < 1 || n > MAX_FIT) return null;
  const chords = q.slice(1).map((p, i) => len(sub(p, q[i]!)));
  const total = chords.reduce((s, c) => s + c, 0);
  const u = [0];
  for (const c of chords) u.push(u[u.length - 1]! + c / total);
  u[n] = 1;
  const chord = (i: number): Pt => scaled(sub(q[i + 1]!, q[i]!), 1 / (u[i + 1]! - u[i]!));
  // A tangent not given is the parabola's through the end three points (Bessel); a closed one wraps.
  const bessel = (a: Pt, b: Pt, alpha: number): Pt => sub(scaled(a, 1 + alpha), scaled(b, alpha));
  // A unit tangent (as AutoCAD writes DXF) takes the chord length; a longer one (as acadrust
  // writes a DWG's) already is the derivative over the 0 to 1 parameter.
  const unit = (t: Pt | null): Pt | null => (!t || len(t) < 1e-12 ? null : Math.abs(len(t) - 1) < 1e-6 ? scaled(t, total) : t);
  let d0 = unit(start);
  let dn = unit(end);
  if (closed && n > 2 && !d0 && !dn) {
    d0 = dn = scaled(sub(q[1]!, q[n - 1]!), 1 / (u[1]! + 1 - u[n - 1]!));
  }
  d0 ??= n === 1 ? chord(0) : bessel(chord(0), chord(1), (u[1]! - u[0]!) / (u[2]! - u[0]!));
  dn ??= n === 1 ? chord(0) : bessel(chord(n - 1), chord(n - 2), (u[n]! - u[n - 1]!) / (u[n]! - u[n - 2]!));
  const knots = [0, 0, 0, 0, ...u.slice(1, n), 1, 1, 1, 1];
  const control: Pt[] = new Array(n + 3);
  control[0] = q[0]!;
  control[1] = { x: q[0]!.x + (knots[4]! / 3) * d0.x, y: q[0]!.y + (knots[4]! / 3) * d0.y };
  control[n + 1] = { x: q[n]!.x - ((1 - knots[n + 2]!) / 3) * dn.x, y: q[n]!.y - ((1 - knots[n + 2]!) / 3) * dn.y };
  control[n + 2] = q[n]!;
  if (n > 1) {
    // Unknowns P2..Pn: the curve passes through Q1..Qn-1 at u1..un-1.
    const m = n - 1;
    const a = Array.from({ length: m }, () => new Array<number>(m).fill(0));
    const b: Pt[] = [];
    for (let k = 1; k <= m; k += 1) {
      let span = 3;
      while (span < n + 2 && u[k]! >= knots[span + 1]!) span += 1;
      const w = basis(span, u[k]!, knots);
      let rhs = q[k]!;
      for (let j = 0; j <= 3; j += 1) {
        const i = span - 3 + j;
        if (i === 0 || i === 1 || i === n + 1 || i === n + 2) rhs = sub(rhs, scaled(control[i]!, w[j]!));
        else a[k - 1]![i - 2]! += w[j]!;
      }
      b.push(rhs);
    }
    const inner = solve(a, b);
    if (!inner) return null;
    inner.forEach((p, i) => (control[i + 2] = p));
  }
  return { knots, control };
}
