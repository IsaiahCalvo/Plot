import { distance, normalizeAngle, sweepCcw, type Point } from "./geom.ts";
import { MIN_SEGMENT_IN } from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { cornerOnPolyline } from "./fillet-polyline.ts";
import { filletCurvesOn, isFilletCurve } from "./fillet-curves.ts";

type LineEnds = { a: Point; b: Point };

export type FilletArc = {
  cx: number;
  cy: number;
  r: number;
  startRad: number;
  endRad: number;
};

export type CornerJoin = {
  first: LineEnds;
  second: LineEnds;
  arc?: FilletArc;
  bridge?: LineEnds;
};

function infiniteHit(a: Point, b: Point, c: Point, d: Point): Point | null {
  const rx = b.xIn - a.xIn;
  const ry = b.yIn - a.yIn;
  const sx = d.xIn - c.xIn;
  const sy = d.yIn - c.yIn;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) {
    return null;
  }
  const t = ((c.xIn - a.xIn) * sy - (c.yIn - a.yIn) * sx) / den;
  return { xIn: a.xIn + t * rx, yIn: a.yIn + t * ry };
}

/**
 * The end the line keeps, running away from the corner. AutoCAD keeps the
 * part he clicked (control sweep 5: Plot kept the longer part, so a click on
 * the short side of a crossing threw the wrong part away). With no click, or
 * a line that does not reach the corner, the end farther from it.
 */
function approach(a: Point, b: Point, corner: Point, pick?: Point): { far: Point; ux: number; uy: number; reach: number } {
  const side = (end: Point): number => (pick ? (end.xIn - corner.xIn) * (pick.xIn - corner.xIn) + (end.yIn - corner.yIn) * (pick.yIn - corner.yIn) : 0);
  const crosses = pick !== undefined && side(a) * side(b) < 0;
  const far = crosses ? (side(a) > 0 ? a : b) : distance(a, corner) >= distance(b, corner) ? a : b;
  const reach = distance(corner, far);
  if (reach < MIN_SEGMENT_IN) {
    throw new Error("Those lines don't meet");
  }
  return { far, ux: (far.xIn - corner.xIn) / reach, uy: (far.yIn - corner.yIn) / reach, reach };
}

/** The kept end stays; the other one moves to the cut. */
function retarget(a: Point, b: Point, far: Point, cut: Point): LineEnds {
  return far === b ? { a: cut, b } : { a, b: cut };
}

/** Where he clicked each line, so each keeps the part he clicked. */
export type CornerPicks = { first?: Point; second?: Point };

function wedge(first: LineEnds, second: LineEnds, picks: CornerPicks = {}): {
  corner: Point;
  u1: { ux: number; uy: number; reach: number; far: Point };
  u2: { ux: number; uy: number; reach: number; far: Point };
  theta: number;
} {
  const corner = infiniteHit(first.a, first.b, second.a, second.b);
  if (!corner) {
    throw new Error("Those lines are parallel");
  }
  const u1 = approach(first.a, first.b, corner, picks.first);
  const u2 = approach(second.a, second.b, corner, picks.second);
  const dot = Math.min(1, Math.max(-1, u1.ux * u2.ux + u1.uy * u2.uy));
  const theta = Math.acos(dot);
  if (theta < 0.08 || theta > Math.PI - 0.08) {
    throw new Error("Those lines don't make a corner");
  }
  return { corner, u1, u2, theta };
}

function cutAt(corner: Point, u: { x: number; y: number }, leg: number): Point {
  return { xIn: corner.xIn + u.x * leg, yIn: corner.yIn + u.y * leg };
}

/** Radius or distance 0, AutoCAD's sharp corner: both lines trimmed or stretched to meet. */
function sharpCorner(first: LineEnds, second: LineEnds, picks: CornerPicks): CornerJoin {
  const { corner, u1, u2 } = wedge(first, second, picks);
  return { first: retarget(first.a, first.b, u1.far, corner), second: retarget(second.a, second.b, u2.far, corner) };
}

