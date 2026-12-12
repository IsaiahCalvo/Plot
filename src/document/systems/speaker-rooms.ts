import { deviceField, findBlock, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import { ringArea, zoneRoomLabel, type ZoneGeom } from "../zones.ts";
import { hornInPerFt } from "./horn-coverage.ts";
import { pagingPlanOf } from "../paging-plan.ts";

/**
 * How many ceiling speakers a room takes, from its size. Bogen spaces ceiling speakers about two ceiling heights apart,
 * the first one ceiling height from each wall (CS1EZ Easy Design instructions), and its Easy Design chart puts 27, 18 and
 * 12 speakers in a 100 x 70 ft room at 8, 10 and 12 ft ceilings: the room's area over (2 x ceiling)², rounded. A room
 * narrower than that spacing (a corridor) takes one row, one speaker per spacing along it. A gym, cafeteria, warehouse
 * or hall takes horns or wall speakers, not this chart (EDC's labor row "Indoor horn install (gym, cafeteria or
 * warehouse)"), so it only needs one speaker at least. Plot reads no ceiling height, so it takes 10 ft, the middle of
 * Bogen's chart. `speakersForRoom` is that chart; `roomTakes` is what EDC hangs, the count `paging room` asks for.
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

/**
 * What EDC hangs in a room is about one ceiling speaker per 900 sq ft, rounded, one at least: far fewer than Bogen's
 * chart. Each room EDC drew, by its plan's area:
 * - OWNCS (blind test 2 job 08, Nyquist PA Rev G, PA-S01 schedule, areas from the architect's plans): every classroom,
 *   lab and office from 74 to 650 sq ft takes one (Grade 6 to 8 rooms 535 to 650, STEM 555, Art 524, Science 476).
 * - Hawthorne Christian (blind test 3 job 04, zone diagram pp1 to 4): classrooms and labs of 700 to 1,300 sq ft take one
 *   (Y130 Science Lab 1,107, Y132 Media Center 1,275); Y201 (1,475) and Y301 (1,608) take two; the Loft (3,321) four.
 * - NWR7 (blind test 05, Elements list SO 118541): one in each office and the conference room.
 * At 900 sq ft each of these lands on EDC's count. Bogen's 400 sq ft put 2 or 3 in Hawthorne's classrooms (98 drop-ins
 * to EDC's 74). Where EDC hangs more (OWNCS library 897 sq ft: 4, lobby 637: 3, kitchen 368: 2) the rule asks fewer,
 * never more (docs/research/rule-evidence-audit.md, owner's call). A corridor keeps Bogen's one per 20 ft.
 */
export const ROOM_SQ_FT_PER_SPEAKER = 900;

/** Speakers EDC hangs in a room of this name and size: one per 900 sq ft in a room, Bogen's row in a corridor. */
export function roomTakes(name: string, size: { sqFt: number; longFt: number; wideFt: number } | null, high = false): number {
  if (!size || high || HIGH_ROOM.test(name)) return 1;
  // A corridor is narrow and long: Hawthorne's Y134 classroom, 35 by 20 ft, is no corridor though it is 20 ft wide.
  const width = size.longFt > 0 ? size.sqFt / size.longFt : 0;
  if (width <= 2 * CEILING_FT && size.longFt >= 2.5 * width) return speakersForRoom(name, size);
  return Math.max(1, Math.round(size.sqFt / ROOM_SQ_FT_PER_SPEAKER));
}

export type RoomCount = { readonly room: string; readonly sqFt: number | null; readonly takes: number; readonly has: number; readonly shapeId: string; readonly high?: true };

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

/** Each room outlined on a Sheet (its Locations), with the speakers it takes and the speakers in it. A room marked high (`paging room --high`) takes one at least. */
export function roomCounts(doc: PlotDocument, sheet: Sheet): RoomCount[] {
  const perFt = hornInPerFt(sheet);
  const speakers = speakersOn(doc, sheet);
  const high = new Set(pagingPlanOf(doc).highRooms ?? []);
  return sheet.shapes.flatMap((shape) => {
    if (shape.geom.kind !== "zone") return [];
    const geom = shape.geom as ZoneGeom;
    const room = zoneRoomLabel(geom) || "Room";
    const size = perFt ? roomSize(geom.points, perFt) : null;
    const has = speakers.filter((device) => device.placement.kind === "placed" && inside(device.placement.xIn, device.placement.yIn, geom.points)).length;
    const isHigh = high.has(shape.id);
    return [{ room, sqFt: size ? Math.round(size.sqFt) : null, takes: roomTakes(room, size, isHigh), has, shapeId: shape.id, ...(isHigh ? { high: true as const } : {}) }];
  });
}
