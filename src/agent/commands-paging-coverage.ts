import type { PlotDocument } from "../document/model.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { CEILING_FT, ROOM_SQ_FT_PER_SPEAKER, roomCounts } from "../document/systems/speaker-rooms.ts";
import { pagingPlanOf, setPagingPlanAction } from "../document/paging-plan.ts";
import { hornLineHints, hornSpots, PAGE_DB, type HornLineHint } from "../document/systems/horn-coverage.ts";
import { areaCoverage, type AreaCoverage } from "../document/systems/horn-area.ts";
import type { SystemHost } from "../document/systems/host.ts";
import { arg, ArgsError, bool, flag } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { findPlanSheetRef, findSheetRef } from "./refs.ts";
import { outlineRoomActions } from "./room-outline.ts";

/**
 * "At 30 W, the horn's top tap, ...": a floor sized at a lower tap takes about (reach / top reach)² of the horns at the
 * top tap. EDC hangs its BDT30As at 30 W at Simon & Schuster (Warehouse 2 in 3 rows of 4; round 2 gap 2: Plot sized a
 * 3 x 8 grid at 15 W and never said 30 W takes about half). Empty when the horns already hang at their top tap.
 */
export function topTapWords(hint: Pick<HornLineHint, "reachFt" | "topW" | "topReachFt">): string {
  if (!hint.topW || !hint.topReachFt || hint.topReachFt <= hint.reachFt) return "";
  const share = (hint.reachFt / hint.topReachFt) ** 2;
  const fewer = share > 0.4 && share < 0.6 ? "about half the horns" : `about ${Math.round((1 - share) * 100)}% fewer horns`;
  return ` At ${hint.topW} W, the horn's top tap, it reaches about ${hint.topReachFt} ft, so the same floor takes ${fewer} for about the same amplifier watts.`;
}

/** "Warehouse 3: its 14 horns hang in one line ..." for `job check` (a hint, never a fault). */
export function hornLineHintText(hint: HornLineHint): string {
  const where = `${hint.area} on ${drawingNumber(hint.sheetId)}`;
  const reach = `At ${hint.watts} W a horn reaches about ${hint.reachFt} ft (${PAGE_DB} dB by its maker's chart)`;
  const check = `Check the floor: plot paging coverage <job> ${drawingNumber(hint.sheetId)} --area "x,y x,y x,y x,y".`;
  const top = topTapWords(hint);
  // EDC's own words stay out of the hint (Plot is sold to any contractor); the rows come from Simon & Schuster, p1.
  const rows = "hang horns in rows across the racks, each row within two reaches of the next";
  if (hint.kind === "oneLine") return `${where}: its ${hint.horns} horns hang in one line, ${hint.feet} ft long. ${reach}, so floor farther than that from the line gets no clear page. If the area is deeper, ${rows}.${top} ${check}`;
  if (hint.kind === "lines") return `${where}: its ${hint.horns} horns hang in ${hint.lines} lines, each ${hint.lengthFt} ft long or more, up to ${hint.feet} ft apart. ${reach}, so the floor between the lines gets no clear page. Add a line between them, or ${rows}.${top} ${check}`;
  if (hint.kind === "strip") return `${where}: its ${hint.horns} horns reach a strip about ${hint.feet} ft deep and ${hint.lengthFt} ft long. ${reach}. If the area is deeper than the strip, ${rows}.${top} ${check}`;
  return `${where}: two of its horns stand ${hint.feet} ft apart. ${reach}, so the floor between them gets no clear page. Add a horn in the gap.${top} ${check}`;
}

/** The job's horn hints as one line, or null. */
export function hornCoverageHint(doc: PlotDocument): string | null {
  const hints = hornLineHints(doc as unknown as SystemHost);
  return hints.length ? hints.map(hornLineHintText).join(" ") : null;
}