/** Shorten two lines back from their corner and span them with an arc. */
export function filletCorner(first: LineEnds, second: LineEnds, radiusIn: number, picks: CornerPicks = {}): CornerJoin {
  if (radiusIn === 0) return sharpCorner(first, second, picks);
  if (!(radiusIn >= MIN_SEGMENT_IN)) {
    throw new Error("Radius needs a length");
  }
  const { corner, u1, u2, theta } = wedge(first, second, picks);
  const leg = radiusIn / Math.tan(theta / 2);
  if (leg > u1.reach - MIN_SEGMENT_IN || leg > u2.reach - MIN_SEGMENT_IN) {
    throw new Error("That radius is too big for these lines");
  }
  const bisLen = Math.hypot(u1.ux + u2.ux, u1.uy + u2.uy);
  const bx = (u1.ux + u2.ux) / bisLen;
  const by = (u1.uy + u2.uy) / bisLen;
  const centerDist = radiusIn / Math.sin(theta / 2);
  const cx = corner.xIn + bx * centerDist;
  const cy = corner.yIn + by * centerDist;
  const t1 = cutAt(corner, { x: u1.ux, y: u1.uy }, leg);
  const t2 = cutAt(corner, { x: u2.ux, y: u2.uy }, leg);
  let startRad = Math.atan2(t1.yIn - cy, t1.xIn - cx);
  let endRad = Math.atan2(t2.yIn - cy, t2.xIn - cx);
  if (sweepCcw(startRad, endRad) > Math.PI) {
    const swap = startRad;
    startRad = endRad;
    endRad = swap;
  }
  return {
    first: retarget(first.a, first.b, u1.far, t1),
    second: retarget(second.a, second.b, u2.far, t2),
    arc: { cx, cy, r: radiusIn, startRad: normalizeAngle(startRad), endRad: normalizeAngle(endRad) },
  };
}

/** Shorten two lines back from their corner and join the cuts with a straight line. */
export function chamferCorner(first: LineEnds, second: LineEnds, distanceIn: number, picks: CornerPicks = {}): CornerJoin {
  if (distanceIn === 0) return sharpCorner(first, second, picks);
  if (!(distanceIn >= MIN_SEGMENT_IN)) {
    throw new Error("Distance needs a length");
  }
  const { corner, u1, u2 } = wedge(first, second, picks);
  if (distanceIn > u1.reach - MIN_SEGMENT_IN || distanceIn > u2.reach - MIN_SEGMENT_IN) {
    throw new Error("That distance is too big for these lines");
  }
  const t1 = cutAt(corner, { x: u1.ux, y: u1.uy }, distanceIn);
  const t2 = cutAt(corner, { x: u2.ux, y: u2.uy }, distanceIn);
  return {
    first: retarget(first.a, first.b, u1.far, t1),
    second: retarget(second.a, second.b, u2.far, t2),
    bridge: { a: t1, b: t2 },
  };
}

function linePair(sheet: Sheet, firstId: string, secondId: string): { first: Shape; second: Shape; firstEnds: LineEnds; secondEnds: LineEnds } {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers first.");
  }
  if (firstId === secondId) {
    throw new Error("Pick two different lines");
  }
  const first = sheet.shapes.find((shape) => shape.id === firstId);
  const second = sheet.shapes.find((shape) => shape.id === secondId);
  if (!first || first.geom.kind !== "line" || !second || second.geom.kind !== "line") {
    throw new Error("Fillet and Chamfer need two Lines, or two sides of one Polyline");
  }
  return {
    first,
    second,
    firstEnds: { a: first.geom.a, b: first.geom.b },
    secondEnds: { a: second.geom.a, b: second.geom.b },
  };
}

function replaceEnds(sheet: Sheet, firstId: string, first: LineEnds, secondId: string, second: LineEnds): Shape[] {
  return sheet.shapes.map((shape) => {
    if (shape.id === firstId && shape.geom.kind === "line") {
      return { ...shape, geom: { ...shape.geom, a: first.a, b: first.b, mid: null } };
    }
    if (shape.id === secondId && shape.geom.kind === "line") {
      return { ...shape, geom: { ...shape.geom, a: second.a, b: second.b, mid: null } };
    }
    return shape;
  });
}

type CornerInput = { firstId: string; secondId: string; firstAt?: Point; secondAt?: Point };

