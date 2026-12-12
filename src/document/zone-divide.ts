import { deviceField, withDeviceField, type Device } from "./device.ts";
import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { isLayerLocked } from "./layers.ts";
import { defaultStroke, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { pointInRing, splitRing } from "./wall-geometry.ts";
import { cleanZoneName, LAYER_ZONES, type ZoneGeom } from "./zones.ts";

/**
 * Rayon's Zone divider (DV), for a low-voltage contractor. An architect's open
 * office, lobby and reception often share one floor with no wall between
 * them, but each needs its own name in the Location column of the Camera and
 * Door Schedules. The divider is a thin line on the Zones Layer that bounds
 * rooms as a Wall's face does (wall-geometry.ts `zoneRooms`), so one click
 * with Zone inside Walls plus dividers makes a Zone.
 *
 * Drawn right across a Zone that is already there, it splits it: the larger
 * piece keeps the Zone and its name, every other piece is a new Zone named
 * "Room N", and a Device whose Location was the old name takes the name of
 * the piece it now sits in. A divider that stops short of crossing stays a
 * divider and splits nothing. All of it is one step to undo.
 */

export type DividerResult = {
  readonly sheet: Sheet;
  readonly devices: readonly Device[];
  /** The new Zones, in the order they were made; empty when nothing split. */
  readonly made: readonly string[];
};

function nextRoomName(sheet: Sheet, taken: Set<string>): string {
  let n = sheet.shapes.filter((shape) => shape.geom.kind === "zone").length + 1;
  while (taken.has(`room ${n}`)) n += 1;
  const name = `Room ${n}`;
  taken.add(name.toLowerCase());
  return name;
}

function asPoints(ring: readonly Point[]): Point[] {
  return ring.map((p) => ({ xIn: p.xIn, yIn: p.yIn }));
}

export function drawZoneDividerOn(
  sheet: Sheet,
  devices: readonly Device[],
  input: { a: Point; b: Point; id?: string; zoneIds?: readonly string[] },
): DividerResult {
  if (isLayerLocked(sheet.layerStates, LAYER_ZONES)) {
    throw new Error("The Locations Layer is locked on this Page");
  }
  const a = requireViewportPoint(sheet, input.a, "Location divider start");
  const b = requireViewportPoint(sheet, input.b, "Location divider end");
  if (distance(a, b) < MIN_SEGMENT_IN) {
    throw new Error("Draw the Location divider longer");
  }
  const divider: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_ZONES,
    stroke: defaultStroke({ weightIn: 0.008, color: "#737373", dash: [0.05, 0.04] }),
    geom: { kind: "divider", a, b },
  };
  const taken = new Set(
    sheet.shapes.flatMap((shape) => (shape.geom.kind === "zone" && shape.geom.name ? [shape.geom.name.toLowerCase()] : [])),
  );
  const ids = [...(input.zoneIds ?? [])];
  const made: Shape[] = [];
  /** Old name -> each new piece's ring and name, to move Device Locations. */
  const renames: { from: string; ring: readonly Point[]; to: string }[] = [];
  const shapes = sheet.shapes.map((shape) => {
    if (shape.geom.kind !== "zone") return shape;
    const zone: ZoneGeom = shape.geom;
    const pieces = splitRing(zone.points, { a, b });
    if (pieces.length < 2) return shape;
    const [keep, ...rest] = pieces;
    for (const ring of rest) {
      const name = cleanZoneName(nextRoomName({ ...sheet, shapes: [...sheet.shapes, ...made] }, taken));
      made.push({ ...shape, id: ids.shift() ?? crypto.randomUUID(), geom: { kind: "zone", points: asPoints(ring), name } });
      if (zone.name) renames.push({ from: zone.name.toLowerCase(), ring, to: name });
    }
    return { ...shape, geom: { ...zone, points: asPoints(keep!) } };
  });
  const nextDevices = renames.length === 0 ? devices : devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id) return device;
    const now = deviceField(device, "location").trim().toLowerCase();
    const move = renames.find((r) => r.from === now && pointInRing({ xIn: place.xIn, yIn: place.yIn }, r.ring));
    return move ? withDeviceField(device, "location", move.to) : device;
  });
  return {
    sheet: { ...sheet, shapes: [...shapes, divider, ...made] },
    devices: nextDevices,
    made: made.map((shape) => shape.id),
  };
}
