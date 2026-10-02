import { distance, normalizeAngle, sweepCcw, type Point } from "./geom.ts";
import { MIN_SEGMENT_IN } from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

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

function approach(a: Point, b: Point, corner: Point): { far: Point; ux: number; uy: number; reach: number } {
  const far = distance(a, corner) >= distance(b, corner) ? a : b;
  const reach = distance(corner, far);
  if (reach < MIN_SEGMENT_IN) {
    throw new Error("Those lines don't meet");
  }
  return { far, ux: (far.xIn - corner.xIn) / reach, uy: (far.yIn - corner.yIn) / reach, reach };
}

function retarget(a: Point, b: Point, corner: Point, cut: Point): LineEnds {
  return distance(a, corner) <= distance(b, corner) ? { a: cut, b } : { a, b: cut };
}

function wedge(first: LineEnds, second: LineEnds): {
  corner: Point;
  u1: { ux: number; uy: number; reach: number; far: Point };
  u2: { ux: number; uy: number; reach: number; far: Point };
  theta: number;
} {
  const corner = infiniteHit(first.a, first.b, second.a, second.b);
  if (!corner) {
    throw new Error("Those lines are parallel");
  }
  const u1 = approach(first.a, first.b, corner);
  const u2 = approach(second.a, second.b, corner);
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

/** Shorten two lines back from their corner and span them with an arc. */
export function filletCorner(first: LineEnds, second: LineEnds, radiusIn: number): CornerJoin {
  if (!(radiusIn >= MIN_SEGMENT_IN)) {
    throw new Error("Radius needs a length");
  }
  const { corner, u1, u2, theta } = wedge(first, second);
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
    first: retarget(first.a, first.b, corner, t1),
    second: retarget(second.a, second.b, corner, t2),
    arc: { cx, cy, r: radiusIn, startRad: normalizeAngle(startRad), endRad: normalizeAngle(endRad) },
  };
}

/** Shorten two lines back from their corner and join the cuts with a straight line. */
export function chamferCorner(first: LineEnds, second: LineEnds, distanceIn: number): CornerJoin {
  if (!(distanceIn >= MIN_SEGMENT_IN)) {
    throw new Error("Distance needs a length");
  }
  const { corner, u1, u2 } = wedge(first, second);
  if (distanceIn > u1.reach - MIN_SEGMENT_IN || distanceIn > u2.reach - MIN_SEGMENT_IN) {
    throw new Error("That distance is too big for these lines");
  }
  const t1 = cutAt(corner, { x: u1.ux, y: u1.uy }, distanceIn);
  const t2 = cutAt(corner, { x: u2.ux, y: u2.uy }, distanceIn);
  return {
    first: retarget(first.a, first.b, corner, t1),
    second: retarget(second.a, second.b, corner, t2),
    bridge: { a: t1, b: t2 },
  };
}

function linePair(sheet: Sheet, firstId: string, secondId: string): { first: Shape; second: Shape; firstEnds: LineEnds; secondEnds: LineEnds } {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error("The Shapes Layer is locked on this Sheet. Unlock it in Layers first.");
  }
  if (firstId === secondId) {
    throw new Error("Pick two different lines");
  }
  const first = sheet.shapes.find((shape) => shape.id === firstId);
  const second = sheet.shapes.find((shape) => shape.id === secondId);
  if (!first || first.geom.kind !== "line" || !second || second.geom.kind !== "line") {
    throw new Error("Fillet and chamfer need two lines");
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

export function filletLinesOn(sheet: Sheet, input: { firstId: string; secondId: string; radiusIn: number }): Sheet {
  const { first, firstEnds, secondEnds } = linePair(sheet, input.firstId, input.secondId);
  const cut = filletCorner(firstEnds, secondEnds, input.radiusIn);
  if (!cut.arc) {
    throw new Error("Plot can't fillet those lines");
  }
  for (const point of [cut.first.a, cut.first.b, cut.second.a, cut.second.b]) {
    requireViewportPoint(sheet, point, "Fillet");
  }
  const arc: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: first.stroke,
    geom: { kind: "arc", ...cut.arc, construction: "cse" },
  };
  return { ...sheet, shapes: [...replaceEnds(sheet, input.firstId, cut.first, input.secondId, cut.second), arc] };
}

export function chamferLinesOn(sheet: Sheet, input: { firstId: string; secondId: string; distanceIn: number }): Sheet {
  const { first, firstEnds, secondEnds } = linePair(sheet, input.firstId, input.secondId);
  const cut = chamferCorner(firstEnds, secondEnds, input.distanceIn);
  if (!cut.bridge) {
    throw new Error("Plot can't chamfer those lines");
  }
  for (const point of [cut.first.a, cut.first.b, cut.second.a, cut.second.b, cut.bridge.a, cut.bridge.b]) {
    requireViewportPoint(sheet, point, "Chamfer");
  }
  const bridge: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: first.stroke,
    geom: { kind: "line", a: cut.bridge.a, b: cut.bridge.b, mid: null },
  };
  return { ...sheet, shapes: [...replaceEnds(sheet, input.firstId, cut.first, input.secondId, cut.second), bridge] };
}
