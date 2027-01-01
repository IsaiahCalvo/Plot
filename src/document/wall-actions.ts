import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { isLayerLocked } from "./layers.ts";
import { newOpening } from "./openings.ts";
import { defaultStroke, requireViewportPoint, type Shape, type StrokeStyle } from "./shapes.ts";
import { parseFillStyle, type FillStyle } from "./fill-style.ts";
import type { Sheet } from "./sheet.ts";
import { JOIN_TOL_IN, pointInRing, zoneRooms, type DividerInput } from "./wall-geometry.ts";
import {
  clampOpening,
  cleanDoorNumber,
  DEFAULT_WALL_IN,
  isDoorKind,
  isOpeningKind,
  LAYER_OPENINGS,
  LAYER_WALLS,
  parseWallFill,
  requireThickness,
  setWallEnd,
  wallLength,
  type Opening,
  type OpeningKind,
  type WallFill,
  type WallGeom,
} from "./walls.ts";
import { cleanZoneName, cleanZoneNumber, LAYER_ZONES, zoneLabelPoint } from "./zones.ts";

/** Walls print a touch heavier than a Line, as a cut wall does on a plan. */
export const WALL_STROKE_IN = 0.02;

export type WallEdit =
  | { readonly op: "thickness"; readonly shapeIds: readonly string[]; readonly thicknessIn: number }
  | { readonly op: "fill"; readonly shapeIds: readonly string[]; readonly fill: WallFill }
  | { readonly op: "length"; readonly shapeId: string; readonly lengthIn: number }
  | {
      readonly op: "addOpening";
      readonly shapeId: string;
      readonly id?: string;
      readonly kind: OpeningKind;
      readonly offsetIn: number;
      readonly widthIn: number;
      readonly side?: 1 | -1;
      readonly hinge?: "start" | "end";
    }
  | { readonly op: "setOpening"; readonly shapeId: string; readonly openingId: string; readonly patch: Partial<Pick<Opening, "kind" | "offsetIn" | "widthIn" | "side" | "hinge" | "number">> }
  | { readonly op: "moveOpening"; readonly shapeId: string; readonly openingId: string; readonly toShapeId: string; readonly offsetIn: number }
  | { readonly op: "deleteOpening"; readonly shapeId: string; readonly openingId: string }
  | { readonly op: "zoneName"; readonly shapeId: string; readonly name: string }
  | { readonly op: "zoneNumber"; readonly shapeId: string; readonly number: string };

export function isWall(shape: Shape | undefined): shape is Shape & { readonly geom: WallGeom } {
  return shape?.geom.kind === "wall";
}

export function wallsOf(sheet: Sheet): (Shape & { readonly geom: WallGeom })[] {
  return sheet.shapes.filter(isWall);
}

function refuseLocked(sheet: Sheet, layerId: string, what: string): void {
  if (isLayerLocked(sheet.layerStates, layerId)) {
    throw new Error(`The ${what} Layer is locked on this Page`);
  }
}

/**
 * One run of Walls, one step to undo. Each click is a corner; `closed` joins
 * the last corner back to the first, as a room does.
 */
export function drawWallsOn(
  sheet: Sheet,
  input: { points: readonly Point[]; closed?: boolean; thicknessIn?: number; stroke?: Partial<StrokeStyle>; fill?: FillStyle },
): Sheet {
  refuseLocked(sheet, LAYER_WALLS, "Walls");
  const thicknessIn = requireThickness(input.thicknessIn ?? DEFAULT_WALL_IN);
  const points = input.points.map((point, index) => requireViewportPoint(sheet, point, `Wall corner ${index + 1}`));
  const corners = input.closed && points.length > 2 ? [...points, points[0]!] : points;
  const stroke = defaultStroke({ weightIn: WALL_STROKE_IN, color: "#131313", ...input.stroke });
  const added: Shape[] = [];
  for (let i = 1; i < corners.length; i += 1) {
    const a = corners[i - 1]!;
    const b = corners[i]!;
    if (distance(a, b) < MIN_SEGMENT_IN) {
      continue;
    }
    const fill = parseFillStyle(input.fill);
    const geomFill = fill?.kind === "none" ? "none" : "solid";
    added.push({ id: crypto.randomUUID(), layerId: LAYER_WALLS, stroke, ...(fill ? { fill } : {}), geom: { kind: "wall", a, b, thicknessIn, fill: geomFill, openings: [] } });
  }
  if (added.length === 0) {
    throw new Error("A Wall needs two different points");
  }
  return { ...sheet, shapes: [...sheet.shapes, ...added] };
}

