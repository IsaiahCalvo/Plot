import type { Step } from "./session.ts";
import type { Sheet } from "../document/sheet.ts";
import { zoneRoomLabel, type ZoneGeom } from "../document/zones.ts";
import { ArgsError } from "./args.ts";

type Point = { xIn: number; yIn: number };

/** --area as Viewport inches: two corners (a rectangle) or an outline of three points or more. */
export function roomRing(text: string): Point[] {
  const points = text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))) throw new ArgsError(`--area takes Viewport inches as "x,y x,y x,y", not "${text}".`);
  const ring = points.map(([xIn, yIn]) => ({ xIn: xIn!, yIn: yIn! }));
  if (ring.length === 2) return [ring[0]!, { xIn: ring[1]!.xIn, yIn: ring[0]!.yIn }, ring[1]!, { xIn: ring[0]!.xIn, yIn: ring[1]!.yIn }];
  if (ring.length < 3) throw new ArgsError('--area needs two corners or three points at least, like --area "10,2 20,8".');
  return ring;
}

/** The outlined rooms (Locations) on a Sheet with this name, any case. */
export function roomsNamed(sheet: Sheet, name: string): string[] {
  const key = name.trim().toLowerCase();
  return sheet.shapes.flatMap((shape) => (shape.geom.kind === "zone" && zoneRoomLabel(shape.geom as ZoneGeom).trim().toLowerCase() === key ? [shape.id] : []));
}

/**
 * The actions that outline a room on a Sheet under a name. A room the Sheet already has by that name is replaced, its
 * outline redrawn under the same id, so a second run moves the room and never adds a second one (blind test 6 job 03, bug
 * 1: two rooms named 3W.CER both counted). Returns the room's id.
 */
export function outlineRoomActions(sheet: Sheet, name: string, points: readonly Point[]): { id: string; replaced: boolean; actions: Step[] } {
  const old = roomsNamed(sheet, name);
  const id = old[0] ?? crypto.randomUUID();
  const actions: Step[] = [];
  if (old.length) actions.push({ type: "deleteShapes", sheetId: sheet.id, shapeIds: old });
  actions.push({ type: "outlineZone", sheetId: sheet.id, points, name: name.trim(), id });
  return { id, replaced: old.length > 0, actions };
}
