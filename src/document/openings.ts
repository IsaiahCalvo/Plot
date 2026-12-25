import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { regularWidthIn } from "./print-text.ts";
import { clampOpening, isDoorKind, LAYER_OPENINGS, type Opening, type OpeningKind, type WallGeom } from "./walls.ts";

/**
 * The plan symbol of a door or window, as the standard architectural marks
 * (the draw.io floorplan stencils, Apache 2.0, draw the same set): a door is a
 * leaf standing open at 90 degrees from its hinge jamb plus the quarter arc it
 * sweeps; a pair is two of those meeting in the middle; a slider is two thin
 * panels passing inside the wall; a window is the two sill lines on the wall
 * faces and the glass line between them; a cased opening is the bare hole, its
 * two jambs the wall's own cut ends, so it has no marks.
 *
 * Every mark here is paper inches, so the screen and the issued PDF draw the
 * same thing from the same numbers.
 */

export type SymbolMark =
  | { readonly kind: "line"; readonly a: Point; readonly b: Point; readonly heavy: boolean }
  | { readonly kind: "arc"; readonly cx: number; readonly cy: number; readonly r: number; readonly startRad: number; readonly sweepRad: number }
  | { readonly kind: "panel"; readonly points: readonly Point[] };

export type WallFrame = { readonly d: Point; readonly n: Point; readonly h: number; readonly lengthIn: number };

export function wallFrame(geom: WallGeom): WallFrame {
  const lengthIn = Math.max(distance(geom.a, geom.b), MIN_SEGMENT_IN);
  const d = { xIn: (geom.b.xIn - geom.a.xIn) / lengthIn, yIn: (geom.b.yIn - geom.a.yIn) / lengthIn };
  return { d, n: { xIn: -d.yIn, yIn: d.xIn }, h: geom.thicknessIn / 2, lengthIn };
}

/** A point on the wall `s` along it and `t` across it (positive is the left face side). */
export function wallPoint(geom: WallGeom, s: number, t: number): Point {
  const f = wallFrame(geom);
  return { xIn: geom.a.xIn + f.d.xIn * s + f.n.xIn * t, yIn: geom.a.yIn + f.d.yIn * s + f.n.yIn * t };
}

/** Where a point lands on a wall: how far along, how far off the center line, and on which side. */
export function projectOnWall(geom: WallGeom, point: Point): { s: number; offset: number; side: 1 | -1 } {
  const f = wallFrame(geom);
  const dx = point.xIn - geom.a.xIn;
  const dy = point.yIn - geom.a.yIn;
  const s = dx * f.d.xIn + dy * f.d.yIn;
  const t = dx * f.n.xIn + dy * f.n.yIn;
  return { s, offset: Math.abs(t), side: t >= 0 ? 1 : -1 };
}

function leaf(geom: WallGeom, hingeS: number, towardS: number, side: 1 | -1, widthIn: number): SymbolMark[] {
  const f = wallFrame(geom);
  const hinge = wallPoint(geom, hingeS, side * f.h);
  const tip = wallPoint(geom, hingeS, side * (f.h + widthIn));
  const shut = wallPoint(geom, towardS, side * f.h);
  const from = Math.atan2(shut.yIn - hinge.yIn, shut.xIn - hinge.xIn);
  const to = Math.atan2(tip.yIn - hinge.yIn, tip.xIn - hinge.xIn);
  let sweep = to - from;
  while (sweep > Math.PI) sweep -= Math.PI * 2;
  while (sweep <= -Math.PI) sweep += Math.PI * 2;
  const startRad = sweep >= 0 ? from : to;
  return [
    { kind: "line", a: hinge, b: tip, heavy: true },
    { kind: "arc", cx: hinge.xIn, cy: hinge.yIn, r: widthIn, startRad, sweepRad: Math.abs(sweep) },
  ];
}

function panel(geom: WallGeom, s0: number, s1: number, t: number, depth: number): SymbolMark {
  return {
    kind: "panel",
    points: [wallPoint(geom, s0, t - depth / 2), wallPoint(geom, s1, t - depth / 2), wallPoint(geom, s1, t + depth / 2), wallPoint(geom, s0, t + depth / 2)],
  };
}

