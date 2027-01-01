import type { Point } from "./geom.ts";

/**
 * The outline of a Pen stroke whose width changes along it (Pro and Calligraphy), after Survey's
 * penWidthInk.js: its two sides, each point's own radius away and leaning with the slope of the width,
 * closed by round ends. Where the line turns tighter than it is wide a side would fold over itself, so the
 * outline ends there and a new one starts from the same circle. All rings turn the same way: filled as one
 * path (nonzero) they read as one stroke.
 */

const CAP_STEPS = 10;

function arc(out: Point[], c: Point, r: number, from: number, to: number): void {
  for (let i = 1; i < CAP_STEPS; i += 1) {
    const a = from + ((to - from) * i) / CAP_STEPS;
    out.push({ xIn: c.xIn + Math.cos(a) * r, yIn: c.yIn + Math.sin(a) * r });
  }
}

const gap = (a: Point, b: Point): number => Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);

function ringOf(points: readonly Point[], radii: readonly number[]): Point[] {
  const last = points.length - 1;
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= last; i += 1) {
    const from = Math.max(0, i - 1);
    const to = Math.min(last, i + 1);
    const a = points[from]!;
    const b = points[to]!;
    const len = gap(a, b) || 1e-9;
    const tx = (b.xIn - a.xIn) / len;
    const ty = (b.yIn - a.yIn) / len;
    const s = Math.max(-0.9, Math.min(0.9, (radii[to]! - radii[from]!) / len));
    const c = Math.sqrt(1 - s * s);
    const r = radii[i]!;
    const p = points[i]!;
    left.push({ xIn: p.xIn + r * (-c * ty - s * tx), yIn: p.yIn + r * (c * tx - s * ty) });
    right.push({ xIn: p.xIn + r * (c * ty - s * tx), yIn: p.yIn + r * (-c * tx - s * ty) });
  }
  const angle = (p: Point, c: Point): number => Math.atan2(p.yIn - c.yIn, p.xIn - c.xIn);
  const ring = [...left];
  const cap = (at: number, start: Point, end: Point): void => {
    const a0 = angle(start, points[at]!);
    let a1 = angle(end, points[at]!);
    while (a1 > a0) a1 -= Math.PI * 2;
    arc(ring, points[at]!, radii[at]!, a0, a1);
  };
  cap(last, left[last]!, right[last]!);
  ring.push(...right.reverse());
  cap(0, ring[ring.length - 1]!, left[0]!);
  return ring;
}

/** True where the side of the stroke would fold: the line turns tighter than the stroke is wide. */
function folds(a: Point, b: Point, c: Point, r: number): boolean {
  const before = gap(a, b);
  const after = gap(b, c);
  let turn = Math.abs(Math.atan2(c.yIn - b.yIn, c.xIn - b.xIn) - Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn));
  if (turn > Math.PI) turn = Math.PI * 2 - turn;
  return turn > 1 || r * Math.tan(turn / 2) > 0.8 * Math.min(before, after);
}

/** The rings to fill. `widths` is the share of `weightIn` at each point. */
export function inkOutline(points: readonly Point[], widths: readonly number[], weightIn: number): Point[][] {
  const pts: Point[] = [];
  const radii: number[] = [];
  points.forEach((p, i) => {
    const r = ((widths[i] ?? 1) * weightIn) / 2;
    if (pts.length > 0 && gap(pts[pts.length - 1]!, p) < 0.0005) radii[radii.length - 1] = Math.max(radii[radii.length - 1]!, r);
    else {
      pts.push(p);
      radii.push(r);
    }
  });
  if (pts.length === 1) {
    const ring: Point[] = [];
    arc(ring, pts[0]!, radii[0]!, Math.PI * 2, 0);
    return [ring];
  }
  const rings: Point[][] = [];
  let from = 0;
  for (let i = 1; i < pts.length; i += 1) {
    if (i < pts.length - 1 && !folds(pts[i - 1]!, pts[i]!, pts[i + 1]!, radii[i]!)) continue;
    rings.push(ringOf(pts.slice(from, i + 1), radii.slice(from, i + 1)));
    from = i;
  }
  return rings;
}
