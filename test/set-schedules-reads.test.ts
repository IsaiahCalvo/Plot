// A Device edit lays out only the schedules that read what it changed
// (set-schedules/device-reads.ts). This walks every kind of edit on the
// Sample School and, after each, checks the kept tables, page layouts, page
// counts and the issued pages' words against the same job worked out afresh.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { SET_SCHEDULE_KINDS, setScheduleOf } from "../src/document/set-schedules/index.ts";
import { setScheduleLayout, setScheduleKindOfSheet, withSetScheduleSheets } from "../src/document/set-schedules/sheets.ts";
import { madeContentOps, type PrintDocument } from "../src/document/print.ts";
import { probe, watchDeviceReads, sameReads } from "../src/document/set-schedules/device-reads.ts";
import type { Typical } from "../src/document/typicals.ts";
import type { Device } from "../src/document/device.ts";

const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");

/** Everything the set prints from its schedules, as JSON. */
function printed(doc: PlotDocument): string {
  const tables = SET_SCHEDULE_KINDS.map((kind) => setScheduleOf(doc, kind));
  const layouts = SET_SCHEDULE_KINDS.map((kind) => setScheduleLayout(doc, kind).pages.length);
  const sheets = doc.sections.flatMap((section) => section.sheets).filter((sheet) => setScheduleKindOfSheet(sheet));
  const pages = sheets.map((sheet) => `${sheet.id} ${sheet.name} ${madeContentOps(doc as unknown as PrintDocument, sheet) ?? ""}`);
  return JSON.stringify({ tables, layouts, pages });
}

/** The same job with every object new, so no cache anywhere knows it. */
const afresh = (doc: PlotDocument): PlotDocument => structuredClone(doc);

