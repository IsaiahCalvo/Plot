// The live test site's sample jobs, written as JSON the site loads at start:
//   node scripts/demo/make-site-jobs.ts <out dir>
// - "Sample School": a made-up one-story K-12 school (make-school-plan.mjs) with
//   front Sheets, an MDF and an IDF, card reader doors on Typical A1, Axis N1 and
//   Verkada cameras, access points on W1, an ACP, home runs, the set schedules on Sheets, an
//   issue recorded, and a site plan on a made-up aerial (make-aerial.mjs).
// - "Sample Two-Story School": the same front Sheets and ground floor plus a
//   second floor, an IDF on each floor, so the riser shows two floors.
// No customer names or customer drawings: every plan and name here is made up.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createProject, preparePlotForSave, type PlotAction, type PlotDocument } from "../../src/document/index.ts";
import { builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";
import { withEdcBlockDefaults } from "../../src/document/block-defaults.ts";
import { PRINTED_SCHEDULES } from "../../src/document/schedule-actions.ts";
import { patchingLinesOf } from "../../src/document/patching.ts";
import { SET_SCHEDULE_KINDS, rowCount, setScheduleOf } from "../../src/document/set-schedules/index.ts";
import { act, dropAll, planToSheet, placeSchoolPlan, type Drop } from "./site-job-kit.ts";
import { addSitePlan } from "./site-plan-sheet.ts";
import { keptSample } from "./sample-cache.ts";
import { homeClosetOf } from "../../src/document/links/closets.ts";
import { findCableType } from "../../src/document/cable-types.ts";
import { renumberTypicalActions } from "../../src/document/typical-numbers.ts";
import { landAllPlans } from "../../src/document/land-all.ts";


const library = builtinTypicalsLibrary();
const TYPICALS = [["lib-door-a1", "block-cr"], ["lib-camera-n1", "block-c"], ["lib-net-w1", "block-wap"], ["lib-door-a9", "block-ic"]] as const;

/** A1 doors, N1 cameras, W1 access points, A9 intercoms: each new Device of that Block takes its Typical. */
function withTypicals(document: PlotDocument): PlotDocument {
  let doc = document;
  for (const [libId, blockId] of TYPICALS) {
    // Every shipped Typical is drawn by the typical generator from its wiring, never a picture cropped from a customer's set.
    const typical = library.typicals.find((t) => t.id === libId)!;
    const id = `sample-${libId.replace(/^lib-/, "")}`;
    doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id });
    if (blockId) doc = act(doc, { type: "setBlockDefaultTypical", blockId, typicalId: id });
  }
  // Every other Block takes EDC's default, as a New Project's do: a Verkada camera, speaker or clock dropped on a sample gets its Typical (bughunt 5).
  return { ...doc, stencil: withEdcBlockDefaults(doc.stencil) };
}

function titleBlock(document: PlotDocument, name: string): PlotDocument {
  let doc = document;
  const fields = [["site", "Main Campus"], ["address", "100 Example Road, Anytown, USA"], ["systemsDescription", "Security and Network Systems"]] as const;
  for (const [field, value] of fields) doc = act(doc, { type: "editTitleBlockField", sheetId: "B1", edit: { field, value } });
  // "For Review" is not one of the listed statuses: it goes in as Custom with its own words, or a save
  // turned the Project's status to None while every Sheet still stamped For Review (bughunt 31).
  for (const [field, value] of [["submittalNumber", "SUB-001"], ["jobNumber", "SAMPLE-01"], ["customStatus", "For Review"], ["status", "Custom"]] as const) {
    doc = act(doc, { type: "editFront", edit: { field, value } } as PlotAction);
  }
  return doc;
}