/** The same Shape clicked twice: two sides of one Polyline or Rectangle (control sweep 6). */
function ownCorner(sheet: Sheet, input: CornerInput, tool: "fillet" | "chamfer", size: number): Sheet | null {
  if (input.firstId !== input.secondId) return null;
  if (!input.firstAt || !input.secondAt) throw new Error("Click two sides that meet at a corner");
  return cornerOnPolyline(sheet, { shapeId: input.firstId, firstAt: input.firstAt, secondAt: input.secondAt, tool, size });
}

/** An Arc or Circle in the pair: the curve fillet (fillet-curves.ts) takes it. */
function hasCurve(sheet: Sheet, input: CornerInput): boolean {
  const pair = [input.firstId, input.secondId].map((id) => sheet.shapes.find((shape) => shape.id === id));
  return pair.some((shape) => shape?.geom.kind === "arc" || shape?.geom.kind === "circle");
}

export function filletLinesOn(sheet: Sheet, input: CornerInput & { radiusIn: number }): Sheet {
  const own = ownCorner(sheet, input, "fillet", input.radiusIn);
  if (own) return own;
  if (hasCurve(sheet, input)) {
    const pair = [input.firstId, input.secondId].map((id) => sheet.shapes.find((shape) => shape.id === id));
    if (!pair.every(isFilletCurve)) throw new Error("Fillet works on Lines, Arcs and Circles, or two sides of one Polyline");
    return filletCurvesOn(sheet, input);
  }
  const { first, firstEnds, secondEnds } = linePair(sheet, input.firstId, input.secondId);
  const cut = filletCorner(firstEnds, secondEnds, input.radiusIn, { first: input.firstAt, second: input.secondAt });
  if (!cut.arc) {
    return sharpOn(sheet, input, cut, "Fillet");
  }
  for (const point of [cut.first.a, cut.first.b, cut.second.a, cut.second.b]) {
    requireViewportPoint(sheet, point, "Fillet");
  }
  const arc: Shape = {
    id: crypto.randomUUID(),
    // AutoCAD's fillet arc takes the lines' Layer, not the Shapes Layer.
    layerId: first.layerId,
    stroke: first.stroke,
    geom: { kind: "arc", ...cut.arc, construction: "cse" },
  };
  return { ...sheet, shapes: [...replaceEnds(sheet, input.firstId, cut.first, input.secondId, cut.second), arc] };
}

export function chamferLinesOn(sheet: Sheet, input: CornerInput & { distanceIn: number }): Sheet {
  const own = ownCorner(sheet, input, "chamfer", input.distanceIn);
  if (own) return own;
  if (hasCurve(sheet, input)) throw new Error("Chamfer works on Lines and Polylines. Use Fillet to round an Arc or Circle.");
  const { first, firstEnds, secondEnds } = linePair(sheet, input.firstId, input.secondId);
  const cut = chamferCorner(firstEnds, secondEnds, input.distanceIn, { first: input.firstAt, second: input.secondAt });
  if (!cut.bridge) {
    return sharpOn(sheet, input, cut, "Chamfer");
  }
  for (const point of [cut.first.a, cut.first.b, cut.second.a, cut.second.b, cut.bridge.a, cut.bridge.b]) {
    requireViewportPoint(sheet, point, "Chamfer");
  }
  const bridge: Shape = {
    id: crypto.randomUUID(),
    layerId: first.layerId,
    stroke: first.stroke,
    geom: { kind: "line", a: cut.bridge.a, b: cut.bridge.b, mid: null },
  };
  return { ...sheet, shapes: [...replaceEnds(sheet, input.firstId, cut.first, input.secondId, cut.second), bridge] };
}

/** A sharp corner (radius or distance 0): the two lines meet, nothing is added. */
function sharpOn(sheet: Sheet, input: CornerInput, cut: CornerJoin, word: string): Sheet {
  for (const point of [cut.first.a, cut.first.b, cut.second.a, cut.second.b]) {
    requireViewportPoint(sheet, point, word);
  }
  return { ...sheet, shapes: replaceEnds(sheet, input.firstId, cut.first, input.secondId, cut.second) };
}