function dropUndefinedFill(shape: Shape): Shape {
  if (!("fill" in shape) || shape.fill !== undefined) return shape;
  const { fill: _gone, ...rest } = shape;
  return rest;
}

function changeWall(sheet: Sheet, shapeId: string, change: (geom: WallGeom) => WallGeom): Sheet {
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (!isWall(found)) {
    throw new Error("That Wall is not on this Page");
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === shapeId && isWall(shape) ? { ...shape, geom: change(shape.geom) } : shape)) };
}

function changeOpening(geom: WallGeom, openingId: string, change: (opening: Opening) => Opening | null): WallGeom {
  if (!geom.openings.some((opening) => opening.id === openingId)) {
    throw new Error("That opening is not on this Wall");
  }
  const openings = geom.openings.flatMap((opening) => {
    if (opening.id !== openingId) {
      return [opening];
    }
    const next = change(opening);
    return next ? [clampOpening(next, wallLength(geom))] : [];
  });
  return { ...geom, openings };
}

function requireWidth(widthIn: number, lengthIn: number): number {
  if (!Number.isFinite(widthIn) || widthIn <= 0) {
    throw new Error("Type an opening width above 0");
  }
  if (widthIn > lengthIn + 1e-9) {
    throw new Error("That opening is wider than its Wall");
  }
  return widthIn;
}

/**
 * The door number after an edit: a typed one replaces it (empty clears it),
 * and a window carries none, so turning a door into a window drops it.
 */
function withDoorNumber(opening: Opening, typed: string | undefined): Opening {
  const { number: was, ...rest } = opening;
  const number = typed === undefined ? (was ?? "") : cleanDoorNumber(typed);
  return number && isDoorKind(opening.kind) ? { ...rest, number } : rest;
}

function editOpenings(sheet: Sheet, edit: WallEdit & { readonly op: "addOpening" | "setOpening" | "moveOpening" | "deleteOpening" }): Sheet {
  refuseLocked(sheet, LAYER_OPENINGS, "Openings");
  if (edit.op === "addOpening") {
    if (!isOpeningKind(edit.kind)) {
      throw new Error("Pick a door or a window");
    }
    return changeWall(sheet, edit.shapeId, (geom) => {
      const widthIn = requireWidth(edit.widthIn, wallLength(geom));
      const made = newOpening({ kind: edit.kind, offsetIn: edit.offsetIn, widthIn, side: edit.side, hinge: edit.hinge });
      const opening = clampOpening(edit.id ? { ...made, id: edit.id } : made, wallLength(geom));
      return { ...geom, openings: [...geom.openings, opening] };
    });
  }
  if (edit.op === "setOpening") {
    const patch = edit.patch;
    return changeWall(sheet, edit.shapeId, (geom) =>
      changeOpening(geom, edit.openingId, (opening) => withDoorNumber({
        ...opening,
        ...(patch.kind && isOpeningKind(patch.kind) ? { kind: patch.kind } : {}),
        ...(patch.offsetIn !== undefined && Number.isFinite(patch.offsetIn) ? { offsetIn: patch.offsetIn } : {}),
        ...(patch.side === 1 || patch.side === -1 ? { side: patch.side } : {}),
        ...(patch.hinge === "start" || patch.hinge === "end" ? { hinge: patch.hinge } : {}),
        widthIn: patch.widthIn === undefined ? opening.widthIn : requireWidth(patch.widthIn, wallLength(geom)),
      }, patch.number)),
    );
  }
  if (edit.op === "deleteOpening") {
    return changeWall(sheet, edit.shapeId, (geom) => changeOpening(geom, edit.openingId, () => null));
  }
  const host = sheet.shapes.find((shape) => shape.id === edit.shapeId);
  const opening = isWall(host) ? host.geom.openings.find((item) => item.id === edit.openingId) : undefined;
  if (!opening) {
    throw new Error("That opening is not on this Wall");
  }
  const lifted = edit.toShapeId === edit.shapeId ? sheet : changeWall(sheet, edit.shapeId, (geom) => changeOpening(geom, edit.openingId, () => null));
  return changeWall(lifted, edit.toShapeId, (geom) => {
    const moved = clampOpening({ ...opening, offsetIn: edit.offsetIn, widthIn: Math.min(opening.widthIn, wallLength(geom)) }, wallLength(geom));
    return { ...geom, openings: [...geom.openings.filter((item) => item.id !== opening.id), moved] };
  });
}

