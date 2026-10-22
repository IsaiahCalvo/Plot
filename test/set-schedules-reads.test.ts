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
import { watchDeviceReads, sameReads } from "../src/document/set-schedules/device-reads.ts";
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

describe("schedules kept across Device edits", () => {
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

  for (const [name, action] of steps) {
    it(`${name}: the printed schedules match a fresh working out`, () => {
      printed(doc);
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

  it("keeps when an unread field changes and drops when a read one does", () => {
    const devices = [device("a", { location: "Hall", model: "X" }), device("b")];
    const { reads } = watchDeviceReads(devices, (watched) => watched.map((one) => one.fields?.location ?? ""));
    expect(sameReads(reads, [device("a", { location: "Hall", model: "Y" }, "words"), devices[1]!])).toBe(true);
    expect(sameReads(reads, [device("a", { location: "Lobby", model: "X" }), devices[1]!])).toBe(false);
    expect(sameReads(reads, [devices[0]!])).toBe(false);
    expect(sameReads(reads, [devices[1]!, devices[0]!])).toBe(false);
    // b had no fields: gaining some is a change.
    expect(sameReads(reads, [devices[0]!, device("b", { location: "Hall" })])).toBe(false);
  });

  it("a whole-Device read keeps only the same Device", () => {
    const devices = [device("a", { location: "Hall" })];
    const { reads } = watchDeviceReads(devices, (watched) => JSON.stringify(watched));
    expect(sameReads(reads, devices)).toBe(true);
    expect(sameReads(reads, [device("a", { location: "Hall" })])).toBe(false);
  });
});
