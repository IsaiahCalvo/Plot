import { distance, MIN_SEGMENT_IN, requireFinite, requirePoint, type Point } from "./geom.ts";
import { LAYER_OPENINGS, LAYER_WALLS } from "./layers.ts";

/**
 * Walls and the Openings they host, Rayon's Elements (docs/research/rayon-public-study.md).
 *
 * The model is stolen from react-planner (MIT, cvdlab/react-planner): a wall is
 * a straight run between two points with a thickness, and a door or window is a
 * "hole" that lives on its wall at a distance along it. The hole has no position
 * of its own, so it rides along when the wall moves, turns, mirrors or copies.
 *
 * A Wall is a Shape (`geom.kind === "wall"`) on the Walls Layer, so select, move,
 * copy, rotate, group, undo and the .plt all treat it like any other Shape. The
 * outline (joined corners, holes cut) is computed for the whole Sheet at once in
 * wall-geometry.ts, the same for the screen and the issued PDF.
 */

export { LAYER_WALLS, LAYER_OPENINGS };

/** Paper inches. 1/8 in reads as a wall on an unscaled Sheet. */
export const DEFAULT_WALL_IN = 0.125;
export const MIN_WALL_IN = 0.01;
export const MAX_WALL_IN = 2;
/** Real inches, for a Sheet with a Drawing Scale. A 4-7/8 in stud wall reads as 5 in. */
export const DEFAULT_WALL_WORLD_IN = 6;
export const MIN_OPENING_IN = 0.05;

/** "cased" is a cased opening: a hole through the wall with no leaf, as between two rooms. */
export type OpeningKind = "door" | "double" | "sliding" | "window" | "cased";
export const OPENING_KINDS: readonly OpeningKind[] = ["door", "double", "sliding", "window", "cased"];
export const OPENING_WORD: Readonly<Record<OpeningKind, string>> = {
  door: "Door",
  double: "Double door",
  sliding: "Sliding door",
  window: "Window",
  cased: "Cased opening",
};
/** Real inches: a 3 ft door, a 6 ft pair, a 6 ft slider, a 4 ft window, a 3 ft cased opening. */
export const OPENING_WORLD_WIDTH: Readonly<Record<OpeningKind, number>> = {
  door: 36,
  double: 72,
  sliding: 72,
  window: 48,
  cased: 36,
};

export type Opening = {
  readonly id: string;
  readonly kind: OpeningKind;
  readonly layerId: string;
  /** Distance from the wall's start to the middle of the hole, paper inches. */
  readonly offsetIn: number;
  readonly widthIn: number;
  /** Which jamb the leaf hangs on: the one toward the wall's start or its end. */
  readonly hinge: "start" | "end";
  /** Which face it swings to: +1 is the wall's left side, -1 its right. */
  readonly side: 1 | -1;
  /** The architect's door number, such as 104A. Doors only; absent when he set none. */
  readonly number?: string;
};

/** A door number fits its tag: a short mark, not a sentence. */
export const DOOR_NUMBER_MAX = 8;

/** Openings that are doors, and so can carry a door number and a door tag. */
export function isDoorKind(kind: OpeningKind): boolean {
  // A cased opening has no leaf, so no door number either.
  return kind === "door" || kind === "double" || kind === "sliding";
}

/** A typed door number, tidied: one line, no spaces at the ends, cut to fit its tag. Empty means none. */
export function cleanDoorNumber(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, DOOR_NUMBER_MAX).trim() : "";
}

/** How a wall's body paints: a gray poche (solid), 45° hatch lines, or hollow. */
export type WallFill = "solid" | "hatch" | "none";

export function parseWallFill(value: unknown): WallFill {
  return value === "none" || value === "hatch" ? value : "solid";
}

export type WallGeom = {
  readonly kind: "wall";
  readonly a: Point;
  readonly b: Point;
  readonly thicknessIn: number;
  readonly fill: WallFill;
  readonly openings: readonly Opening[];
};

export function isOpeningKind(value: unknown): value is OpeningKind {
  return typeof value === "string" && (OPENING_KINDS as readonly string[]).includes(value);
}

export function wallLength(geom: { readonly a: Point; readonly b: Point }): number {
  return distance(geom.a, geom.b);
}