/** One edit from the right panel, the Opening tool or a drag. The caller makes it one undo step. */
export function applyWallEdit(sheet: Sheet, edit: WallEdit): Sheet {
  if (edit.op === "addOpening" || edit.op === "setOpening" || edit.op === "moveOpening" || edit.op === "deleteOpening") {
    return editOpenings(sheet, edit);
  }
  if (edit.op === "zoneNumber") {
    refuseLocked(sheet, LAYER_ZONES, "Locations");
    if (sheet.shapes.find((shape) => shape.id === edit.shapeId)?.geom.kind !== "zone") {
      throw new Error("That Location is not on this Page");
    }
    const number = cleanZoneNumber(edit.number);
    return {
      ...sheet,
      shapes: sheet.shapes.map((shape) => {
        if (shape.id !== edit.shapeId || shape.geom.kind !== "zone") return shape;
        const { number: _was, ...geom } = shape.geom;
        return { ...shape, geom: number ? { ...geom, number } : geom };
      }),
    };
  }
  if (edit.op === "zoneName") {
    refuseLocked(sheet, LAYER_ZONES, "Locations");
    if (sheet.shapes.find((shape) => shape.id === edit.shapeId)?.geom.kind !== "zone") {
      throw new Error("That Location is not on this Page");
    }
    const name = cleanZoneName(edit.name);
    return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === edit.shapeId && shape.geom.kind === "zone" ? { ...shape, geom: { ...shape.geom, name } } : shape)) };
  }
  refuseLocked(sheet, LAYER_WALLS, "Walls");
  if (edit.op === "thickness") {
    const thicknessIn = requireThickness(edit.thicknessIn);
    return edit.shapeIds.reduce((next, id) => changeWall(next, id, (geom) => ({ ...geom, thicknessIn })), sheet);
  }
  if (edit.op === "fill") {
    const fill: WallFill = parseWallFill(edit.fill);
    // The plain word takes the wall back to its stock look: a Fill style (fill-style.ts) set earlier goes.
    const ids = new Set(edit.shapeIds);
    const plain: Sheet = { ...sheet, shapes: sheet.shapes.map((shape): Shape => (ids.has(shape.id) && isWall(shape) ? { ...shape, fill: undefined } : shape)).map(dropUndefinedFill) };
    return edit.shapeIds.reduce((next, id) => changeWall(next, id, (geom) => ({ ...geom, fill })), plain);
  }
  if (!Number.isFinite(edit.lengthIn) || edit.lengthIn < 0.01) {
    throw new Error("Type a wall length above 0");
  }
  const next = changeWall(sheet, edit.shapeId, (geom) => {
    const len = Math.max(wallLength(geom), MIN_SEGMENT_IN);
    const b = { xIn: geom.a.xIn + ((geom.b.xIn - geom.a.xIn) / len) * edit.lengthIn, yIn: geom.a.yIn + ((geom.b.yIn - geom.a.yIn) / len) * edit.lengthIn };
    return setWallEnd(geom, "b", requireViewportPoint(sheet, b, "Wall end"));
  });
  return stretchJoinedWalls(sheet, next, [edit.shapeId]);
}

function onRun(point: Point, a: Point, b: Point, tol = JOIN_TOL_IN): boolean {
  const len = distance(a, b);
  if (len < MIN_SEGMENT_IN) {
    return false;
  }
  const s = ((point.xIn - a.xIn) * (b.xIn - a.xIn) + (point.yIn - a.yIn) * (b.yIn - a.yIn)) / len;
  const off = Math.abs((point.xIn - a.xIn) * (b.yIn - a.yIn) - (point.yIn - a.yIn) * (b.xIn - a.xIn)) / len;
  return off <= tol && s > JOIN_TOL_IN && s < len - JOIN_TOL_IN;
}