describe("schedules kept across Device and Typical edits", () => {
  let doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const camera = doc.devices.find((device) => device.name === "C-1-03")!;
  const door = doc.devices.find((device) => device.name.startsWith("CR-"))!;
  const other = doc.devices.find((device) => device.name.startsWith("WAP-"))!;
  const placed = camera.placement.kind === "placed" ? camera.placement.sheetId : "";
  const cableType = doc.cableTypes[0]!;
  const typical = doc.typicals[0]!;
  const fields = ["location", "description", "model", "mountHeight", "surface", "ceilingType", "wallType", "zone", "tag"] as const;
  const steps: [string, PlotAction][] = [
    ...fields.map((field): [string, PlotAction] => [`camera ${field}`, { type: "editScheduleField", deviceId: camera.id, field, value: field === "mountHeight" ? "9 ft" : field === "tag" ? "C-1-93" : `New ${field}` }]),
    ...(["door", "hardware", "panel", "fireRelease", "location", "description"] as const).map((field): [string, PlotAction] => [`door ${field}`, { type: "editScheduleField", deviceId: door.id, field, value: `New ${field}` }]),
    ["camera cable", { type: "setDeviceLinkText", deviceId: camera.id, field: "cable", text: "(2)A1" }],
    ["camera typical", { type: "setDeviceLinkText", deviceId: camera.id, field: "typical", text: "TBD" }],
    ["patching switch port", { type: "editPatchingField", deviceId: other.id, field: "vlan", value: "20" }],
    ["status", { type: "setDeviceStatus", deviceIds: [other.id], status: "existing" }],
    ["move", { type: "moveDevices", sheetId: placed, deviceIds: [camera.id], dxIn: 3, dyIn: 1 }],
    ["view", { type: "setDeviceView", deviceId: camera.id, view: { zoomDeg: 40 } }],
    ["tag spot", { type: "setDeviceTag", deviceIds: [camera.id], at: { dxIn: 0.3, dyIn: 0.2 } }],
    ["rotation", { type: "setDeviceRotation", deviceIds: [camera.id], rotationDeg: 90 }],
    ["cable type", { type: "editCableType", cableTypeId: cableType.id, patch: { description: "Renamed cable" } }],
    ["typical", { type: "editTypical", typicalId: typical.id, patch: { subtitle: "Renamed detail" } }],
    ["rounding", { type: "setCableRounding", rounding: "nearest" }],
    ["print view", { type: "setTableView", kind: "camera", view: { sort: { col: "tag", dir: "desc" } } }],
    ["delete", { type: "deleteDevice", deviceId: other.id }],
  ];
  // Typical edits, read off the job as it stands at that step. The door Typical's detail Sheet prints as
  // "A1(L01)" on the door rows, so its paging is part of what they read.
  const wired = (job: PlotDocument) => job.typicals.find((one) => one.wiring?.parts.some((part) => part.terminals.length > 0))!;
  const unused = (job: PlotDocument) => job.typicals.find((one) => !one.pinned && !job.devices.some((device) => device.typical?.kind === "ref" && device.typical.typicalId === one.id) && !job.stencil.blocks.some((block) => block.defaultTypicalId === one.id)) ?? job.typicals.at(-1)!;
  const typicalSteps: [string, (job: PlotDocument) => PlotAction][] = [
    ["typical title", (job) => ({ type: "editTypical", typicalId: wired(job).id, patch: { title: "Renamed title" } })],
    ["typical parts", (job) => ({ type: "editTypical", typicalId: wired(job).id, patch: { parts: [...wired(job).parts.slice(1), ...wired(job).parts.slice(0, 1)] } })],
    ["typical terminals", (job) => {
      const part = wired(job).wiring!.parts.find((one) => one.terminals.length > 0)!;
      return { type: "editTypicalWiring", typicalId: wired(job).id, edit: { op: "renameTerminal", part: part.id, terminal: part.terminals[0]!.name, label: "Z9" } };
    }],
    ["typical cable rule", (job) => ({ type: "editTypical", typicalId: wired(job).id, patch: { cableLabelRule: "CR-Z-xx-yy" } })],
    ["typical default cable", (job) => ({ type: "editTypical", typicalId: wired(job).id, patch: { defaultCable: { kind: "tbd" } } })],
    ["typical picture", (job) => ({ type: "editTypical", typicalId: wired(job).id, patch: { drawing: { kind: "none" } } })],
    ["typical code", (job) => ({ type: "setTypicalCode", typicalId: wired(job).id, family: wired(job).family, number: 77 })],
    ["paging: a detail pinned onto the details", (job) => ({ type: "editTypical", typicalId: unused(job).id, patch: { pinned: true } })],
    ["paging: a detail taken off", (job) => ({ type: "deleteTypical", typicalId: unused(job).id })],
  ];
  const all: [string, (job: PlotDocument) => PlotAction][] = [...steps.map(([name, action]): [string, (job: PlotDocument) => PlotAction] => [name, () => action]), ...typicalSteps];

  for (const [name, make] of all) {
    it(`${name}: the printed schedules match a fresh working out`, () => {
      printed(doc);
      const action = make(doc);
      try {
        doc = applyAction({ document: doc, action });
      } catch (error) {
        throw new Error(`${name} did not apply: ${String(error)}`);
      }
      const kept = printed(doc);
      const fresh = afresh(doc);
      expect(kept).toBe(printed(fresh));
      // The schedule Sheets the edit left are the ones a fresh job lays out: nothing to add or drop.
      expect(withSetScheduleSheets(fresh)).toBe(fresh.sections);
    });
  }
});

