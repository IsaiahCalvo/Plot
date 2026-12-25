import type { Box } from "./geometry.ts";
import type { Segment } from "./wiring.ts";

/** Geometry checks the generator promises: no crossings, nothing through a box. */

const EPS = 1e-6;

function cross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** True when two segments cross at a point inside both (touching ends do not count). */
export function segmentsCross(a: Segment, b: Segment): boolean {
  const d1 = cross(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1);
  const d2 = cross(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2);
  const d3 = cross(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1);
  const d4 = cross(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
}

/** Two collinear segments of different nets lying on top of each other. */
export function segmentsOverlap(a: Segment, b: Segment): boolean {
  const vertical = (s: Segment) => Math.abs(s.x1 - s.x2) < EPS;
  const horizontal = (s: Segment) => Math.abs(s.y1 - s.y2) < EPS;
  const span = (p: number, q: number, r: number, s: number) => Math.min(Math.max(p, q), Math.max(r, s)) - Math.max(Math.min(p, q), Math.min(r, s));
  if (vertical(a) && vertical(b) && Math.abs(a.x1 - b.x1) < EPS) return span(a.y1, a.y2, b.y1, b.y2) > EPS;
  if (horizontal(a) && horizontal(b) && Math.abs(a.y1 - b.y1) < EPS) return span(a.x1, a.x2, b.x1, b.x2) > EPS;
  return false;
}

/** Top-level net: "L2#1" and "L2#1~r" both belong to cable L2. */
const cableOf = (net: string) => net.split("#")[0]!;

/** Every pair of wires from different nets that cross or run on top of each other. */
export function findCrossings(segments: Segment[]): [Segment, Segment][] {
  const hits: [Segment, Segment][] = [];
  for (let i = 0; i < segments.length; i++) {
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i]!;
      const b = segments[j]!;
      if (a.net === b.net || a.net.split("~")[0] === b.net.split("~")[0]) continue;
      if (segmentsCross(a, b)) hits.push([a, b]);
      else if (cableOf(a.net) !== cableOf(b.net) && segmentsOverlap(a, b)) hits.push([a, b]);
    }
  }
  return hits;
}

/** True when a segment passes through the inside of a box (edges do not count). */
export function segmentEntersBox(s: Segment, box: Box, inset = 1e-4): boolean {
  const x0 = box.x + inset;
  const y0 = box.y + inset;
  const x1 = box.x + box.w - inset;
  const y1 = box.y + box.h - inset;
  // Liang–Barsky clip against the shrunken box.
  let t0 = 0;
  let t1 = 1;
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const p = [-dx, dx, -dy, dy];
  const q = [s.x1 - x0, x1 - s.x1, s.y1 - y0, y1 - s.y1];
  for (let k = 0; k < 4; k++) {
    if (Math.abs(p[k]!) < EPS) {
      if (q[k]! < 0) return false;
    } else {
      const r = q[k]! / p[k]!;
      if (p[k]! < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      if (t0 > t1) return false;
    }
  }
  return t1 - t0 > EPS;
}