function notParallel(a: WallGeom, b: WallGeom): boolean {
  const la = Math.max(distance(a.a, a.b), MIN_SEGMENT_IN);
  const lb = Math.max(distance(b.a, b.b), MIN_SEGMENT_IN);
  const ux = (a.b.xIn - a.a.xIn) / la;
  const uy = (a.b.yIn - a.a.yIn) / la;
  const vx = (b.b.xIn - b.a.xIn) / lb;
  const vy = (b.b.yIn - b.a.yIn) / lb;
  return Math.abs(ux * vy - uy * vx) > 0.25;
}

function runShift(point: Point, was: WallGeom, now: WallGeom): Point {
  const len = Math.max(distance(was.a, was.b), MIN_SEGMENT_IN);
  const t = Math.min(1, Math.max(0, ((point.xIn - was.a.xIn) * (was.b.xIn - was.a.xIn) + (point.yIn - was.a.yIn) * (was.b.yIn - was.a.yIn)) / (len * len)));
  return {
    xIn: point.xIn + (now.a.xIn - was.a.xIn) * (1 - t) + (now.b.xIn - was.b.xIn) * t,
    yIn: point.yIn + (now.a.yIn - was.a.yIn) * (1 - t) + (now.b.yIn - was.b.yIn) * t,
  };
}

/**
 * Walls stay joined. After some Walls moved or had an end dragged, any other
 * Wall whose end sat on a moved corner follows that corner, and one whose end
 * sat on a moved Wall's run (a T) slides with it. So dragging one side of a
 * room stretches the two sides that meet it, as Rayon's walls do.
 */
export function stretchJoinedWalls(before: Sheet, after: Sheet, movedIds: readonly string[]): Sheet {
  const moved = new Set(movedIds);
  const pairs = movedIds.flatMap((id) => {
    const was = before.shapes.find((shape) => shape.id === id);
    const now = after.shapes.find((shape) => shape.id === id);
    return isWall(was) && isWall(now) ? [{ was: was.geom, now: now.geom }] : [];
  });
  if (pairs.length === 0) {
    return after;
  }
  const follow = (geom: WallGeom, end: Point): Point | null => {
    for (const { was, now } of pairs) {
      if (distance(end, was.a) <= JOIN_TOL_IN) return now.a;
      if (distance(end, was.b) <= JOIN_TOL_IN) return now.b;
    }
    for (const { was, now } of pairs) {
      if (onRun(end, was.a, was.b)) {
        return runShift(end, was, now);
      }
    }
    // A perpendicular wall snapped to a moved wall's face rather than its centerline
    // still forms a watertight corner in wallFaceRings: stretch it by the same delta.
    for (const { was, now } of pairs) {
      if (!notParallel(geom, was)) continue;
      const faceTol = Math.max(JOIN_TOL_IN, (was.thicknessIn + geom.thicknessIn) / 2 + JOIN_TOL_IN);
      if (distance(end, was.a) <= faceTol) {
        return { xIn: end.xIn + now.a.xIn - was.a.xIn, yIn: end.yIn + now.a.yIn - was.a.yIn };
      }
      if (distance(end, was.b) <= faceTol) {
        return { xIn: end.xIn + now.b.xIn - was.b.xIn, yIn: end.yIn + now.b.yIn - was.b.yIn };
      }
      if (onRun(end, was.a, was.b, faceTol)) {
        return runShift(end, was, now);
      }
    }
    return null;
  };
  const shapes = after.shapes.map((shape) => {
    if (moved.has(shape.id) || !isWall(shape) || isLayerLocked(after.layerStates, shape.layerId)) {
      return shape;
    }
    let geom = shape.geom;
    for (const end of ["a", "b"] as const) {
      const to = follow(geom, geom[end]);
      if (to && distance(to, geom[end === "a" ? "b" : "a"]) > MIN_SEGMENT_IN && distance(to, geom[end]) > 1e-9) {
        geom = setWallEnd(geom, end, to);
      }
    }
    return geom === shape.geom ? shape : { ...shape, geom };
  });
  return { ...after, shapes };
}

/**
 * Rayon's Zone: one click inside a closed loop of Walls. The outline is the
 * loop's inside faces, so the area is the floor, not the wall center lines.
 */
