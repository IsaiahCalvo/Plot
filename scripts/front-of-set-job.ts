// A Rock Center sized job for checking the front Sheets against SE-011:
// project facts, many floor plans, doors on Typical A1, cameras, three issues.
//   node scripts/front-of-set-job.ts <out dir> [floors]
// Writes front-job.plt and front.pdf (the A Sheets only) into <out dir>.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, savePlot, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

export function rockCenterJob(floors = 24): PlotDocument {
  let doc = act(createProject({ name: "Rock Center Hotel" }), { type: "createFrontSheets" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
  for (const [field, value] of [["site", "32 West 48th Street"], ["address", "New York, NY 10036"], ["systemsDescription", "Security System"]] as const) {
    doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field, value } });
  }
  for (let floor = 2; floor <= floors; floor += 1) doc = act(doc, { type: "createSheet", section: "B", buildingFloor: floor });
  doc = act(doc, { type: "editFront", edit: { field: "submittalNumber", value: "SE-011" } });
  doc = act(doc, { type: "editFront", edit: { field: "jobNumber", value: "NC22N5380" } });
  doc = act(doc, { type: "editFront", edit: { field: "status", value: "For Record" } });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: builtinTypicalsLibrary().cableTypes, id: "a1" });
  for (const x of [3, 6, 9]) {
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: x, yIn: 5 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "a1" } });
  }
  for (const [block, x] of [["block-c", 12], ["block-c", 14], ["block-cr", 16], ["block-md", 18], ["block-pb", 20], ["block-ic", 22]] as const) {
    doc = act(doc, { type: "dropDevice", sheetId: "B2", blockId: block, xIn: x, yIn: 6 });
  }
  const issues = [
    { number: "0", date: "11/15/24", description: "Submittal", basis: "Up to Bulletin 5 – 10/01/2024", by: "IC" },
    { number: "1", date: "02/20/25", description: "Revised per comments", basis: "Up to Bulletin 7 – 02/03/2025", by: "IC" },
    { number: "2", date: "05/06/25", description: "Revised per Bulletin 8", basis: "Up to Bulletin 8 – 04/24/2025", by: "IC" },
  ];
  for (const issue of issues) doc = act(doc, { type: "recordIssue", issue });
  return doc;
}

const out = process.argv[2];
if (out) {
  mkdirSync(out, { recursive: true });
  const doc = rockCenterJob(Number(process.argv[3] ?? 24));
  savePlot({ document: doc, path: path.join(out, "front-job.plt") });
  const front = doc.sections.find((section) => section.letter === "A")!.sheets.length;
  writeFileSync(path.join(out, "front.pdf"), await renderIssuePdf(doc, { kind: "range", from: 1, to: front }));
  console.log(`wrote ${front} front pages to ${out}`);
}
