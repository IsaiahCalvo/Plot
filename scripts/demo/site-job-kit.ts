// Shared pieces for the live test site's sample jobs (make-site-jobs.ts):
// place a generated school plan on a Sheet, map plan feet to Viewport inches,
// name the room a point is in, and drop Devices with their room filled in.
import { applyAction, type PlotAction, type PlotDocument } from "../../src/document/index.ts";
import { largestFittingScale } from "../../src/document/printed-scale.ts";
import { viewportBoxInches } from "../../src/document/sheet.ts";
import { SCHOOL } from "./make-school-plan.mjs";

export const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument =>
  actions.reduce((next, action) => applyAction({ document: next, action }), document);

export type Pt = { xIn: number; yIn: number };

export function sheetOf(document: PlotDocument, sheetId: string) {
  return document.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === sheetId)!;
}

/** Puts the plan PDF on the Sheet at the largest standard scale that fits; drawn at 1/8" = 1'-0". */
export function placeSchoolPlan(document: PlotDocument, sheetId: string, bytes: Buffer, fileName: string): PlotDocument {
  const native = 1 / 96;
  const fit = largestFittingScale({
    pageWidthIn: SCHOOL.widthPt / 72, pageHeightIn: SCHOOL.heightPt / 72, native,
    view: viewportBoxInches(sheetOf(document, sheetId)),
  })!;
  return act(document, {
    type: "placeUnderlay", sheetId, fileName, mimeType: "application/pdf",
    bytesBase64: bytes.toString("base64"), page: 1, pageCount: 1, sourceWidth: SCHOOL.widthPt, sourceHeight: SCHOOL.heightPt,
    placeAt: { native, target: fit.paperInPerWorldIn, label: fit.label },
  });
}

/** Plan feet (x east, y north from the building's south-west corner) to Viewport inches on that Sheet. */
export function planToSheet(document: PlotDocument, sheetId: string): (xFt: number, yFt: number) => Pt {
  const placement = sheetOf(document, sheetId).viewport.underlay!.placement;
  const k = placement.widthIn / SCHOOL.widthPt;
  return (xFt, yFt) => ({
    xIn: placement.xIn + (SCHOOL.x0 + xFt * SCHOOL.ftPt) * k,
    yIn: placement.yIn + (SCHOOL.heightPt - (SCHOOL.y0 + yFt * SCHOOL.ftPt)) * k,
  });
}

type Room = [x0: number, y0: number, x1: number, y1: number, name: string];

const WING: (floor: number) => Room[] = (floor) => {
  const n = (k: number) => `${floor}${String(k).padStart(2, "0")}`;
  const upperNames = ["Classroom", "Classroom", "Science Lab", "Classroom", "Library", "Classroom", "Classroom", "Art Room", "Music"];
  const name = (k: number) => (floor === 1 ? "Classroom" : upperNames[k - 1]!);
  const rooms: Room[] = [];
  for (let k = 0; k < 5; k += 1) rooms.push([k * 30, 0, k * 30 + 30, 32, `${name(k + 1)} ${n(k + 1)}`]);
  for (let k = 0; k < 4; k += 1) rooms.push([k * 30, 42, k * 30 + 30, 74, `${name(k + 6)} ${n(k + 6)}`]);
  rooms.push([120, 42, 132, 58, `IDF ${n(10)}`], [120, 58, 132, 74, "Storage"], [132, 42, 150, 74, "Restrooms"], [0, 32, 240, 42, "Corridor"]);
  return rooms;
};

const GROUND_EAST: Room[] = [
  [150, 0, 175, 32, "Principal"], [175, 0, 195, 32, "Main Office"], [195, 0, 215, 32, "Lobby"],
  [215, 0, 240, 16, "MDF 120"], [215, 16, 240, 32, "Nurse"],
  [150, 42, 195, 80, "Cafeteria"], [150, 80, 195, 110, "Kitchen"], [195, 42, 240, 110, "Gymnasium"],
];

/** The room a plan point falls in, as he would type it in the schedule's Location. */
export function roomAt(floor: number, x: number, y: number): string {
  const rooms = floor === 1 ? [...WING(1), ...GROUND_EAST] : WING(floor);
  const hit = rooms.find(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  return hit ? hit[4] : "Exterior";
}

export type Drop = [blockId: string, xFt: number, yFt: number];

/** Drops each Device and types its room into Location. Returns the new Devices' ids in order. */
export function dropAll(document: PlotDocument, sheetId: string, floor: number, drops: readonly Drop[]): { doc: PlotDocument; ids: string[] } {
  const at = planToSheet(document, sheetId);
  let doc = document;
  const ids: string[] = [];
  for (const [blockId, x, y] of drops) {
    doc = act(doc, { type: "dropDevice", sheetId, blockId, ...at(x, y) });
    const id = doc.devices.at(-1)!.id;
    ids.push(id);
    doc = act(doc, { type: "editScheduleField", deviceId: id, field: "location", value: roomAt(floor, x, y) });
  }
  return { doc, ids };
}
