import type { Point } from "./geom.ts";

/** The Z of a break line at 1x: half its length along the line, and its reach to each side, paper inches. */
const HALF_IN = 0.06;
const REACH_IN = 0.09;

/**
 * A drafter's break line from `a` to `b`: a straight line with one Z at its middle, drawn where a plan is cut
 * short (walls that leave the Sheet, a wing left off). The hub drew these by hand on St Leos B02 to B06 and
 * Calvary B02 (Nov 12). `size` scales the Z; a line too short for it comes back straight.
 */
export function breakLinePoints(a: Point, b: Point, size = 1): Point[] {
  const long = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  const half = HALF_IN * size;
  if (!(long > half * 3)) return [a, b];
  const ux = (b.xIn - a.xIn) / long;
  const uy = (b.yIn - a.yIn) / long;
  const mid = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
  const reach = REACH_IN * size;
  const at = (along: number, side: number): Point => ({ xIn: Math.round((mid.xIn + ux * along - uy * side) * 10000) / 10000, yIn: Math.round((mid.yIn + uy * along + ux * side) * 10000) / 10000 });
  return [a, at(-half, 0), at(-half / 3, reach), at(half / 3, -reach), at(half, 0), b];
}
