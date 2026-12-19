import type { PathSeg, SymbolPrim } from "../types.ts";

/**
 * Line work for stencils drawn from a maker's published dimensions where the
 * maker publishes no orthographic vector drawing (Honeywell's intrusion parts,
 * WilsonPro's booster parts). Inches, y down, origin top left. No fills, no
 * logos: outlines, seams, windows and ports only.
 */

const K = 0.5523;
const r4 = (n: number) => Math.round(n * 10000) / 10000;

/** A rectangle, corners rounded by `r` (0 = square). */
export function roundRect(x: number, y: number, w: number, h: number, r = 0, wt = 0.35): SymbolPrim {
  const q = Math.min(r, w / 2, h / 2);
  if (q <= 0) return { t: "path", w: wt, segs: [["M", r4(x), r4(y)], ["L", r4(x + w), r4(y)], ["L", r4(x + w), r4(y + h)], ["L", r4(x), r4(y + h)], ["Z"]] };
  const k = q * K;
  const segs: PathSeg[] = [
    ["M", x + q, y], ["L", x + w - q, y], ["C", x + w - q + k, y, x + w, y + q - k, x + w, y + q],
    ["L", x + w, y + h - q], ["C", x + w, y + h - q + k, x + w - q + k, y + h, x + w - q, y + h],
    ["L", x + q, y + h], ["C", x + q - k, y + h, x, y + h - q + k, x, y + h - q],
    ["L", x, y + q], ["C", x, y + q - k, x + q - k, y, x + q, y], ["Z"],
  ];
  return { t: "path", w: wt, segs: segs.map((s) => (s[0] === "Z" ? s : ([s[0], ...(s.slice(1) as number[]).map(r4)] as PathSeg))) };
}

/** A circle as four curves. */
export function circle(cx: number, cy: number, r: number, wt = 0.25): SymbolPrim {
  const k = r * K;
  const segs: PathSeg[] = [
    ["M", cx + r, cy], ["C", cx + r, cy + k, cx + k, cy + r, cx, cy + r], ["C", cx - k, cy + r, cx - r, cy + k, cx - r, cy],
    ["C", cx - r, cy - k, cx - k, cy - r, cx, cy - r], ["C", cx + k, cy - r, cx + r, cy - k, cx + r, cy], ["Z"],
  ];
  return { t: "path", w: wt, segs: segs.map((s) => (s[0] === "Z" ? s : ([s[0], ...(s.slice(1) as number[]).map(r4)] as PathSeg))) };
}

/** An open or closed polyline. */
export function poly(pts: [number, number][], closed = false, wt = 0.25): SymbolPrim {
  const segs: PathSeg[] = pts.map(([x, y], i) => [i ? "L" : "M", r4(x), r4(y)] as PathSeg);
  if (closed) segs.push(["Z"]);
  return { t: "path", w: wt, segs };
}

/** A straight line. */
export const line = (x1: number, y1: number, x2: number, y2: number, wt = 0.25): SymbolPrim => poly([[x1, y1], [x2, y2]], false, wt);

/** An N connector seen from the side: the coupling nut (hex) on a short body, `x, y` the centre of its mating face, pointing up. */
export function nConnectorUp(x: number, y: number): SymbolPrim[] {
  return [roundRect(x - 0.31, y, 0.62, 0.32, 0.02, 0.25), roundRect(x - 0.22, y + 0.32, 0.44, 0.25, 0, 0.25)];
}