export function drawZoneOn(sheet: Sheet, input: { at: Point; name?: string; id?: string }): Sheet {
  refuseLocked(sheet, LAYER_ZONES, "Locations");
  const at = requireViewportPoint(sheet, input.at, "Location");
  const rooms = roomsOn(sheet);
  const inside = rooms.filter((ring) => pointInRing(at, ring));
  if (inside.length === 0) {
    throw new Error("Click inside a room closed by Walls or Location dividers");
  }
  // The innermost loop is the room he clicked, not a bigger one around it.
  const ring = inside.reduce((best, next) => (ringSpan(next) < ringSpan(best) ? next : best));
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_ZONES,
    stroke: defaultStroke({ weightIn: 0.008, color: "#a16207" }),
    geom: { kind: "zone", points: ring.map((p) => ({ xIn: p.xIn, yIn: p.yIn })), name: cleanZoneName(input.name ?? `Room ${zoneCount(sheet) + 1}`) },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/**
 * A Zone traced round a room by its corners, for a plan with no Walls to click inside: a scan, where the paging rooms
 * hint can read no room names (blind test set 3, job 04, Hawthorne gap 3). The outline is the points given.
 */
export function outlineZoneOn(sheet: Sheet, input: { points: readonly Point[]; name: string; id?: string }): Sheet {
  refuseLocked(sheet, LAYER_ZONES, "Locations");
  if (input.points.length < 3) throw new Error("A room outline needs three corners at least");
  const points = input.points.map((p) => requireViewportPoint(sheet, p, "Location"));
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_ZONES,
    stroke: defaultStroke({ weightIn: 0.008, color: "#a16207" }),
    geom: { kind: "zone", points: points.map((p) => ({ xIn: p.xIn, yIn: p.yIn })), name: cleanZoneName(input.name) || `Room ${zoneCount(sheet) + 1}` },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/** The Zone dividers on a Sheet, as detection reads them. */
export function dividersOf(sheet: Sheet): DividerInput[] {
  return sheet.shapes.flatMap((shape) => (shape.geom.kind === "divider" ? [{ a: shape.geom.a, b: shape.geom.b }] : []));
}

/** Every closed room on a Sheet: Walls' inside faces and Zone dividers together. */
export function roomsOn(sheet: Sheet): Point[][] {
  return zoneRooms(wallsOf(sheet).map((shape) => ({ id: shape.id, geom: shape.geom })), dividersOf(sheet));
}

function ringSpan(ring: readonly Point[]): number {
  const xs = ring.map((p) => p.xIn);
  const ys = ring.map((p) => p.yIn);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

function zoneCount(sheet: Sheet): number {
  return sheet.shapes.filter((shape) => shape.geom.kind === "zone").length;
}

/**
 * A Zone follows its Walls. After an edit that moved, stretched or thickened
 * any Wall on a Sheet, each Zone there that the edit did not touch itself
 * takes the inside faces of the room that now holds its tag point, so the
 * outline, the tag and the area stay true. A room the edit opened up (no
 * closed loop holds the tag any more) keeps its last outline.
 */
export function refitZones(before: Sheet | undefined, after: Sheet): Sheet {
  const wallsNow = wallsOf(after);
  const wallsWas = before ? wallsOf(before) : [];
  const same = wallsNow.length === wallsWas.length && wallsNow.every((shape, i) => shape === wallsWas[i]);
  if (same || !after.shapes.some((shape) => shape.geom.kind === "zone")) {
    return after;
  }
  const rooms = roomsOn(after);
  let changed = false;
  const shapes = after.shapes.map((shape) => {
    if (shape.geom.kind !== "zone" || isLayerLocked(after.layerStates, shape.layerId)) {
      return shape;
    }
    const was = before?.shapes.find((old) => old.id === shape.id);
    if (!was || was.geom !== shape.geom) {
      return shape;
    }
    const seed = zoneLabelPoint(shape.geom.points);
    const inside = rooms.filter((ring) => pointInRing(seed, ring));
    if (inside.length === 0) {
      return shape;
    }
    const ring = inside.reduce((best, next) => (ringSpan(next) < ringSpan(best) ? next : best));
    changed = true;
    return { ...shape, geom: { ...shape.geom, points: ring.map((p) => ({ xIn: p.xIn, yIn: p.yIn })) } };
  });
  return changed ? { ...after, shapes } : after;
}
