/**
 * SVG's 2D transforms for SVG import: `transform="…"` lists, nesting, and the
 * viewBox mapping. A matrix is [a b c d e f], as SVG writes `matrix()`:
 * x' = a·x + c·y + e, y' = b·x + d·y + f.
 */

export type Matrix = readonly [number, number, number, number, number, number];
export type Xy = { readonly x: number; readonly y: number };

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `outer` then `inner`: a point goes through `inner` first (a child's transform inside its group's). */
export function multiply(outer: Matrix, inner: Matrix): Matrix {
  const [a, b, c, d, e, f] = outer;
  const [A, B, C, D, E, F] = inner;
  return [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f];
}

export function apply(m: Matrix, p: Xy): Xy {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

/** How much the matrix grows a length, on average (the square root of its area scale). */
export function meanScale(m: Matrix): number {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}

/** True when the matrix keeps circles round: a turn, a move and one scale, maybe mirrored. */
export function keepsCircles(m: Matrix): boolean {
  const sx = Math.hypot(m[0], m[1]);
  const sy = Math.hypot(m[2], m[3]);
  const dot = m[0] * m[2] + m[1] * m[3];
  return sx > 0 && Math.abs(sx - sy) <= 1e-6 * sx && Math.abs(dot) <= 1e-6 * sx * sy;
}

/** True when the matrix only scales and moves (no turn or slant), so a box stays a box. */
export function axisAligned(m: Matrix): boolean {
  return Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9;
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

export function numbersIn(text: string): number[] {
  return (text.match(NUMBER) ?? []).map(Number).filter(Number.isFinite);
}

function one(name: string, n: readonly number[]): Matrix | null {
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  switch (name) {
    case "matrix":
      return n.length >= 6 ? [n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]!] : null;
    case "translate":
      return n.length >= 1 ? [1, 0, 0, 1, n[0]!, n[1] ?? 0] : null;
    case "scale":
      return n.length >= 1 ? [n[0]!, 0, 0, n[1] ?? n[0]!, 0, 0] : null;
    case "rotate": {
      if (n.length < 1) return null;
      const r = rad(n[0]!);
      const turn: Matrix = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
      if (n.length < 3) return turn;
      return multiply(multiply([1, 0, 0, 1, n[1]!, n[2]!], turn), [1, 0, 0, 1, -n[1]!, -n[2]!]);
    }
    case "skewX":
      return n.length >= 1 ? [1, 0, Math.tan(rad(n[0]!)), 1, 0, 0] : null;
    case "skewY":
      return n.length >= 1 ? [1, Math.tan(rad(n[0]!)), 0, 1, 0, 0] : null;
    default:
      return null;
  }
}

/** A `transform` attribute; a broken part is skipped, as browsers drop the whole list (we keep what reads). */
export function parseTransform(text: string | undefined): Matrix {
  if (!text) return IDENTITY;
  let m = IDENTITY;
  for (const part of text.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    const next = one(part[1]!, numbersIn(part[2]!));
    if (next) m = multiply(m, next);
  }
  return m;
}

/**
 * The viewBox onto the viewport box (SVG's preserveAspectRatio, default
 * xMidYMid meet). `slice` fills the box instead; `none` stretches.
 */
export function viewBoxMatrix(viewBox: readonly number[], width: number, height: number, aspect = ""): Matrix {
  const [vx, vy, vw, vh] = viewBox as [number, number, number, number];
  if (!(vw > 0 && vh > 0)) return IDENTITY;
  const sx = width / vw;
  const sy = height / vh;
  const words = aspect.trim().split(/\s+/);
  if (words[0] === "none") return [sx, 0, 0, sy, -vx * sx, -vy * sy];
  const s = words[1] === "slice" ? Math.max(sx, sy) : Math.min(sx, sy);
  const align = words[0] || "xMidYMid";
  const fx = /xMin/.test(align) ? 0 : /xMax/.test(align) ? 1 : 0.5;
  const fy = /YMin/.test(align) ? 0 : /YMax/.test(align) ? 1 : 0.5;
  return [s, 0, 0, s, (width - vw * s) * fx - vx * s, (height - vh * s) * fy - vy * s];
}
