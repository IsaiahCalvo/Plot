// The live test site's sample jobs, written as JSON the site loads at start:
//   node scripts/demo/make-site-jobs.ts <out dir>
// - "Sample School": a made-up one-story K-12 school (make-school-plan.mjs) with
//   front Sheets, an MDF and an IDF, card reader doors on Typical A1, cameras on
//   N1, access points on W1, an ACP, home runs, the set schedules on Sheets, an
//   issue recorded, and a site plan on a made-up aerial (make-aerial.mjs).
// - "Sample Two-Story School": the same ground floor plus a second floor, an
//   IDF on each floor, so the riser shows two floors.
// No customer names or customer drawings: every plan and name here is made up.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createProject, preparePlotForSave, type PlotAction, type PlotDocument } from "../../src/document/index.ts";
import { builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";
import { SET_SCHEDULE_KINDS } from "../../src/document/set-schedules/index.ts";
import { act, dropAll, planToSheet, placeSchoolPlan, type Drop } from "./site-job-kit.ts";
import { addSitePlan } from "./site-plan-sheet.ts";

const [outDir, floor1Pdf = "scripts/demo/school-floor-1.pdf", floor2Pdf = "scripts/demo/school-floor-2.pdf"] = process.argv.slice(2);
if (!outDir) throw new Error("usage: make-site-jobs.ts <out dir> [floor-1.pdf] [floor-2.pdf]");

const library = builtinTypicalsLibrary();
const TYPICALS = [["lib-door-a1", "block-cr"], ["lib-camera-n1", "block-c"], ["lib-net-w1", "block-wap"]] as const;

/** A1 doors, N1 cameras, W1 access points: each new Device of that Block takes its Typical. */
function withTypicals(document: PlotDocument): PlotDocument {
  let doc = document;
  for (const [libId, blockId] of TYPICALS) {
    // Drawn by the typical generator from the wiring, never a picture cropped from a customer's set.
    const typical = { ...library.typicals.find((t) => t.id === libId)!, drawing: { kind: "generated", generator: "typical-gen", spec: null } } as const;
    const id = `sample-${libId.replace(/^lib-/, "")}`;
    doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id });
    doc = act(doc, { type: "setBlockDefaultTypical", blockId, typicalId: id });
  }
  return doc;
}

function titleBlock(document: PlotDocument, name: string): PlotDocument {
  let doc = document;
  const fields = [["site", "Main Campus"], ["address", "100 Example Road, Anytown, USA"], ["systemsDescription", "Security and Network Systems"]] as const;
  for (const [field, value] of fields) doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field, value } });
  for (const [field, value] of [["submittalNumber", "SUB-001"], ["jobNumber", "SAMPLE-01"], ["status", "For Review"]] as const) {
    doc = act(doc, { type: "editFront", edit: { field, value } } as PlotAction);
  }
  return doc;
}

// Ground floor, in plan feet (make-school-plan.mjs).
const DOORS_1: Drop[] = [
  ["block-cr", 199.5, -2.5], ["block-dc", 205, 1.4], // main entry
  ["block-cr", -2.5, 30.5], ["block-dc", 1.4, 38], // west corridor exit
  ["block-cr", 242.5, 43.5], ["block-dc", 238.6, 38], // east corridor exit
  ["block-cr", 242.5, 78.5], ["block-dc", 238.6, 73], // gym exit
  ["block-cr", 174, 112.5], ["block-dc", 178, 108.6], // kitchen service door
  ["block-cr", 120.5, 40.3], ["block-dc", 123.5, 43.6], // IDF 110
];
const CAMERAS_1: Drop[] = [
  ["block-c", 10, 37], ["block-c", 45, 37], ["block-c", 80, 37], ["block-c", 115, 37], ["block-c", 150, 37], ["block-c", 185, 37], ["block-c", 232, 37],
  ["block-c", 205, 27], ["block-c", 156, 76], ["block-c", 190, 47], ["block-c", 199, 105], ["block-c", 236, 47], ["block-c", 190, 105],
];
const APS_1: Drop[] = [
  ...[15, 45, 75, 105, 135].map((x): Drop => ["block-wap", x, 24]),
  ...[15, 45, 75, 105].map((x): Drop => ["block-wap", x, 50]),
  ["block-wap", 185, 24], ["block-wap", 172, 52], ["block-wap", 217, 92], ["block-wap", 162, 100],
];
const OTHER_1: Drop[] = [["block-acp", 236, 3], ["block-sw", 229, 3], ["block-sw", 126, 52], ["block-md", 212, 28], ["block-pb", 190, 3], ["block-ic", 211, -2.5]];

const DOORS_2: Drop[] = [["block-cr", 2.5, 44], ["block-dc", 1.4, 39], ["block-cr", 120.5, 40.3], ["block-dc", 123.5, 43.6]];
const CAMERAS_2: Drop[] = [["block-c", 10, 37], ["block-c", 45, 37], ["block-c", 80, 37], ["block-c", 115, 37], ["block-c", 145, 37]];
const APS_2: Drop[] = [...[15, 45, 75, 105, 135].map((x): Drop => ["block-wap", x, 24]), ...[15, 45, 75, 105].map((x): Drop => ["block-wap", x, 50])];

