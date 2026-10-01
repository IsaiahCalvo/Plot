import {
  DEFAULT_DIMENSION_OFFSET_IN,
  dimensionDirection,
  linearAngleForCursor,
  offsetForCursor,
  type DimensionGeom,
  type DimensionLink,
} from "../document/dimension.ts";
import type { Point } from "../document/geom.ts";
import { annotate, annotateModes } from "./annotate-state.ts";

/**
 * The Dimension the command would place if he clicked now. Pure over the
 * session, so the overlay previews exactly what the click commits.
 *
 * - Place step: the two points are set; the cursor picks the side and, for a
 *   Linear dimension, horizontal or vertical (AutoCAD's DIMLINEAR rule).
 * - Chained: each next point shares the first dimension's line and direction.
 */
export function draftDimension(cursor: Point | null, typedOffsetIn: number | null = null): DimensionGeom | null {
  const style = annotateModes.style;
  const base = { kind: "dimension" as const, ...style };
  if (annotate.chainLine && annotate.a && cursor) {
    const { angleRad, through } = annotate.chainLine;
    const u = dimensionDirection(annotate.a, cursor, angleRad);
    const offsetIn = (through.xIn - annotate.a.xIn) * -u.yIn + (through.yIn - annotate.a.yIn) * u.xIn;
    return { ...base, a: annotate.a, b: cursor, angleRad, offsetIn, aLink: annotate.aLink, bLink: annotate.snapLink ?? null };
  }
  if (annotate.step !== "place" || !annotate.a || !annotate.b) {
    return null;
  }
  const a = annotate.a;
  const b = annotate.b;
  const at = cursor ?? null;
  const angleRad = annotateModes.orient === "aligned" ? null : at ? linearAngleForCursor(a, b, at) : Math.abs(b.xIn - a.xIn) >= Math.abs(b.yIn - a.yIn) ? 0 : Math.PI / 2;
  let offsetIn = at ? offsetForCursor(a, b, angleRad, at) : -DEFAULT_DIMENSION_OFFSET_IN;
  if (typedOffsetIn !== null) {
    offsetIn = (Math.sign(offsetIn) || -1) * typedOffsetIn;
  }
  return { ...base, a, b, angleRad, offsetIn, aLink: annotate.aLink, bLink: annotate.bLink };
}

/** For the next link of a chain: the direction the first one settled on, and a point on its line. */
export function chainLineOf(geom: DimensionGeom): { angleRad: number; through: Point } {
  const u = dimensionDirection(geom.a, geom.b, geom.angleRad);
  const angleRad = Math.atan2(u.yIn, u.xIn);
  const nx = -u.yIn;
  const ny = u.xIn;
  const dot = (geom.a.xIn - geom.b.xIn) * nx + (geom.a.yIn - geom.b.yIn) * ny;
  return { angleRad, through: { xIn: geom.b.xIn + nx * (geom.offsetIn + dot), yIn: geom.b.yIn + ny * (geom.offsetIn + dot) } };
}

export type { DimensionLink };