/** The marks for one opening on its wall. */
export function openingMarks(geom: WallGeom, opening: Opening): SymbolMark[] {
  const f = wallFrame(geom);
  const o = clampOpening(opening, f.lengthIn);
  const s0 = o.offsetIn - o.widthIn / 2;
  const s1 = o.offsetIn + o.widthIn / 2;
  if (o.kind === "door") {
    return o.hinge === "start" ? leaf(geom, s0, s1, o.side, o.widthIn) : leaf(geom, s1, s0, o.side, o.widthIn);
  }
  if (o.kind === "double") {
    const half = o.widthIn / 2;
    return [...leaf(geom, s0, o.offsetIn, o.side, half), ...leaf(geom, s1, o.offsetIn, o.side, half)];
  }
  if (o.kind === "sliding") {
    const depth = Math.max(f.h / 3, 0.004);
    const lap = o.widthIn * 0.06;
    return [panel(geom, s0, o.offsetIn + lap, f.h / 3, depth), panel(geom, o.offsetIn - lap, s1, -f.h / 3, depth)];
  }
  if (o.kind === "cased") {
    return [];
  }
  return [
    { kind: "line", a: wallPoint(geom, s0, f.h), b: wallPoint(geom, s1, f.h), heavy: false },
    { kind: "line", a: wallPoint(geom, s0, -f.h), b: wallPoint(geom, s1, -f.h), heavy: false },
    { kind: "line", a: wallPoint(geom, s0, 0), b: wallPoint(geom, s1, 0), heavy: false },
  ];
}

/** The box a click picks an opening by: the hole plus where the door swings. */
export function openingPickRing(geom: WallGeom, opening: Opening): Point[] {
  const f = wallFrame(geom);
  const o = clampOpening(opening, f.lengthIn);
  const s0 = o.offsetIn - o.widthIn / 2;
  const s1 = o.offsetIn + o.widthIn / 2;
  const swings = o.kind === "door" || o.kind === "double";
  const reach = swings ? f.h + (o.kind === "door" ? o.widthIn : o.widthIn / 2) : f.h;
  const near = swings ? -o.side * f.h : -f.h;
  const far = swings ? o.side * reach : f.h;
  return [wallPoint(geom, s0, near), wallPoint(geom, s1, near), wallPoint(geom, s1, far), wallPoint(geom, s0, far)];
}

/** An opening's own run of its Wall's center line, jamb to jamb. */
export function openingRun(geom: WallGeom, opening: Opening): [Point, Point] {
  const o = clampOpening(opening, wallFrame(geom).lengthIn);
  return [wallPoint(geom, o.offsetIn - o.widthIn / 2, 0), wallPoint(geom, o.offsetIn + o.widthIn / 2, 0)];
}

export function newOpening(input: { kind: OpeningKind; offsetIn: number; widthIn: number; side?: 1 | -1; hinge?: "start" | "end" }): Opening {
  return {
    id: crypto.randomUUID(),
    kind: input.kind,
    layerId: LAYER_OPENINGS,
    offsetIn: input.offsetIn,
    widthIn: input.widthIn,
    hinge: input.hinge ?? "start",
    side: input.side ?? 1,
  };
}

/** Door tag type on paper: a small regular face, the size of a Device tag's number. */
export const DOOR_TAG_PT = 7;
/** Paper inches: the tag's height, and the room each side of the number. */
export const DOOR_TAG_H_IN = 0.15;
export const DOOR_TAG_PAD_IN = 0.04;
/** Paper inches between the wall face and the near edge of a tag on a slider. */
const DOOR_TAG_GAP_IN = 0.04;

/** A door number's tag: a pill around the number, centered on `at`, always upright. */
export type DoorTag = { readonly at: Point; readonly widthIn: number; readonly heightIn: number; readonly text: string };

/**
 * Where a door's number sits, as an architect tags a door: in a small rounded
 * box on the side it swings to, just past the swing, held
 * upright at a fixed paper size whatever the wall's angle. A door with no
 * number, or a window, has no tag.
 */
export function doorTag(geom: WallGeom, opening: Opening): DoorTag | null {
  const text = opening.number?.trim() ?? "";
  if (!text || !isDoorKind(opening.kind)) return null;
  const f = wallFrame(geom);
  const o = clampOpening(opening, f.lengthIn);
  const widthIn = Math.max(DOOR_TAG_H_IN, regularWidthIn(text, DOOR_TAG_PT) + DOOR_TAG_PAD_IN * 2);
  // How far the tag's center stands off the wall face: just past a leaf's
  // swing, as Schneider's sets tag a door (fidelity audit 4: inside the
  // quarter circle the arc ran through the pill), or just off a slider's face.
  const clear = DOOR_TAG_H_IN / 2 + DOOR_TAG_GAP_IN;
  const off = o.kind === "door" ? o.widthIn + clear : o.kind === "double" ? o.widthIn / 2 + clear : clear;
  const at = wallPoint(geom, o.offsetIn, o.side * (f.h + off));
  return { at, widthIn, heightIn: DOOR_TAG_H_IN, text };
}