/** The grid at the horns' top tap, and what it saves, beside the grid at their own tap. */
function topTapGrid(own: { rows: number; columns: number }, top: NonNullable<AreaCoverage["gridAtTopTap"]>, ownWatts: number) {
  const horns = top.rows * top.columns;
  const mine = own.rows * own.columns;
  return {
    gridAtTopTap: { ...top, horns },
    topTap: `At ${top.watts} W, the horn's top tap, a horn reaches about ${top.reachFt} ft, so a ${top.rows} x ${top.columns} grid of ${horns} horns covers this floor (${(horns * top.watts).toLocaleString("en-US")} W), where your tap takes ${mine} (${(mine * ownWatts).toLocaleString("en-US")} W).`,
  };
}

function ringArg(text: string): { xIn: number; yIn: number }[] {
  const points = text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))) throw new ArgsError(`--area takes Viewport inches as "x,y x,y x,y", not "${text}".`);
  const ring = points.map(([xIn, yIn]) => ({ xIn: xIn!, yIn: yIn! }));
  // Two corners are a rectangle.
  if (ring.length === 2) return [ring[0]!, { xIn: ring[1]!.xIn, yIn: ring[0]!.yIn }, ring[1]!, { xIn: ring[0]!.xIn, yIn: ring[1]!.yIn }];
  if (ring.length < 3) throw new ArgsError('--area needs two corners or three points at least, like --area "10,2 20,8".');
  return ring;
}

/** Each room outlined on a Sheet, as `paging room` lists it. */
function roomRows(doc: PlotDocument, sheet: Sheet) {
  return roomCounts(doc, sheet).map((room) => ({ room: room.room, ...(room.sqFt !== null ? { sqFt: room.sqFt } : {}), speakersItTakes: room.takes, speakersInIt: room.has, ...(room.high ? { high: true } : {}), id: room.shapeId }));
}

/** The plan with this room marked high, or not. */
function withHighRoom(doc: PlotDocument, id: string, high: boolean) {
  const plan = pagingPlanOf(doc);
  const rest = (plan.highRooms ?? []).filter((one) => one !== id);
  return setPagingPlanAction({ ...plan, highRooms: high ? [...rest, id] : rest });
}

/** The room of this name on the Sheet, its Shape id. */
function roomNamed(doc: PlotDocument, sheet: Sheet, name: string): string {
  const key = name.trim().toLowerCase();
  const rooms = roomCounts(doc, sheet);
  const found = rooms.filter((room) => room.room.trim().toLowerCase() === key);
  if (found.length === 1) return found[0]!.shapeId;
  if (found.length > 1) throw new ArgsError(`${drawingNumber(sheet.id)} has ${found.length} rooms named "${name}". Rename one, or undo and outline it again.`);
  throw new ArgsError(`${drawingNumber(sheet.id)} has no room named "${name}". Its rooms: ${rooms.map((room) => room.room).join(", ") || "none yet"}.`);
}

