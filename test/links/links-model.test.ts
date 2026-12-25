import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../../src/document/model.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";
import { cableTag, deviceCables, devicePortView, equipmentOf, runsOf, runsOfDevice } from "../../src/document/links/index.ts";

const NOW = new Date("2026-10-02T12:00:00Z");

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action, now: NOW });
}

function planJob(): PlotDocument {
  return act(createProject({ name: "Rock Center", now: NOW }), { type: "createSheet", section: "B" });
}

function drop(document: PlotDocument, blockId: string, xIn = 4): PlotDocument {
  return act(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 4 });
}

function patch(document: PlotDocument, deviceId: string, field: "switch" | "switchPort" | "patchPanelPort", value: string): PlotDocument {
  return act(document, { type: "editPatchingField", deviceId, field, value });
}

const code = (doc: PlotDocument, id: string | null) => doc.cableTypes.find((type) => type.id === id)?.code ?? null;

describe("a Device's cables are runs that follow its cable list", () => {
  it("gives a door with Typical A1 one run per cable in its list, open at the far end", () => {
    let doc = planJob();
    doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: builtinTypicalsLibrary().cableTypes, id: "t-a1" });
    doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "t-a1" });
    doc = drop(doc, "block-d");
    const door = doc.devices[0]!;
    const runs = runsOfDevice(doc, door.id);
    expect(runs.map((run) => code(doc, run.cableTypeId))).toEqual(["L"]);
    expect(runs[0]!.b).toEqual({ kind: "open" });
    // The tag takes the Typical's rule, CR-D-xx-yy, with the floor and the Device number.
    expect(cableTag(doc, runs[0]!)).toBe("CR-D-01-01");
    // The composite L lands on the wiring's L1, L2, L3 and L4.
    const terminals = deviceCables(doc, door.id)[0]!.terminals;
    expect(terminals.some((line) => line.startsWith("L4 Red"))).toBe(true);
    expect(terminals.some((line) => line.startsWith("L1 "))).toBe(true);
  });

  it("keeps a run's id and far end when its code changes, and drops runs when the Device goes", () => {
    let doc = planJob();
    doc = drop(doc, "block-c");
    const cam = doc.devices[0]!;
    doc = act(doc, { type: "setDeviceCable", deviceIds: [cam.id], value: { kind: "list", items: [{ cableTypeId: doc.cableTypes.find((t) => t.code === "A1")!.id, count: 1 }] } });
    doc = patch(doc, cam.id, "switch", "SW1");
    doc = patch(doc, cam.id, "switchPort", "12");
    const before = runsOfDevice(doc, cam.id)[0]!;
    expect(before.b).toMatchObject({ kind: "port", port: "12" });
    doc = act(doc, { type: "setDeviceCable", deviceIds: [cam.id], value: { kind: "list", items: [{ cableTypeId: doc.cableTypes.find((t) => t.code === "A4")!.id, count: 1 }] } });
    const after = runsOfDevice(doc, cam.id);
    expect(after).toHaveLength(1);
    expect(after[0]!.id).toBe(before.id);
    expect(code(doc, after[0]!.cableTypeId)).toBe("A4");
    expect(after[0]!.b).toEqual(before.b);
    doc = act(doc, { type: "deleteDevice", deviceId: cam.id });
    expect(runsOf(doc)).toEqual([]);
    // The switch was made from his typing; with no cable on it, it goes too.
    expect(equipmentOf(doc)).toEqual([]);
  });
});

describe("patch text is a view of the runs", () => {
  it("makes one switch for two cameras that name it, and a cord from the patch panel port", () => {
    let doc = planJob();
    doc = drop(doc, "block-c");
    doc = drop(doc, "block-c", 6);
    const [a, b] = doc.devices;
    doc = patch(doc, a!.id, "switch", "SW1");
    doc = patch(doc, a!.id, "switchPort", "1");
    doc = patch(doc, a!.id, "patchPanelPort", "PP-1");
    doc = patch(doc, b!.id, "switch", "SW1");
    doc = patch(doc, b!.id, "switchPort", "2");
    const switches = equipmentOf(doc).filter((item) => item.kind === "switch");
    expect(switches.map((item) => item.name)).toEqual(["SW1"]);
    expect(devicePortView(doc, a!.id)).toEqual({ switch: "SW1", switchPort: "1", patchPanelPort: "PP-1" });
    expect(runsOf(doc).filter((run) => run.cord)).toHaveLength(1);
    // Renaming the switch once renames it on every row.
    doc = act(doc, { type: "editEquipment", equipmentId: switches[0]!.id, patch: { name: "SW-4A" } });
    expect(doc.devices.map((device) => device.patch.switch)).toEqual(["SW-4A", "SW-4A"]);
  });

  it("deleting a switch opens every cable on it and blanks the rows", () => {
    let doc = planJob();
    doc = drop(doc, "block-c");
    const cam = doc.devices[0]!;
    doc = patch(doc, cam.id, "switch", "SW1");
    doc = patch(doc, cam.id, "switchPort", "7");
    const sw = equipmentOf(doc)[0]!;
    doc = act(doc, { type: "deleteEquipment", equipmentId: sw.id });
    expect(doc.devices[0]!.patch.switch).toBe("");
    expect(doc.devices[0]!.patch.switchPort).toBe("");
    expect(runsOfDevice(doc, cam.id)[0]!.b).toEqual({ kind: "open" });
  });
});

describe("old PLTs open unchanged", () => {
  it("builds runs from patch text on open, reads the same text back, and saves the runs", () => {
    let doc = planJob();
    doc = drop(doc, "block-c");
    doc = patch(doc, doc.devices[0]!.id, "switch", " SW1 ");
    doc = patch(doc, doc.devices[0]!.id, "switchPort", "3");
    // Strip the links, as a PLT from before this change would be.
    const raw = JSON.parse(serializePlot(doc)) as Record<string, unknown>;
    delete raw.cableRuns;
    delete raw.equipment;
    raw.devices = (raw.devices as Record<string, unknown>[]).map((device) => ({ ...device, patch: { ...(device.patch as object), switch: " SW1 " } }));
    const opened = parsePlot(JSON.stringify(raw));
    // His text is kept exactly, spaces and all.
    expect(opened.devices[0]!.patch.switch).toBe(" SW1 ");
    expect(devicePortView(opened, opened.devices[0]!.id)).toEqual({ switch: "SW1", switchPort: "3", patchPanelPort: "" });
    const again = parsePlot(serializePlot(opened));
    expect(runsOf(again)).toEqual(runsOf(opened));
    expect(again.devices).toEqual(opened.devices);
  });

  it("leaves both rows as typed when two cameras claim one patch panel port", () => {
    let doc = planJob();
    doc = drop(doc, "block-c");
    doc = drop(doc, "block-c", 6);
    const raw = JSON.parse(serializePlot(doc)) as { devices: { patch: Record<string, string> }[] };
    raw.devices[0]!.patch = { ...raw.devices[0]!.patch, switch: "SW1", switchPort: "1", patchPanelPort: "PP-1" };
    raw.devices[1]!.patch = { ...raw.devices[1]!.patch, switch: "SW1", switchPort: "2", patchPanelPort: "PP-1" };
    const opened = parsePlot(JSON.stringify(raw));
    expect(opened.devices.map((device) => device.patch.switchPort)).toEqual(["1", "2"]);
    const moved = act(opened, { type: "renameProject", name: "Rock Center 2" });
    expect(moved.devices.map((device) => device.patch.switchPort)).toEqual(["1", "2"]);
  });
});