// Ground floor, in plan feet (make-school-plan.mjs).
const DOORS_1: Drop[] = [
  ["block-cr", 199.5, -2.5], ["block-dc", 201.5, 1.2], // main entry
  ["block-cr", -2.5, 30.5], ["block-dc", 1.2, 32.5], // west corridor exit
  ["block-cr", 242.5, 43.5], ["block-dc", 238.8, 42], // east corridor exit
  ["block-cr", 242.5, 78.5], ["block-dc", 238.8, 77], // gym exit
  ["block-cr", 174, 112.5], ["block-dc", 176, 108.8], // kitchen service door
  ["block-cr", 120.5, 40.3], ["block-dc", 123.5, 43.6], // IDF 110
];
// A real job's mix (Schneider fidelity round 5 wants O01 to show more than one camera): Verkada CD53 domes
// beside Axis N1 domes in the corridors, CH53 multisensors over the big rooms, CB53 bullets outside.
const CAMERAS_1: Drop[] = [
  ["block-c", 10, 37], ["block-vk-cd53", 45, 37], ["block-c", 80, 37], ["block-vk-cd53", 115, 37], ["block-vk-cd53", 150, 37], ["block-c", 185, 37], ["block-vk-cd53", 232, 37],
  ["block-c", 205, 27], ["block-vk-ch53", 156, 76], ["block-vk-cd53", 190, 47], ["block-vk-ch53", 199, 105], ["block-vk-ch53", 236, 47], ["block-c", 190, 105],
  ["block-vk-cb53", -2, -2], ["block-vk-cb53", 242, -2], ["block-vk-cb53", 242, 112],
];
const APS_1: Drop[] = [
  ...[15, 45, 75, 105, 135].map((x): Drop => ["block-wap", x, 24]),
  ...[15, 45, 75, 105].map((x): Drop => ["block-wap", x, 50]),
  ["block-wap", 185, 24], ["block-wap", 172, 52], ["block-wap", 217, 92], ["block-wap", 162, 100],
];
// The wing's doors land on a second ACP in IDF 1 (room 110): the west exit is too far from the MDF for
// a reader cable (about 270 ft on a 250 ft cable, bughunt 35), so a drafter hangs a panel in the wing's closet.
const OTHER_1: Drop[] = [["block-acp", 236, 3], ["block-sw", 229, 3], ["block-sw", 126, 52], ["block-ic", 211, -2.5], ["block-acp", 124, 56]];

// Wireless classroom locks upstairs in the two-story sample (Isaiah, 2026-11-09: "see the radius" of the
// gateways): Schlage LE ENGAGE locks on the wing's first eight classroom doors (make-school-plan.mjs),
// each within the 30 ft of a Schlage GWE in the corridor ceiling (data sheet 110842), four a gateway (up
// to 5 allowed). The gateways' GW Block is made the way he makes it on a job (block add --name GW).
const GATEWAYS_2: Drop[] = [["block-gw", 30, 35], ["block-gw", 97, 35]];
const WIRELESS_LOCKS_2: Drop[] = [
  ...[25, 55, 85, 115].map((x): Drop => ["block-cr", x - 1.5, 30.5]),
  ...[22, 52, 82, 112].map((x): Drop => ["block-cr", x + 1.5, 43.5]),
];

/** The gateways and wireless locks on B2, on the sample's own GWE (M10) and LE lock (C3) Typicals. Returns their ids. */
function wirelessLocks(document: PlotDocument): { doc: PlotDocument; ids: string[] } {
  let doc = document;
  for (const libId of ["lib-misc-m10", "lib-door-c3"]) {
    const typical = library.typicals.find((t) => t.id === libId)!;
    doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id: `sample-${libId.replace(/^lib-/, "")}` });
  }
  doc = act(doc, { type: "addBlock", name: "GW", figure: "equipment", category: "Doors", typicalId: "sample-misc-m10" } as PlotAction);
  const blockId = doc.stencil.blocks.find((block) => block.name === "GW")!.id;
  const gateways = dropAll(doc, "B2", 2, GATEWAYS_2.map(([, x, y]): Drop => [blockId, x, y]));
  const locks = dropAll(gateways.doc, "B2", 2, WIRELESS_LOCKS_2);
  doc = act(locks.doc, { type: "setDeviceTypical", deviceIds: locks.ids, value: { kind: "ref", typicalId: "sample-door-c3" } } as PlotAction);
  return { doc, ids: [...gateways.ids, ...locks.ids] };
}

const DOORS_2: Drop[] = [["block-cr", 2.5, 44], ["block-dc", 1.4, 39], ["block-cr", 120.5, 40.3], ["block-dc", 123.5, 43.6]];
const CAMERAS_2: Drop[] = [["block-c", 10, 37], ["block-vk-cd53", 45, 37], ["block-c", 80, 37], ["block-vk-cd53", 115, 37], ["block-vk-cd53", 145, 37], ["block-vk-cb53", -2, 76]];
const APS_2: Drop[] = [...[15, 45, 75, 105, 135].map((x): Drop => ["block-wap", x, 24]), ...[15, 45, 75, 105].map((x): Drop => ["block-wap", x, 50])];

