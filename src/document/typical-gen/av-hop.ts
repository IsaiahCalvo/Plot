import { WEIGHT, pt, type Prim } from "./geometry.ts";
import type { Pen, Segment } from "./wiring.ts";

/**
 * A wire that has to pass another one jumps it: the line breaks and a small
 * half-circle carries it over, the drafting convention for two wires that
 * cross without joining. Needed where a speaker line loops in and out of the
 * same two screws (Bogen's parallel drawing runs one conductor under the
 * speakers instead), so the two cables' conductors must pass each other once.
 */

const HOP_R = pt(1.6);

/** findCrossings treats nets that share the part before "~" as one wire. */
const base = (net: string) => net.split("~")[0]!;

/** Where segment a crosses segment b (strictly inside both), as a fraction along a, or null. */
function crossAt(a: Segment, b: Segment): number | null {
  const dx = a.x2 - a.x1;
  const dy = a.y2 - a.y1;
  const ex = b.x2 - b.x1;
  const ey = b.y2 - b.y1;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((b.x1 - a.x1) * ey - (b.y1 - a.y1) * ex) / den;
  const u = ((b.x1 - a.x1) * dy - (b.y1 - a.y1) * dx) / den;
  const e = 1e-6;
  return t > e && t < 1 - e && u > e && u < 1 - e ? t : null;
}

/**
 * Draw a wire, hopping every wire of another net already on the pen. Same-net
 * wires (one conductor's own pieces) are passed through as they are.
 */
export function hopSeg(pen: Pen, net: string, x1: number, y1: number, x2: number, y2: number, w: number = WEIGHT.wire, others?: Segment[]): void {
  const me: Segment = { net, x1, y1, x2, y2 };
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1e-9) return;
  const pool = others ?? pen.segments;
  const ts = pool
    .filter((s) => s.net !== net && base(s.net) !== base(net))
    .map((s) => crossAt(me, s))
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b);
  if (!ts.length) return pen.seg(net, x1, y1, x2, y2, w);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  // Hop to the left of the direction of travel (up, for a wire running left to right).
  const nx = uy;
  const ny = -ux;
  const side = ny <= 0 ? 1 : -1;
  let sx = x1;
  let sy = y1;
  for (const t of ts) {
    const cx = x1 + (x2 - x1) * t;
    const cy = y1 + (y2 - y1) * t;
    const ax = cx - ux * HOP_R;
    const ay = cy - uy * HOP_R;
    const bx = cx + ux * HOP_R;
    const by = cy + uy * HOP_R;
    pen.seg(net, sx, sy, ax, ay, w);
    const k = HOP_R * 1.33 * side;
    const arc: Prim = { t: "path", segs: [["M", ax, ay], ["C", ax + nx * k, ay + ny * k, bx + nx * k, by + ny * k, bx, by]], w, tag: "hop" };
    pen.prims.push(arc);
    sx = bx;
    sy = by;
  }
  pen.seg(net, sx, sy, x2, y2, w);
}
