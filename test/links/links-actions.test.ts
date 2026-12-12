import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../../src/document/model.ts";
import { cableTag, equipmentOf, runsOfDevice } from "../../src/document/links/index.ts";
import { modelFindings } from "../../src/document/links/document.ts";

const NOW = new Date("2026-10-02T12:00:00Z");
const act = (document: PlotDocument, action: PlotAction) => applyAction({ document, action, now: NOW });
const drop = (document: PlotDocument, blockId: string, xIn = 4) => act(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 4 });
const job = () => act(createProject({ name: "Job", now: NOW }), { type: "createSheet", section: "B" });
const texts = (doc: PlotDocument) => modelFindings(doc).map((item) => item.text);
const a1 = (doc: PlotDocument, count = 1) => ({ kind: "list" as const, items: [{ cableTypeId: doc.cableTypes.find((t) => t.code === "A1")!.id, count }] });

describe("landing cables by hand", () => {
  it("lands a door cable on the panel drawn on the plan, and the panel follows the Device's tag", () => {
    let doc = drop(drop(job(), "block-cr"), "block-acp", 8);
    const [reader, acp] = doc.devices;
    doc = act(doc, { type: "setDeviceCable", deviceIds: [reader!.id], value: a1(doc) });
    const run = runsOfDevice(doc, reader!.id)[0]!;
    doc = act(doc, { type: "landRun", runId: run.id, on: { deviceId: acp!.id } });
    const panel = equipmentOf(doc).find((item) => item.deviceId === acp!.id)!;
    expect(panel).toMatchObject({ kind: "panel", name: "ACP-1-01" });
    expect(runsOfDevice(doc, reader!.id)[0]!.b).toEqual({ kind: "equipment", equipmentId: panel.id });
    doc = act(doc, { type: "editScheduleField", deviceId: acp!.id, field: "tag", value: "ACP-LOBBY" });
    expect(equipmentOf(doc).find((item) => item.id === panel.id)?.name).toBe("ACP-LOBBY");
    // Landing again on the same panel reuses it.
    doc = act(doc, { type: "landRun", runId: run.id, on: { deviceId: acp!.id } });
    expect(equipmentOf(doc).filter((item) => item.deviceId === acp!.id)).toHaveLength(1);
  });

  it("drops the panel row with its deleted ACP Device, and the door cable comes loose (River Edge gap 22)", () => {
    let doc = drop(drop(job(), "block-cr"), "block-acp", 8);
    const [reader, acp] = doc.devices;
    doc = act(doc, { type: "setDeviceCable", deviceIds: [reader!.id], value: a1(doc) });
    doc = act(doc, { type: "landRun", runId: runsOfDevice(doc, reader!.id)[0]!.id, on: { deviceId: acp!.id } });
    expect(equipmentOf(doc).some((item) => item.deviceId === acp!.id)).toBe(true);
    doc = act(doc, { type: "deleteDevice", deviceId: acp!.id });
    expect(equipmentOf(doc).some((item) => item.deviceId === acp!.id)).toBe(false);
    expect(runsOfDevice(doc, reader!.id)[0]!.b).toEqual({ kind: "open" });
    expect(texts(doc).filter((text) => /gone/.test(text))).toEqual([]);
  });

  it("asks for a port when a cable lands on a switch, then takes it", () => {
    let doc = drop(job(), "block-c");
    const cam = doc.devices[0]!;
    doc = act(doc, { type: "setDeviceCable", deviceIds: [cam.id], value: a1(doc) });
    doc = act(doc, { type: "addEquipment", equipment: { id: "sw", kind: "switch", name: "SW-2", closetId: null, portCount: 48 } });
    const run = runsOfDevice(doc, cam.id)[0]!;
    doc = act(doc, { type: "landRun", runId: run.id, on: { equipmentId: "sw" } });
    expect(texts(doc)).toContain("Not landed: C-1-01's cable C-1-01 (A1) reaches SW-2, but no port is chosen.");
    doc = act(doc, { type: "landRun", runId: run.id, on: { equipmentId: "sw" }, port: " 17 " });
    expect(doc.devices[0]!.patch).toMatchObject({ switch: "SW-2", switchPort: "17", patchPanelPort: "" });
    expect(texts(doc).filter((text) => text.startsWith("Not landed"))).toEqual([]);
  });

  it("refuses to delete a Device's own cable and to land on equipment that is not there", () => {
    let doc = drop(job(), "block-c");
    doc = act(doc, { type: "setDeviceCable", deviceIds: [doc.devices[0]!.id], value: a1(doc) });
    const run = runsOfDevice(doc, doc.devices[0]!.id)[0]!;
    expect(() => act(doc, { type: "deleteRun", runId: run.id })).toThrow(/change the list instead/);
    expect(() => act(doc, { type: "landRun", runId: run.id, on: { equipmentId: "nope" } })).toThrow(/not in this job/);
    expect(() => act(doc, { type: "addCloset", closet: { name: "  ", buildingFloor: 1, room: "" } })).toThrow(/Type a closet name/);
  });
});

describe("ports and tags", () => {
  it("lets a patch panel port hold a cable and a cord, but not a switch port", () => {
    let doc = drop(drop(job(), "block-c"), "block-c", 6);
    const [a, b] = doc.devices;
    for (const [device, sw, pp] of [[a!, "1", "PP-1"], [b!, "", ""]] as const) {
      doc = act(doc, { type: "editPatchingField", deviceId: device.id, field: "switch", value: "SW1" });
      if (sw) doc = act(doc, { type: "editPatchingField", deviceId: device.id, field: "switchPort", value: sw });
      if (pp) doc = act(doc, { type: "editPatchingField", deviceId: device.id, field: "patchPanelPort", value: pp });
    }
    expect(texts(doc).filter((text) => text.startsWith("Port taken"))).toEqual([]);
    // A tech punches C-1-02 straight into switch port 1, where PP-1's cord already plugs in.
    doc = act(doc, { type: "editPatchingField", deviceId: b!.id, field: "switchPort", value: "1" });
    expect(texts(doc).filter((text) => text.startsWith("Port taken"))).toEqual(["Port taken: C-1-02 and C-1-01's patch cord both land on SW1 port 1."]);
  });

  it("keeps one tag for a Device's two cables of one code, with no -2", () => {
    let doc = drop(job(), "block-c");
    doc = act(doc, { type: "setDeviceCable", deviceIds: [doc.devices[0]!.id], value: a1(doc, 2) });
    expect(texts(doc).some((text) => /cables share tag/.test(text))).toBe(false);
    const runs = runsOfDevice(doc, doc.devices[0]!.id);
    expect(runs).toHaveLength(2);
    expect(runs.map((run) => cableTag(doc, run))).toEqual([doc.devices[0]!.name, doc.devices[0]!.name]);
  });

  it("moves the run when an Excel import changes a camera's switch port", () => {
    let doc = drop(job(), "block-c");
    const cam = doc.devices[0]!;
    doc = act(doc, { type: "editPatchingField", deviceId: cam.id, field: "switch", value: "SW1" });
    doc = act(doc, { type: "editPatchingField", deviceId: cam.id, field: "switchPort", value: "3" });
    const row = { tag: "C-1-01", description: "", location: "", switch: "SW1", switchPort: "9", patchPanelPort: "", vlan: "", ip: "", subnetMask: "", gateway: "", mac: "" };
    doc = act(doc, { type: "exportSchedule", kind: "patching" });
    doc = act(doc, { type: "applyPatchingExcel", rows: [row] });
    expect(runsOfDevice(doc, cam.id)[0]!.b).toMatchObject({ kind: "port", port: "9" });
  });
});