/** Each closet's Switch Device on the plan, by closet id: the closet's one switch. */
type ClosetSwitches = Readonly<Record<string, string>>;

function closets(document: PlotDocument, floors: 1 | 2, switches: ClosetSwitches, panels: ClosetSwitches): PlotDocument {
  let doc = act(
    document,
    { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "120", buildingFloor: 1 } } as PlotAction,
    { type: "addCloset", closet: { id: "closet-idf1", name: "IDF 1", room: "110", buildingFloor: 1 } } as PlotAction,
  );
  if (floors === 2) doc = act(doc, { type: "addCloset", closet: { id: "closet-idf2", name: "IDF 2", room: "210", buildingFloor: 2 } } as PlotAction);
  doc = act(doc, { type: "setMainCloset", closetId: "closet-mdf" } as PlotAction);
  // Each ACP hangs in its closet: the MDF's and IDF 1's on floor 1, IDF 2's upstairs.
  const acps = doc.devices.filter((d) => d.blockId === "block-acp");
  // Each closet's switch is its Switch Device on the plan, so the riser, G02, the Patching Schedule and the parts list name it one way (SW-1-01).
  const ports: Record<string, number> = { "closet-mdf": 48, "closet-idf1": 48, "closet-idf2": 24 };
  const switchGear = Object.entries(switches).map(([closetId, deviceId]) => {
    doc = act(doc, { type: "setHomeCloset", deviceIds: [deviceId], closetId } as PlotAction);
    const name = doc.devices.find((d) => d.id === deviceId)!.name;
    return { id: `eq-sw-${closetId.replace(/^closet-/, "")}`, kind: "switch", name, closetId, portCount: ports[closetId], deviceId };
  });
  const equipment = [
    ...acps.map((acp, i) => ({ id: `eq-acp${i + 1}`, kind: "panel", name: acp.name, closetId: Object.keys(panels).find((closetId) => panels[closetId] === acp.id) ?? (acp.buildingFloor === 2 ? "closet-idf2" : "closet-mdf"), deviceId: acp.id })),
    ...switchGear,
  ];
  for (const item of equipment) doc = act(doc, { type: "addEquipment", equipment: item } as PlotAction);
  return doc;
}

/** Classroom-wing Devices on floor 1 run to IDF 1; the rest of floor 1 runs to the MDF. */
function wingToIdf(document: PlotDocument, wingIds: string[]): PlotDocument {
  return act(document, { type: "setHomeCloset", deviceIds: wingIds, closetId: "closet-idf1" } as PlotAction);
}

/**
 * Every camera and access point cable lands on a port of its home closet's
 * switch, in Schedule order, so the Links check finds no open far end. Door
 * hardware is left to the panel layout, which lands it on the ACP (H02).
 */
function landOnSwitches(document: PlotDocument): PlotDocument {
  const next = new Map<string, number>();
  let doc = document;
  for (const run of document.cableRuns ?? []) {
    if (run.a.kind !== "device" || run.b.kind !== "open") continue;
    // Only data cables (the A family) land on a switch port; lock and REX cables never do. The
    // main entry's intercom is a door, but its A1 runs to the switch; left open, the sample's
    // closet card offered "Land 1 cable on SW-1-01" on the first look (bughunt 11).
    if (!/^A\d/.test(findCableType(doc.cableTypes, run.cableTypeId ?? "")?.code ?? "")) continue;
    const deviceId = run.a.deviceId;
    const device = doc.devices.find((d) => d.id === deviceId)!;
    const closet = homeClosetOf(doc, device)?.closet;
    const sw = (doc.equipment ?? []).find((e) => e.kind === "switch" && e.closetId === closet?.id);
    if (!sw) continue;
    // Cameras placed after the switch landed on it by themselves (land-all.ts): skip their ports.
    const taken = new Set((doc.cableRuns ?? []).flatMap((one) => (one.b.kind === "port" && one.b.equipmentId === sw.id ? [one.b.port] : [])));
    let port = (next.get(sw.id) ?? 0) + 1;
    while (taken.has(String(port))) port += 1;
    next.set(sw.id, port);
    doc = act(doc, { type: "landRun", runId: run.id, on: { equipmentId: sw.id }, port: String(port) } as PlotAction);
  }
  // Each access panel then takes its own port, as Land all gives it (bughunt 18).
  for (const plan of landAllPlans(doc)) doc = act(doc, plan.action as PlotAction);
  return doc;
}

