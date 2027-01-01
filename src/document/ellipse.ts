import { flattenCubics, type Cubic } from "./ink.ts";
import type { Point } from "./geom.ts";

/**
 * Survey's Ellipse: it fills the box you drag, corner to corner. It is kept as
 * a closed curve of four arcs marked `ellipse`, so the desk, print, DXF,
 * snaps, moves, turns and stretches treat it as the curve it is, and only
 * what needs an inside (a Fill, a cloud border, an area) asks `isEllipse`.
 */

/** A quarter circle as one cubic. */
const K = 0.5522847498307936;

export type EllipseGeom = { readonly kind: "curve"; readonly cubics: readonly Cubic[]; readonly ellipse: true };

export function isEllipse(geom: { readonly kind: string }): geom is EllipseGeom {
  return geom.kind === "curve" && (geom as { ellipse?: true }).ellipse === true;
}

/** The ellipse that fills the box between two corners, from its right side, clockwise on the page. */
export function ellipseInBox(a: Point, b: Point): EllipseGeom {
  const cx = (a.xIn + b.xIn) / 2;
  const cy = (a.yIn + b.yIn) / 2;
  const rx = Math.abs(b.xIn - a.xIn) / 2;
  const ry = Math.abs(b.yIn - a.yIn) / 2;
  const at = (x: number, y: number): Point => ({ xIn: cx + x * rx, yIn: cy + y * ry });
  return {
    kind: "curve",
    ellipse: true,
    cubics: [
      { p0: at(1, 0), c1: at(1, K), c2: at(K, 1), p1: at(0, 1) },
      { p0: at(0, 1), c1: at(-K, 1), c2: at(-1, K), p1: at(-1, 0) },
      { p0: at(-1, 0), c1: at(-1, -K), c2: at(-K, -1), p1: at(0, -1) },
      { p0: at(0, -1), c1: at(K, -1), c2: at(1, -K), p1: at(1, 0) },
    ],
  };
}

/** Its outline as a closed ring, the start not repeated. */
export function ellipseRing(geom: EllipseGeom): Point[] {
  return flattenCubics(geom.cubics, 24).slice(0, -1);
}

export function ellipseCenter(geom: EllipseGeom): Point {
  const a = geom.cubics[0]!.p0;
  const b = geom.cubics[2]!.p0;
  return { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
}

/** The four ends of its two axes: AutoCAD's Quadrant snaps. */
export function ellipseQuadrants(geom: EllipseGeom): Point[] {
  return geom.cubics.map((cubic) => cubic.p0);
}

/** The far corner of a box drag held square, as Survey's Shift does: the longer side wins. */
export function squareBoxEnd(start: Point, end: Point): Point {
  const dx = end.xIn - start.xIn;
  const dy = end.yIn - start.yIn;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return { xIn: start.xIn + (dx < 0 ? -side : side), yIn: start.yIn + (dy < 0 ? -side : side) };
}