describe("device reads", () => {
  const device = (id: string, fields?: Record<string, string>, description = ""): Device => ({ id, description, fields } as unknown as Device);
  const job = (devices: Device[], typicals: Typical[] = []) => ({ devices, typicals });
  const typical = (id: string, title: string, drawing = "pic"): Typical => ({ id, title, drawing } as unknown as Typical);

  it("keeps when an unread field changes and drops when a read one does", () => {
    const devices = [device("a", { location: "Hall", model: "X" }), device("b")];
    const { reads } = watchDeviceReads(job(devices), (watched) => watched.devices.map((one) => one.fields?.location ?? ""));
    expect(sameReads(reads, job([device("a", { location: "Hall", model: "Y" }, "words"), devices[1]!]))).toBe(true);
    expect(sameReads(reads, job([device("a", { location: "Lobby", model: "X" }), devices[1]!]))).toBe(false);
    expect(sameReads(reads, job([devices[0]!]))).toBe(false);
    expect(sameReads(reads, job([devices[1]!, devices[0]!]))).toBe(false);
    // b had no fields: gaining some is a change.
    expect(sameReads(reads, job([devices[0]!, device("b", { location: "Hall" })]))).toBe(false);
  });

  it("a whole-Device read keeps only the same Device", () => {
    const devices = [device("a", { location: "Hall" })];
    const { reads } = watchDeviceReads(job(devices), (watched) => JSON.stringify(watched.devices));
    expect(sameReads(reads, job(devices))).toBe(true);
    expect(sameReads(reads, job([device("a", { location: "Hall" })]))).toBe(false);
  });

  it("Typicals are read per Typical and per field; a probe is asked again", () => {
    const typicals = [typical("t1", "Door"), typical("t2", "Camera")];
    let pages = "L01";
    const { reads } = watchDeviceReads(job([], typicals), (watched) => `${watched.typicals[0]!.title} ${probe("page", watched, () => pages)}`);
    expect(sameReads(reads, job([], [typical("t1", "Door", "new picture"), typical("t2", "Renamed")]))).toBe(true);
    expect(sameReads(reads, job([], [typical("t1", "Door 2"), typicals[1]!]))).toBe(false);
    pages = "L02";
    expect(sameReads(reads, job([], typicals))).toBe(false);
  });
});

describe("schedules kept across a riser label move", () => {
  // An arrow nudge of a riser label worked every schedule out again: 400 ms of each press on Watchung (Nov 10).
  it("hands back the same tables after a label is nudged, moved with others, or retyped", () => {
    // A saved job holds its (empty) hand values ahead of other parts; the first one set moves them to the end.
    let doc: PlotDocument = { overrides: {}, ...sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")) };
    const before = SET_SCHEDULE_KINDS.map((kind) => setScheduleOf(doc, kind));
    doc = applyAction({ document: doc, action: { type: "moveRiserLabel", key: "any-group", dxIn: 0.2, dyIn: 0.1 } });
    expect(Object.keys(doc).at(-1) === "overrides" || Object.keys(doc).indexOf("overrides") > 0).toBe(true);
    doc = applyAction({ document: doc, action: { type: "moveRiserLabels", moves: [{ key: "any-group", dxIn: 0.3, dyIn: 0.1 }, { key: "other-group", dxIn: 0.1, dyIn: 0 }] } });
    expect(Object.keys(doc.overrides ?? {}).some((name) => name.startsWith("riser/"))).toBe(true);
    SET_SCHEDULE_KINDS.forEach((kind, index) => expect(setScheduleOf(doc, kind), kind).toBe(before[index]));
    expect(printed(doc)).toBe(printed(afresh(doc)));
  });
});

describe("schedules worked out ahead in idle time", () => {
  it("works out one a turn until none is left, and those are the tables a later ask gets", async () => {
    const { warmNextSetSchedule } = await import("../src/document/set-schedules/index.ts");
    const doc = afresh(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
    let turns = 0;
    while (warmNextSetSchedule(doc)) turns += 1;
    // What several schedules read (closets, tag numbers, cable runs, wall fields) takes turns of its own first (KAL-981):
    // one each, and more for the cable runs when the computer is slow or the job is big (KAL-1016).
    expect(turns).toBeGreaterThanOrEqual(4 + SET_SCHEDULE_KINDS.length);
    expect(turns).toBeLessThan(40 + SET_SCHEDULE_KINDS.length);
    expect(warmNextSetSchedule(doc)).toBe(false);
    expect(printed(doc)).toBe(printed(afresh(doc)));
  });
});