/**
 * What the plan shows (Isaiah, 2026-11-09): the first camera turns View cones on, and sixteen cones
 * buried the sample's plan, so it opens with Camera views off and Gateway reach on (the two-story
 * sample's B2 has the gateways). Both are a box
 * under the Sheet's card (Show), and each prints only while it shows.
 */
function coverageShown(document: PlotDocument): PlotDocument {
  const plans = document.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan");
  return act(
    document,
    ...plans.map((sheet) => sheet.id).flatMap((sheetId) => [
      { type: "setSheetLayerHidden", sheetId, layerId: "layer-view-cones", hidden: true } as PlotAction,
      { type: "setSheetLayerHidden", sheetId, layerId: "layer-coverage", hidden: false } as PlotAction,
    ]),
  );
}

/** Every Sheet says what systems it shows, so Issue has no blank Systems Description to report. */
function systemsEverywhere(document: PlotDocument): PlotDocument {
  let doc = document;
  for (const sheet of doc.sections.flatMap((section) => section.sheets)) {
    if (sheet.titleBlock.systemsDescription.trim()) continue;
    doc = act(doc, { type: "editTitleBlockField", sheetId: sheet.id, edit: { field: "systemsDescription", value: "Security and Network Systems" } });
  }
  return doc;
}

/**
 * Close up each Typical family the way Issue's Renumber Typicals does (A1, A5, A9 become A1, A2, A3), so his
 * first Issue shows no skip box. Each copy keeps its library link, so a lookup by library code still finds it.
 */
function renumbered(document: PlotDocument): PlotDocument {
  return act(document, ...(renumberTypicalActions(document.typicals) as PlotAction[]));
}

function homeRuns(document: PlotDocument): PlotDocument {
  const at = planToSheet(document, "B1");
  return act(
    document,
    { type: "drawPathway", sheetId: "B1", id: "path-wing", kind: "homeRun", toLabel: "IDF 1", points: [at(10, 39), at(126, 39), at(126, 48)] } as PlotAction,
    { type: "drawPathway", sheetId: "B1", id: "path-office", kind: "homeRun", toLabel: "MDF", points: [at(150, 40), at(212, 40), at(212, 10), at(226, 10)] } as PlotAction,
  );
}

function groundFloor(doc0: PlotDocument, plan1: Buffer): { doc: PlotDocument; wing: string[]; switches: Record<string, string>; panels: Record<string, string> } {
  let doc = placeSchoolPlan(doc0, "B1", plan1, "Sample School Floor 1.pdf");
  const all = [...DOORS_1, ...CAMERAS_1, ...APS_1, ...OTHER_1];
  const dropped = dropAll(doc, "B1", 1, all);
  doc = dropped.doc;
  // The west exit's reader sits outside the wall (x below 0) and is the wing's door all the same.
  // The kitchen service door lands on IDF 1's ACP, the nearer panel, so its cables run to IDF 1 too.
  const kitchen = [DOORS_1[8], DOORS_1[9]];
  const wing = dropped.ids.filter((_, i) => (all[i]![1] < 150 && (all[i]![1] > 0 || all[i]![0] === "block-cr")) || kitchen.includes(all[i]));
  // The switch and the ACP in the wing (IDF 110) are IDF 1's; the ones by the office are the MDF's.
  const switches: Record<string, string> = {};
  const panels: Record<string, string> = {};
  all.forEach(([block, x], i) => {
    if (block === "block-sw") switches[x < 150 ? "closet-idf1" : "closet-mdf"] = dropped.ids[i]!;
    if (block === "block-acp") panels[x < 150 ? "closet-idf1" : "closet-mdf"] = dropped.ids[i]!;
  });
  // The main entry is a door like the rest (Isaiah, 2026-11-03): card reader, door contact and lock on
  // A1, no REX. The lock's own request-to-exit switch is the egress; the reader's L cable reaches all three.
  for (const id of [dropped.ids[0]!, dropped.ids[1]!]) {
    doc = act(doc, { type: "editScheduleField", deviceId: id, field: "door", value: "Main Entry" });
  }
  return { doc, wing, switches, panels };
}

