import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";

/**
 * The jobs the riser walk uses (`scripts/riser-walk.mjs`), written into the
 * jobs root given as the first argument:
 * - "Riser School": the demo office plan as floors 1 to 3 of one school
 *   (Duplicate Sheet with its Devices), no closets yet; the walk adds them.
 * - "Riser Campus": the same school plus a gym on its own plan, with an MDF,
 *   two IDFs and a gym closet already in, so the campus Sheet draws.
 */

const root = process.argv[2];
if (!root) throw new Error("Usage: node scripts/riser-job.ts <jobs root>");

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const demo = readFileSync(path.join(import.meta.dirname, "..", "src", "demo", "demo-job.json"), "utf8");

function school(name: string): PlotDocument {
  let doc = parsePlot(demo);
  doc = act(doc, { type: "renameProject", name });
  doc = act(doc, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true, title: "Second Floor Plan" });
  doc = act(doc, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 3, bringDevices: true, title: "Third Floor Plan" });
  return doc;
}

function write(doc: PlotDocument): void {
  const file = path.join(root, doc.project.name, `${doc.project.name}.plt`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, serializePlot(doc));
  console.log(file);
}

write(school("Riser School"));

let campus = school("Riser Campus");
const third = campus.sections.flatMap((section) => section.sheets).find((sheet) => sheet.buildingFloor === 3 && sheet.kind === "plan")!;
campus = act(campus, { type: "setSheetBuildingFloor", sheetId: third.id, buildingFloor: 1 });
campus = act(campus, { type: "setSheetBuilding", sheetId: third.id, building: "Gym" });
campus = act(campus, { type: "addCloset", closet: { id: "mdf", name: "MDF", room: "1-03", buildingFloor: 1 } });
campus = act(campus, { type: "addCloset", closet: { id: "idf2", name: "IDF 2", room: "2-14", buildingFloor: 2 } });
campus = act(campus, { type: "addCloset", closet: { id: "gym", name: "IDF G", room: "G-101", buildingFloor: 1, building: "Gym" } });
write(campus);