export function requireThickness(value: number): number {
  requireFinite(value, "Wall thickness");
  if (value < MIN_WALL_IN) {
    throw new Error("That wall is too thin to draw");
  }
  if (value > MAX_WALL_IN) {
    throw new Error("That wall is thicker than 2 in on paper");
  }
  return value;
}

/** Keep the whole hole on its wall. A hole wider than the wall fills the wall. */
export function clampOpening(opening: Opening, lengthIn: number): Opening {
  const widthIn = Math.max(MIN_OPENING_IN, Math.min(opening.widthIn, lengthIn));
  const half = widthIn / 2;
  const offsetIn = Math.min(Math.max(opening.offsetIn, half), Math.max(half, lengthIn - half));
  return widthIn === opening.widthIn && offsetIn === opening.offsetIn ? opening : { ...opening, widthIn, offsetIn };
}

/**
 * Carry a wall through a point map (move, turn, mirror, scale, fit). Lengths
 * along the wall scale with it, so a door stays at the same place on the wall.
 */
export function mapWallGeom(geom: WallGeom, map: (point: Point) => Point, scaleLength: (length: number) => number): WallGeom {
  const a = map(geom.a);
  const b = map(geom.b);
  const before = wallLength(geom);
  const after = distance(a, b);
  const ratio = before > MIN_SEGMENT_IN ? after / before : 1;
  const thicknessIn = Math.min(MAX_WALL_IN, Math.max(MIN_WALL_IN, scaleLength(geom.thicknessIn)));
  const openings = geom.openings.map((opening) =>
    clampOpening({ ...opening, offsetIn: opening.offsetIn * ratio, widthIn: opening.widthIn * ratio }, after),
  );
  return { ...geom, a, b, thicknessIn, openings };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOpening(value: unknown, lengthIn: number): Opening {
  if (!isRecord(value) || typeof value.id !== "string" || !isOpeningKind(value.kind)) {
    throw new Error("A door or window in a Wall is damaged.");
  }
  const number = isDoorKind(value.kind) ? cleanDoorNumber(value.number) : "";
  return clampOpening(
    {
      ...(number ? { number } : {}),
      id: value.id,
      kind: value.kind,
      layerId: typeof value.layerId === "string" ? value.layerId : LAYER_OPENINGS,
      offsetIn: requireFinite(value.offsetIn as number, "Opening offset"),
      widthIn: requireFinite(value.widthIn as number, "Opening width"),
      hinge: value.hinge === "end" ? "end" : "start",
      side: value.side === -1 ? -1 : 1,
    },
    lengthIn,
  );
}

/**
 * Drag one end. Holes are measured from the start, so moving the start shifts
 * every measure by how far the start slid along the wall, and each door stays
 * where it was on the plan.
 */
export function setWallEnd(geom: WallGeom, end: "a" | "b", point: Point): WallGeom {
  const a = end === "a" ? point : geom.a;
  const b = end === "b" ? point : geom.b;
  if (distance(a, b) < MIN_SEGMENT_IN) {
    throw new Error("A Wall needs two different ends");
  }
  const length = Math.max(wallLength(geom), MIN_SEGMENT_IN);
  const slid =
    end === "a"
      ? ((point.xIn - geom.a.xIn) * (geom.b.xIn - geom.a.xIn) + (point.yIn - geom.a.yIn) * (geom.b.yIn - geom.a.yIn)) / length
      : 0;
  const lengthIn = distance(a, b);
  const openings = geom.openings.map((o) => clampOpening({ ...o, offsetIn: o.offsetIn - slid }, lengthIn));
  return { ...geom, a, b, openings };
}

export function parseWallGeom(value: Record<string, unknown>): WallGeom {
  const a = requirePoint(value.a, "Wall start");
  const b = requirePoint(value.b, "Wall end");
  const thicknessIn = requireThickness(requireFinite(value.thicknessIn as number, "Wall thickness"));
  const lengthIn = distance(a, b);
  const openings = Array.isArray(value.openings) ? value.openings.map((item) => parseOpening(item, lengthIn)) : [];
  return { kind: "wall", a, b, thicknessIn, fill: parseWallFill(value.fill), openings };
}

/** Openings that go in with one click: nothing swings or slides, so there is no side to pick. */
export function isOneClickKind(kind: OpeningKind): boolean {
  return kind === "window" || kind === "cased";
}