/**
 * Slice 12: schedules print by themselves. A sample job is built with them
 * off (each of its hundreds of steps would lay them out again), then puts in
 * every one it fills, as a new job would have them, and leaves the rest
 * automatic: an empty LENS, paging or clock schedule prints no "No devices
 * yet." page (bughunt 11), and appears with its first row.
 */
function buildingOff(doc: PlotDocument): PlotDocument {
  return { ...doc, schedulesOff: [...PRINTED_SCHEDULES] };
}

function schedulesIn(doc: PlotDocument): PlotDocument {
  let next = doc;
  for (const kind of SET_SCHEDULE_KINDS) if (kind !== "storage" && rowCount(setScheduleOf(next, kind)) > 0) next = act(next, { type: "setScheduleInSet", kind, on: true } as PlotAction);
  if (patchingLinesOf(next).length > 0) next = act(next, { type: "setScheduleInSet", kind: "patching", on: true } as PlotAction);
  return { ...next, schedulesOff: [] };
}

export function sampleSchool(plan1: Buffer, aerial: Buffer): PlotDocument {
  return keptSample("sample-school", [plan1, aerial], () => buildSampleSchool(plan1, aerial));
}

function buildSampleSchool(plan1: Buffer, aerial: Buffer): PlotDocument {
  let doc = act(buildingOff(createProject({ name: "Sample School" })), { type: "createFrontSheets" } as PlotAction, { type: "createSheet", section: "B", name: "First Floor Plan", buildingFloor: 1 });
  doc = titleBlock(withTypicals(doc), "Sample School");
  const ground = groundFloor(doc, plan1);
  doc = wingToIdf(closets(ground.doc, 1, ground.switches, ground.panels), ground.wing);
  doc = homeRuns(doc);
  doc = landOnSwitches(addSitePlan(doc, aerial));
  doc = schedulesIn(doc);
  // Issued last, as it stands: the issue keeps a mark of the set (set-mark.ts), and the job must open as "Revision 0 is out".
  doc = act(renumbered(systemsEverywhere(coverageShown(doc))), { type: "recordIssue", issue: { number: "0", date: "10/01/26", description: "Submittal", basis: "Sample drawings", by: "EDC" } } as PlotAction);
  return act(doc, { type: "clearSelection" }, { type: "setLastOpenSheet", sheetId: "B1" });
}

export function sampleTwoStory(plan1: Buffer, plan2: Buffer): PlotDocument {
  return keptSample("sample-two-story", [plan1, plan2], () => buildSampleTwoStory(plan1, plan2));
}

function buildSampleTwoStory(plan1: Buffer, plan2: Buffer): PlotDocument {
  let doc = act(buildingOff(createProject({ name: "Sample Two-Story School" })), { type: "createFrontSheets" } as PlotAction, { type: "createSheet", section: "B", name: "First Floor Plan", buildingFloor: 1 }, { type: "createSheet", section: "B", name: "Second Floor Plan", buildingFloor: 2 });
  doc = titleBlock(withTypicals(doc), "Sample Two-Story School");
  const ground = groundFloor(doc, plan1);
  doc = placeSchoolPlan(ground.doc, "B2", plan2, "Sample School Floor 2.pdf");
  const upstairs = dropAll(doc, "B2", 2, [...DOORS_2, ...CAMERAS_2, ...APS_2, ["block-sw", 126, 52], ["block-acp", 124, 56]]);
  doc = upstairs.doc;
  const switches = { ...ground.switches, "closet-idf2": upstairs.ids.at(-2)! };
  doc = wirelessLocks(doc).doc;
  doc = landOnSwitches(wingToIdf(closets(doc, 2, switches, ground.panels), ground.wing));
  doc = schedulesIn(homeRuns(doc));
  return act(renumbered(systemsEverywhere(coverageShown(doc))), { type: "clearSelection" }, { type: "setLastOpenSheet", sheetId: "B1" });
}

const isMain = process.argv[1]?.endsWith("make-site-jobs.ts");
if (isMain) {
  const [outDir, floor1Pdf = "scripts/demo/school-floor-1.pdf", floor2Pdf = "scripts/demo/school-floor-2.pdf"] = process.argv.slice(2);
  if (!outDir) throw new Error("usage: make-site-jobs.ts <out dir> [floor-1.pdf] [floor-2.pdf]");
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
