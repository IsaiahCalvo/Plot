import { deviceField, findBlock, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import { ringArea, zoneRoomLabel, type ZoneGeom } from "../zones.ts";
import { hornInPerFt } from "./horn-coverage.ts";

/**
 * How many ceiling speakers a room takes, from its size. Bogen spaces ceiling speakers about two ceiling heights apart,
 * the first one ceiling height from each wall (CS1EZ Easy Design instructions), and its Easy Design chart puts 27, 18 and
 * 12 speakers in a 100 x 70 ft room at 8, 10 and 12 ft ceilings: the room's area over (2 x ceiling)², rounded. A room
 * narrower than that spacing (a corridor) takes one row, one speaker per spacing along it. A gym, cafeteria, warehouse
 * or hall takes horns or wall speakers, not this chart (EDC's labor row "Indoor horn install (gym, cafeteria or
 * warehouse)"), so it only needs one speaker at least. Plot reads no ceiling height, so it takes 10 ft, the middle of
 * Bogen's chart.
 */
export const CEILING_FT = 10;
const HIGH_ROOM = /\b(gym(nasium)?s?|cafeteria|cafetorium|warehouse|auditorium|hall|chapel|sanctuary|exterior|outside|field|pool|arena)\b/i;

/** A room's area and its length along its longest side, in feet: the smallest box round it, squared to one of its edges. */
export function roomSize(points: readonly { xIn: number; yIn: number }[], inPerFt: number): { sqFt: number; longFt: number; wideFt: number } {
  let best: { area: number; long: number; wide: number } | null = null;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!, b = points[(i + 1) % points.length]!;
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    if (len === 0) continue;
    const [ux, uy] = [(b.xIn - a.xIn) / len, (b.yIn - a.yIn) / len];
    const along = points.map((p) => p.xIn * ux + p.yIn * uy);
    const across = points.map((p) => -p.xIn * uy + p.yIn * ux);
    const [w, h] = [Math.max(...along) - Math.min(...along), Math.max(...across) - Math.min(...across)];
    if (!best || w * h < best.area) best = { area: w * h, long: Math.max(w, h), wide: Math.min(w, h) };
  }
  return { sqFt: ringArea(points) / inPerFt ** 2, longFt: (best?.long ?? 0) / inPerFt, wideFt: (best?.wide ?? 0) / inPerFt };
}

/** Speakers a room of this name and size takes (see CEILING_FT). One at least. */
export function speakersForRoom(name: string, size: { sqFt: number; longFt: number; wideFt: number } | null): number {
  if (!size || HIGH_ROOM.test(name)) return 1;
  const spacing = 2 * CEILING_FT;
  const width = size.longFt > 0 ? size.sqFt / size.longFt : 0;
  if (width <= spacing) return Math.max(1, Math.round(size.longFt / spacing));
  return Math.max(1, Math.round(size.sqFt / spacing ** 2));
}

export type RoomCount = { readonly room: string; readonly sqFt: number | null; readonly takes: number; readonly has: number; readonly shapeId: string };

function inside(x: number, y: number, ring: readonly { xIn: number; yIn: number }[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!, b = ring[j]!;
    if ((a.yIn > y) !== (b.yIn > y) && x < ((b.xIn - a.xIn) * (y - a.yIn)) / (b.yIn - a.yIn) + a.xIn) hit = !hit;
  }
  return hit;
}

/** Paging speakers (new or replaced) placed on a Sheet. */
export function speakersOn(doc: PlotDocument, sheet: Sheet): Device[] {
  return doc.devices.filter((device) => isWork(device) && device.placement.kind === "placed" && device.placement.sheetId === sheet.id && findBlock(doc.stencil, device.blockId)?.figure === "speaker" && deviceField(device, "zone").trim() !== "");
}

/** Each room outlined on a Sheet (its Locations), with the speakers it takes and the speakers in it. */
export function roomCounts(doc: PlotDocument, sheet: Sheet): RoomCount[] {
  const perFt = hornInPerFt(sheet);
  const speakers = speakersOn(doc, sheet);
  return sheet.shapes.flatMap((shape) => {
    if (shape.geom.kind !== "zone") return [];
    const geom = shape.geom as ZoneGeom;
    const room = zoneRoomLabel(geom) || "Room";
    const size = perFt ? roomSize(geom.points, perFt) : null;
    const has = speakers.filter((device) => device.placement.kind === "placed" && inside(device.placement.xIn, device.placement.yIn, geom.points)).length;
    return [{ room, sqFt: size ? Math.round(size.sqFt) : null, takes: speakersForRoom(room, size), has, shapeId: shape.id }];
  });
}
