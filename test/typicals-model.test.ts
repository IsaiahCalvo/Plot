import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { createHistory, applyWithHistory } from "../src/document/history.ts";
import { cableSpecText, parseCableText, typicalSlotText } from "../src/document/device-links.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { defaultCableTypes } from "../src/document/cable-types.ts";
import { TEST_PICTURE } from "./test-picture.ts";

const NOW = new Date("2026-09-30T12:00:00Z");

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action, now: NOW });
}

function planJob(): PlotDocument {
  return act(createProject({ name: "Rock Center", now: NOW }), { type: "createSheet", section: "B" });
}

function withA1(document: PlotDocument, typical = BUILTIN_A1): PlotDocument {
  const lib = builtinTypicalsLibrary();
  return act(document, { type: "copyLibraryTypical", typical, cableTypes: lib.cableTypes, id: "t-a1" });
}

function drop(document: PlotDocument, blockId: string, xIn = 4): PlotDocument {
  return act(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 4 });
}

const bubble = (document: PlotDocument, index = -1) => {
  const device = document.devices.at(index)!;
  return { cable: cableSpecText(device.cable, document.cableTypes), typical: typicalSlotText(device.typical, document.typicals) };
};

describe("Cable Types and Typicals on the Project", () => {
  it("seeds a new Project with the EDC cable list and no Typicals", () => {
    const doc = createProject({ name: "Job", now: NOW });
    expect(doc.cableTypes.map((type) => type.code)).toEqual(["A1", "A4", "A7", "C1", "D1", "D2", "D3", "D4", "E1", "E2", "F1", "G1", "G4", "J1", "J2", "J3", "K2", "K3", "L", "LW", "L1", "L2", "L3", "L4", "L5", "L6", "N1", "N2", "N3", "S1", "S2", "S3", "S4", "SL", "U1", "U1H", "U2", "U3", "U4", "U5", "U6", "U7", "Y1", "Y2"]);
    expect(doc.typicals).toEqual([]);
    expect(doc.tagStyle).toBe("auto");
  });

  it("numbers each family on its own: A1, A2, then N1", () => {
    let doc = planJob();
    doc = act(doc, { type: "addTypical", kind: "door", family: "A" });
    doc = act(doc, { type: "addTypical", kind: "door", family: "A" });
    doc = act(doc, { type: "addTypical", kind: "camera" });
    expect(doc.typicals.map(typicalCode)).toEqual(["A1", "A2", "N1"]);
  });

  it("refuses a code already taken and names the next free one", () => {
    let doc = planJob();
    doc = act(doc, { type: "addTypical", kind: "door", family: "A", id: "one" });
    doc = act(doc, { type: "addTypical", kind: "door", family: "A", id: "two" });
    expect(() => act(doc, { type: "setTypicalCode", typicalId: "two", family: "A", number: 1 })).toThrow(/A1 is already a Typical; the next free A is A2/);
    expect(() => act(doc, { type: "setTypicalCode", typicalId: "two", family: "AB", number: 3 })).toThrow(/one letter/);
    expect(() => act(doc, { type: "setTypicalCode", typicalId: "two", family: "A", number: 0 })).toThrow(/whole number/);
  });

  it("renumbers a family without losing a Device: Devices point at the Typical, not its code", () => {
    let doc = planJob();
    doc = act(doc, { type: "addTypical", kind: "door", family: "A", id: "one" });
    doc = act(doc, { type: "addTypical", kind: "door", family: "A", id: "two" });
    doc = act(doc, { type: "setTypicalCode", typicalId: "two", family: "A", number: 7 });
    doc = drop(doc, "block-d");
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "two" } });
    expect(bubble(doc).typical).toBe("A7");
    doc = act(doc, { type: "deleteTypical", typicalId: "one" });
    doc = act(doc, { type: "renumberTypicals", family: "A" });
    expect(bubble(doc).typical).toBe("A1");
  });
});

