import { cameraSpots } from "../document/camera-area.ts";
import { garageSheet, roomKind } from "../document/camera-room-rules.ts";
import { namedAreas } from "../document/sheet-named-areas.ts";
import type { PlotDocument } from "../document/model.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag } from "./args.ts";
import { areaRoomRow } from "./camera-rooms-row.ts";
import { read, write, type Command } from "./command-types.ts";
import { findPlanSheetRef, findSheetRef } from "./refs.ts";
import { outlineRoomActions, roomRing, roomsNamed } from "./room-outline.ts";

type Host = Parameters<typeof cameraSpots>[0];

/** The kinds of room Plot counts cameras for by size, as a hint names them. */
const KINDS_WORDS = "corridors, studios, rack rooms, lockers and parking decks";

/** One outlined room in camera words: its kind and, on a scaled plan, the cameras it takes and has. */
function cameraRoomRow(doc: PlotDocument, sheet: Sheet, name: string, ring: readonly { xIn: number; yIn: number }[]) {
  const host = doc as unknown as Host;
  const garage = garageSheet(sheet, doc.project?.name ?? "");
  const kind = roomKind(name, garage);
  if (!kind) return { room: name, hint: `Plot counts cameras by size only for ${KINDS_WORDS}, and this name names none of them. Measure what the cameras see with plot camera coverage --area "${name}". A hint only.` };
  const row = areaRoomRow(host, sheet, ring, name, cameraSpots(host, sheet), garage);
  if (!row) return { room: name, kind, hint: "The plan has no scale, so Plot can't measure the room. Set one with plot sheet scale. A hint only." };
  return { room: name, ...row };
}

/** Each room outlined on the Sheet, in camera words. */
function cameraRooms(doc: PlotDocument, sheet: Sheet) {
  return namedAreas(sheet).map((area) => cameraRoomRow(doc, sheet, area.name, area.ring));
}

export const CAMERA_ROOM_COMMANDS: Command[] = [
  {
    name: "camera room",
    usage: 'plot camera room <job> <sheet> [--name "Corridor 2" --area "x,y x,y" | "x,y x,y x,y ..."] [--name "Corridor 2" --remove]',
    summary: `Outline a room on a plan for a camera count: it becomes a Location named --name, and camera coverage counts it. --area is two corners or an outline in Viewport inches. A --name the Sheet already has redraws that room, never adds a second. The reply gives the room's kind and, on a scaled plan, how many cameras it takes and has: ${KINDS_WORDS} (on a garage's Sheet, open deck) take a count by their size; a deck at grade or on the roof takes none. --remove takes the room of that name off. With no --area it lists the rooms on the Sheet. One undo step.`,
    run: (ctx, args) => {
      const ref = arg(args, 1, "the Sheet, like B01");
      const areaText = flag(args, "area");
      const name = flag(args, "name");
      const named = name !== undefined && name.trim() !== "" && name !== "true";
      if (bool(args, "remove")) {
        if (!named) throw new ArgsError('Give the room to take off with --name, like --name "Corridor 2".');
        if (areaText !== undefined) throw new ArgsError("Give --area or --remove, not both.");
        let sheetId = "";
        const result = write(ctx, args, (doc) => {
          const sheet = findSheetRef(doc, ref);
          sheetId = sheet.id;
          const ids = roomsNamed(sheet, name);
          if (ids.length === 0) throw new ArgsError(`${drawingNumber(sheet.id)} has no room named "${name}". Its rooms: ${namedAreas(sheet).map((one) => one.name).join(", ") || "none yet"}.`);
          return [{ type: "deleteShapes", sheetId: sheet.id, shapeIds: ids }];
        }, "Remove room");
        return { ...result, ...read(ctx, args, (doc) => ({ rooms: cameraRooms(doc, findSheetRef(doc, sheetId || ref)) })) };
      }
      if (areaText === undefined) {
        if (name !== undefined) throw new ArgsError('Give --area with --name, like --area "10,2 20,8", or --remove to take the room off.');
        return read(ctx, args, (doc) => {
          const sheet = findSheetRef(doc, ref);
          return { sheet: drawingNumber(sheet.id), rooms: cameraRooms(doc, sheet) };
        });
      }
      if (!named) throw new ArgsError('Give the room a --name, like --name "Corridor 2".');
      const points = roomRing(areaText);
      let sheetId = "";
      let replaced = false;
      const result = write(ctx, args, (doc) => {
        const sheet = findPlanSheetRef(doc, ref, "Rooms go");
        sheetId = sheet.id;
        const out = outlineRoomActions(sheet, name, points);
        replaced = out.replaced;
        return out.actions;
      }, "Outline room");
      return read(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, sheetId || ref);
        return { ...result, ...(replaced ? { replaced: true } : {}), room: cameraRoomRow(doc, sheet, name.trim(), points), rooms: cameraRooms(doc, sheet).map((row) => row.room) };
      });
    },
  },
];
