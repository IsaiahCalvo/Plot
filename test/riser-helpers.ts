import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** Riser test jobs: plan Sheets per floor, a door and a camera Typical with their real cables. */

export function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

export const sectionOf = (doc: PlotDocument, letter: string) => doc.sections.find((item) => item.letter === letter)!;
export const riserSheets = (doc: PlotDocument) => sectionOf(doc, "C").sheets.filter((sheet) => sheet.kind === "riser");

/** A school: plan Sheets B1..Bn for floors 1..n, cameras on A1 cable N1 Typical, doors on the A1 door Typical (L). */
export function schoolJob(floors: number, perFloor: { cameras: number; doors: number }): PlotDocument {
  // Riser tests: the schedules stay off the set, so each of the many steps lays out the riser alone (slice 12).
  let doc = noAutoSchedules(createProject({ name: "Lincoln Elementary" }));
  const library = builtinTypicalsLibrary();
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_N1, cableTypes: library.cableTypes, id: "ty-n1" });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: library.cableTypes, id: "ty-a1" });
  doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-c", typicalId: "ty-n1" });
  doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "ty-a1" });
  for (let floor = 1; floor <= floors; floor += 1) {
    doc = act(doc, { type: "createSheet", section: "B", buildingFloor: floor });
    const sheetId = `B${floor}`;
    for (let n = 0; n < perFloor.cameras; n += 1) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: 2 + n, yIn: 3 });
    for (let n = 0; n < perFloor.doors; n += 1) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-d", xIn: 2 + n, yIn: 6 });
  }
  return doc;
}

export function withClosets(doc: PlotDocument, closets: readonly { id: string; name: string; floor: number; room?: string; building?: string }[]): PlotDocument {
  let next = doc;
  for (const closet of closets) {
    next = act(next, { type: "addCloset", closet: { id: closet.id, name: closet.name, buildingFloor: closet.floor, room: closet.room ?? "", building: closet.building ?? "" } });
  }
  return next;
}