function closets(document: PlotDocument, floors: 1 | 2): PlotDocument {
  let doc = act(
    document,
    { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "120", buildingFloor: 1 } } as PlotAction,
    { type: "addCloset", closet: { id: "closet-idf1", name: "IDF 1", room: "110", buildingFloor: 1 } } as PlotAction,
  );
  if (floors === 2) doc = act(doc, { type: "addCloset", closet: { id: "closet-idf2", name: "IDF 2", room: "210", buildingFloor: 2 } } as PlotAction);
  doc = act(doc, { type: "setMainCloset", closetId: "closet-mdf" } as PlotAction);
  const acp = doc.devices.find((d) => d.blockId === "block-acp");
  const equipment = [
    ...(acp ? [{ id: "eq-acp1", kind: "panel", name: acp.name, closetId: "closet-mdf", deviceId: acp.id }] : []),
    { id: "eq-sw-mdf", kind: "switch", name: "SW-MDF", closetId: "closet-mdf", portCount: 48 },
    { id: "eq-sw-idf1", kind: "switch", name: "SW-IDF1", closetId: "closet-idf1", portCount: 48 },
    ...(floors === 2 ? [{ id: "eq-sw-idf2", kind: "switch", name: "SW-IDF2", closetId: "closet-idf2", portCount: 24 }] : []),
  ];
  for (const item of equipment) doc = act(doc, { type: "addEquipment", equipment: item } as PlotAction);
  return doc;
}

/** Classroom-wing Devices on floor 1 run to IDF 1; the rest of floor 1 runs to the MDF. */
function wingToIdf(document: PlotDocument, wingIds: string[]): PlotDocument {
  return act(document, { type: "setHomeCloset", deviceIds: wingIds, closetId: "closet-idf1" } as PlotAction);
}

function homeRuns(document: PlotDocument): PlotDocument {
  const at = planToSheet(document, "B1");
  return act(
    document,
    { type: "drawPathway", sheetId: "B1", id: "path-wing", kind: "homeRun", toLabel: "IDF 1", points: [at(10, 39), at(126, 39), at(126, 48)] } as PlotAction,
    { type: "drawPathway", sheetId: "B1", id: "path-office", kind: "homeRun", toLabel: "MDF", points: [at(150, 40), at(212, 40), at(212, 10), at(226, 10)] } as PlotAction,
  );
}

function groundFloor(doc0: PlotDocument, plan1: Buffer): { doc: PlotDocument; wing: string[] } {
  let doc = placeSchoolPlan(doc0, "B1", plan1, "Sample School Floor 1.pdf");
  const all = [...DOORS_1, ...CAMERAS_1, ...APS_1, ...OTHER_1];
  const dropped = dropAll(doc, "B1", 1, all);
  doc = dropped.doc;
  const wing = dropped.ids.filter((_, i) => all[i]![1] < 150 && all[i]![1] > 0);
  return { doc, wing };
}

export function sampleSchool(plan1: Buffer, aerial: Buffer): PlotDocument {
  let doc = act(createProject({ name: "Sample School" }), { type: "createFrontSheets" } as PlotAction, { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = titleBlock(withTypicals(doc), "Sample School");
  const ground = groundFloor(doc, plan1);
  doc = wingToIdf(closets(ground.doc, 1), ground.wing);
  doc = homeRuns(doc);
  doc = addSitePlan(doc, aerial);
  for (const kind of SET_SCHEDULE_KINDS) doc = act(doc, { type: "putScheduleOnSheets", kind } as PlotAction);
  doc = act(doc, { type: "recordIssue", issue: { number: "0", date: "10/01/26", description: "Submittal", basis: "Sample drawings", by: "EDC" } } as PlotAction);
  return act(doc, { type: "clearSelection" }, { type: "setLastOpenSheet", sheetId: "B1" });
}

export function sampleTwoStory(plan1: Buffer, plan2: Buffer): PlotDocument {
  let doc = act(createProject({ name: "Sample Two-Story School" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = titleBlock(withTypicals(doc), "Sample Two-Story School");
  const ground = groundFloor(doc, plan1);
  doc = placeSchoolPlan(ground.doc, "B2", plan2, "Sample School Floor 2.pdf");
  doc = dropAll(doc, "B2", 2, [...DOORS_2, ...CAMERAS_2, ...APS_2, ["block-sw", 126, 52]]).doc;
  doc = wingToIdf(closets(doc, 2), ground.wing);
  doc = homeRuns(doc);
  return act(doc, { type: "clearSelection" }, { type: "setLastOpenSheet", sheetId: "B1" });
}

const isMain = process.argv[1]?.endsWith("make-site-jobs.ts");
if (isMain) {
  const plan1 = readFileSync(floor1Pdf);
  const plan2 = readFileSync(floor2Pdf);
  const aerial = readFileSync("scripts/demo/demo-aerial.png");
  mkdirSync(outDir, { recursive: true });
  for (const [file, doc] of [["sample-school.json", sampleSchool(plan1, aerial)], ["sample-two-story.json", sampleTwoStory(plan1, plan2)]] as const) {
    const json = JSON.stringify(preparePlotForSave(doc));
    writeFileSync(path.join(outDir, file), json);
    const sheets = doc.sections.flatMap((s) => s.sheets.map((sheet) => sheet.id)).join(" ");
    console.log(file, `${(json.length / 1024).toFixed(0)} KB`, "devices:", doc.devices.length, "sheets:", sheets);
  }
}