describe("a Device's Typical and Cable follow the Block, then the Typical", () => {
  it("a new Device takes its Block's default Typical, and the cable from that Typical", () => {
    let doc = withA1(planJob());
    doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "t-a1" });
    doc = drop(doc, "block-d");
    expect(bubble(doc)).toEqual({ cable: "L", typical: "A1" });
    expect(doc.devices[0]!.typical?.override).toBeUndefined();
    // A Block with no default gives a blank bubble half.
    doc = drop(doc, "block-c", 6);
    expect(bubble(doc)).toEqual({ cable: "", typical: "" });
  });

  it("keeps a cable he set by hand when the Typical's cable changes, and hands it back on default", () => {
    let doc = withA1(planJob());
    doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "t-a1" });
    doc = drop(doc, "block-d");
    doc = drop(doc, "block-d", 6);
    const [first, second] = doc.devices.map((device) => device.id);
    doc = act(doc, { type: "setDeviceLinkText", deviceId: first!, field: "cable", text: "L, D1" });
    expect(bubble(doc, 0).cable).toBe("L,D1");
    expect(doc.devices[0]!.cable?.override).toBe(true);
    const d1 = doc.cableTypes.find((type) => type.code === "E2")!;
    doc = act(doc, { type: "editTypical", typicalId: "t-a1", patch: { defaultCable: { kind: "list", items: [{ cableTypeId: d1.id, count: 2 }] } } });
    expect(bubble(doc, 0).cable).toBe("L,D1");
    expect(bubble(doc, 1).cable).toBe("(2)E2");
    doc = act(doc, { type: "setDeviceCable", deviceIds: [first!], value: "default" });
    expect(bubble(doc, 0).cable).toBe("(2)E2");
    expect(second).toBeTruthy();
  });

  it("writes TBD, none and blank the way the legend spells them", () => {
    let doc = withA1(planJob());
    doc = drop(doc, "block-d");
    const id = doc.devices[0]!.id;
    doc = act(doc, { type: "setDeviceLinkText", deviceId: id, field: "typical", text: "tbd" });
    expect(bubble(doc)).toEqual({ cable: "TBD", typical: "TBD" });
    doc = act(doc, { type: "setDeviceLinkText", deviceId: id, field: "cable", text: "--" });
    expect(bubble(doc).cable).toBe("--");
    doc = act(doc, { type: "setDeviceLinkText", deviceId: id, field: "cable", text: "" });
    expect(bubble(doc).cable).toBe("");
    expect(doc.devices[0]!.cable).toEqual({ kind: "blank", override: true });
    expect(() => act(doc, { type: "setDeviceLinkText", deviceId: id, field: "typical", text: "Z9" })).toThrow(/Typical Z9 is not in this Project/);
  });

  it("will not delete a Typical a Device was set to by hand, nor a cable still in use", () => {
    let doc = withA1(planJob());
    doc = drop(doc, "block-d");
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "t-a1" } });
    expect(() => act(doc, { type: "deleteTypical", typicalId: "t-a1" })).toThrow(/A1 is set on D-1-01/);
    const l = doc.cableTypes.find((type) => type.code === "L")!;
    expect(() => act(doc, { type: "deleteCableType", cableTypeId: l.id })).toThrow(/use[s]? cable L\. Give (it|them) another cable first/);
  });
});

describe("cable text", () => {
  const types = createProject({ name: "Job" }).cableTypes;
  it("reads counts and lists, and refuses codes the Project lacks", () => {
    expect(cableSpecText(parseCableText("(2)E1", types), types)).toBe("(2)E1");
    expect(cableSpecText(parseCableText("2xE1, L", types), types)).toBe("(2)E1,L");
    expect(cableSpecText(parseCableText("E1,E1", types), types)).toBe("(2)E1");
    expect(cableSpecText(parseCableText("none", types), types)).toBe("--");
    expect(cableSpecText(parseCableText("  ", types), types)).toBe("");
    expect(() => parseCableText("Q7", types)).toThrow(/Cable Q7 is not/);
    expect(() => parseCableText("(0)E1", types)).toThrow(/count/);
  });
});

describe("undo and the file", () => {
  it("makes each Typical edit one undo step", () => {
    const history = createHistory();
    let doc = planJob();
    history.checkpoint({ document: doc, label: "start" });
    doc = applyWithHistory({ history, document: doc, action: { type: "addTypical", kind: "door", id: "one" }, label: "Add Typical" });
    doc = applyWithHistory({ history, document: doc, action: { type: "editTypical", typicalId: "one", patch: { subtitle: "Pair of doors" } }, label: "Edit Typical" });
    expect(history.undo()?.document.typicals[0]?.subtitle).toBe("");
    expect(history.undo()?.document.typicals).toEqual([]);
    expect(history.redo()?.document.typicals).toHaveLength(1);
  });

  it("round-trips Typicals, overrides and the picture through the PLT", () => {
    let doc = withA1(planJob(), { ...BUILTIN_A1, drawing: TEST_PICTURE });
    doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "t-a1" });
    doc = drop(doc, "block-d");
    doc = act(doc, { type: "setDeviceLinkText", deviceId: doc.devices[0]!.id, field: "cable", text: "(2)E1" });
    const again = parsePlot(serializePlot(doc));
    expect(again.typicals).toEqual(doc.typicals);
    expect(again.devices[0]!.cable).toEqual(doc.devices[0]!.cable);
    expect(again.stencil.blocks.find((block) => block.id === "block-d")?.defaultTypicalId).toBe("t-a1");
    expect(again.typicals[0]!.drawing.kind).toBe("image");
  });

  it("opens a PLT from before Typicals: EDC cables, no Typicals, every bubble half blank", () => {
    let doc = drop(planJob(), "block-c");
    const raw = JSON.parse(serializePlot(doc)) as Record<string, unknown>;
    delete raw.cableTypes;
    delete raw.typicals;
    delete raw.tagStyle;
    (raw.devices as Record<string, unknown>[])[0]!.cable = null;
    (raw.devices as Record<string, unknown>[])[0]!.typical = null;
    doc = parsePlot(JSON.stringify(raw));
    expect(doc.cableTypes).toHaveLength(defaultCableTypes().length);
    expect(doc.typicals).toEqual([]);
    expect(doc.tagStyle).toBe("auto");
    expect(bubble(doc)).toEqual({ cable: "", typical: "" });
  });
});