export const PAGING_COVERAGE_COMMANDS: Command[] = [
  {
    name: "paging room",
    usage: 'plot paging room <job> <sheet> [--name "Stair A" --area "x,y x,y" | "x,y x,y x,y ..." [--high]] [--name "Main Area" --high | --low]',
    summary: `Outline a room on a plan, most of all a scan Plot can't read room names on, and see how many paging speakers it takes. --area is two corners or an outline in Viewport inches; the room is a Location, named --name. On a scaled plan a room takes one ceiling speaker per ${ROOM_SQ_FT_PER_SPEAKER} sq ft, one at least, and a corridor one every ${2 * CEILING_FT} ft (Bogen's spacing at a ${CEILING_FT} ft ceiling). A gym, cafeteria, warehouse or hall takes one at least, since it takes horns or wall speakers; --high marks any other room that way, such as a high room with no ceiling grid. --name with --high or --low and no --area marks a room already outlined. A --name the Sheet already has redraws that room, never adds a second. For a camera count, use camera room. job check lists the outlined rooms short of speakers, and stops asking you to check a scan by eye once its rooms are outlined. With no --area it lists the rooms on the Sheet. One undo step.`,
    run: (ctx, args) => {
      const ref = arg(args, 1, "the Sheet, like B01");
      const areaText = flag(args, "area");
      const name = flag(args, "name");
      const high = bool(args, "high");
      const low = bool(args, "low");
      if (high && low) throw new ArgsError("Give --high or --low, not both.");
      if (areaText === undefined) {
        if (name !== undefined && (high || low)) {
          let sheetId = "";
          const result = write(ctx, args, (doc) => {
            const sheet = findSheetRef(doc, ref);
            sheetId = sheet.id;
            return [withHighRoom(doc, roomNamed(doc, sheet, name), high)];
          }, high ? "Mark room high" : "Mark room low");
          return { ...result, ...read(ctx, args, (doc) => ({ rooms: roomRows(doc, findSheetRef(doc, sheetId || ref)) })) };
        }
        if (name !== undefined) throw new ArgsError('Give --area with --name, like --area "10,2 20,8", or --high or --low to mark a room already outlined.');
        if (high || low) throw new ArgsError(`Give the room's --name with --${high ? "high" : "low"}, like --name "Main Area".`);
        return read(ctx, args, (doc) => {
          const sheet = findSheetRef(doc, ref);
          return { sheet: drawingNumber(sheet.id), rooms: roomRows(doc, sheet) };
        });
      }
      if (name === undefined || !name.trim() || name === "true") throw new ArgsError('Give the room a --name, like --name "Stair A".');
      const points = ringArg(areaText);
      let id = "";
      let sheetId = "";
      // A room the Sheet has by this name is redrawn, not added twice (room-outline.ts); it keeps its high mark.
      const result = write(ctx, args, (doc) => {
        const sheet = findPlanSheetRef(doc, ref, "Rooms go");
        sheetId = sheet.id;
        const out = outlineRoomActions(sheet, name, points);
        id = out.id;
        return [...out.actions, ...(high ? [withHighRoom(doc, id, true)] : [])];
      }, "Outline room");
      return read(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, sheetId || ref);
        const rows = roomRows(doc, sheet);
        const room = rows.find((row) => row.id === id) ?? null;
        return { ...result, ...(room ? { room } : {}), rooms: rows };
      });
    },
  },
  {
    name: "paging coverage",
    usage: 'plot paging coverage <job> <sheet> [--area "x,y x,y" | "x,y x,y x,y ..."]',
    summary: `How far each horn on a scaled plan carries a clear page (${PAGE_DB} dB from its maker's chart: a Bogen BDT30A reaches about 80 ft at 30 W, 57 ft at 15 W, 40 ft at 7.5 W; an SPT15A about 80 ft at 15 W, 57 ft at 7.5 W). --area, two corners or an outline in Viewport inches, adds how much of that floor the horns inside reach, the spot farthest from any horn, and the rows and columns of horns a square grid takes to cover it; horns below their top tap also get that grid at the top tap, which takes fewer horns. Writes nothing.`,
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const host = doc as unknown as SystemHost;
        const spots = hornSpots(host, sheet);
        const areaText = flag(args, "area");
        const horns = spots.map((spot) => ({ tag: spot.device.name, area: spot.area, watts: spot.watts, reachFt: spot.reachFt }));
        if (!areaText) return { sheet: drawingNumber(sheet.id), horns, ...(spots.length ? {} : { note: "No horn here that Plot has a maker's chart for, or the plan has no scale." }) };
        const found = areaCoverage(host, sheet, ringArg(areaText));
        if (!found) throw new ArgsError(`${drawingNumber(sheet.id)} has no scale, so Plot cannot measure the floor. Set one with plot sheet scale.`);
        return {
          sheet: drawingNumber(sheet.id),
          area: { sqFt: found.areaSqFt, horns: found.horns.length, coveredPercent: found.coveredPercent, farthestFromHornFt: found.farthestFt, ...(found.farthestAt ? { farthestAt: `${found.farthestAt.xIn},${found.farthestAt.yIn}` } : {}) },
          ...(found.gridNeeded ? { gridToCover: { ...found.gridNeeded, horns: found.gridNeeded.rows * found.gridNeeded.columns } } : { note: "No horn inside the area. Add horns, then check again." }),
          ...(found.gridNeeded && found.gridAtTopTap ? topTapGrid(found.gridNeeded, found.gridAtTopTap, Math.min(...found.horns.map((spot) => spot.watts))) : {}),
          horns: found.horns.map((spot) => ({ tag: spot.device.name, watts: spot.watts, reachFt: spot.reachFt })),
        };
      }),
  },
];
