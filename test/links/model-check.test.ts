import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../../src/document/model.ts";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../../src/document/typicals-builtin.ts";
import { equipmentOf, runsOfDevice } from "../../src/document/links/index.ts";
import { modelFindings } from "../../src/document/links/document.ts";

const NOW = new Date("2026-10-02T12:00:00Z");

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action, now: NOW });
}

function job(): PlotDocument {
  let doc = act(createProject({ name: "Rock Center", now: NOW }), { type: "createSheet", section: "B" });
  const lib = builtinTypicalsLibrary();
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: lib.cableTypes, id: "t-a1" });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_N1, cableTypes: lib.cableTypes, id: "t-n1" });
  doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "t-a1" });
  doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-c", typicalId: "t-n1" });
  return doc;
}

function drop(document: PlotDocument, blockId: string, xIn = 4): PlotDocument {
  return act(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 4 });
}

function land(document: PlotDocument, deviceId: string, sw: string, port: string): PlotDocument {
  const one = act(document, { type: "editPatchingField", deviceId, field: "switch", value: sw });
  return act(one, { type: "editPatchingField", deviceId, field: "switchPort", value: port });
}

const texts = (doc: PlotDocument) => modelFindings(doc).map((item) => item.text);

describe("the model checker", () => {
  it("says a camera's cable is not landed until it reaches a switch port", () => {
    let doc = drop(job(), "block-c");
    const cam = doc.devices[0]!;
    expect(texts(doc)).toContain("Not landed: C-1-01's cable C-01-01 (A1) has no far end. Land it on a port or a panel.");
    doc = land(doc, cam.id, "SW1", "4");
    expect(texts(doc).filter((text) => text.startsWith("Not landed"))).toEqual([]);
  });

  it("catches two cameras punched down on one switch port", () => {
    // A tech copies the row above and forgets to change the port.
    let doc = drop(drop(job(), "block-c"), "block-c", 6);
    const [a, b] = doc.devices;
    doc = land(doc, a!.id, "SW1", "4");
    doc = land(doc, b!.id, "SW1", "4");
    expect(texts(doc)).toContain("Port taken: C-1-01 and C-1-02 both land on SW1 port 4.");
  });

  it("catches a port number past the end of a 24-port switch", () => {
    let doc = drop(job(), "block-c");
    doc = land(doc, doc.devices[0]!.id, "SW1", "30");
    const sw = equipmentOf(doc)[0]!;
    doc = act(doc, { type: "editEquipment", equipmentId: sw.id, patch: { portCount: 24 } });
    expect(texts(doc)).toContain("No such port: SW1 has 24 ports, but cable C-01-01 (A1) lands on port 30.");
  });

  it("says a door Typical on a camera is the wrong kind", () => {
    let doc = drop(job(), "block-c");
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "t-a1" } });
    expect(texts(doc)).toContain("Wrong Typical: C-1-01 is a camera, but Typical A1 is a door detail.");
  });

  it("notes a cable set by hand that differs from the Typical, and says when the wiring does not carry it", () => {
    let doc = drop(job(), "block-d");
    const door = doc.devices[0]!;
    const e2 = doc.cableTypes.find((type) => type.code === "E2")!.id;
    const l = doc.cableTypes.find((type) => type.code === "L")!.id;
    doc = act(doc, { type: "setDeviceCable", deviceIds: [door.id], value: { kind: "list", items: [{ cableTypeId: l, count: 1 }, { cableTypeId: e2, count: 1 }] } });
    const found = modelFindings(doc);
    expect(found.find((item) => item.label === "Cable differs")?.text).toBe("Cable differs: D-1-01 is set to L,E2 by hand; Typical A1 calls for L.");
    expect(found.find((item) => item.label === "Cable differs")?.level).toBe("note");
    expect(found.map((item) => item.text)).toContain("No terminal: D-1-01's E2 cable is not in Typical A1's wiring, so nothing says where it lands.");
  });

  it("says a camera homed to one closet but punched down in another is in the wrong closet", () => {
    let doc = drop(job(), "block-c");
    doc = act(doc, { type: "addCloset", closet: { id: "mdf", name: "MDF", buildingFloor: 1, room: "101" } });
    doc = act(doc, { type: "addCloset", closet: { id: "idf2", name: "IDF-2", buildingFloor: 2, room: "201" } });
    doc = land(doc, doc.devices[0]!.id, "SW1", "4");
    const sw = equipmentOf(doc)[0]!;
    doc = act(doc, { type: "editEquipment", equipmentId: sw.id, patch: { closetId: "idf2" } });
    expect(texts(doc)).toContain("Wrong closet: C-1-01 belongs to MDF, but its cable lands on SW1 in IDF-2.");
    // Send the camera to IDF-2 by hand, as riser decision 4 allows: it is right again.
    doc = act(doc, { type: "setHomeCloset", deviceIds: [doc.devices[0]!.id], closetId: "idf2" });
    expect(texts(doc).filter((text) => text.startsWith("Wrong closet"))).toEqual([]);
  });

  it("reports every id that points at nothing in a hand-edited PLT", () => {
    let doc = drop(job(), "block-c");
    const raw = JSON.parse(serializePlot(doc)) as Record<string, any>;
    raw.devices[0].typical = { kind: "ref", typicalId: "gone", override: true };
    // His A1 stays set by hand, so the cable run stays too.
    raw.devices[0].cable = { kind: "list", items: [{ cableTypeId: "cable-a1", count: 1 }], override: true };
    raw.devices[0].homeClosetId = "no-closet";
    raw.cableRuns[0].b = { kind: "port", equipmentId: "no-switch", port: "1" };
    raw.cableRuns[0].pathway = { legs: [{ sheetId: "B99", points: [] }] };
    doc = parsePlot(JSON.stringify(raw));
    const words = texts(doc);
    expect(words).toContain("Missing: C-1-01 points at a Typical that is not in this job.");
    expect(words).toContain("Missing: C-1-01 is sent to a closet that is gone.");
    expect(words.some((text) => /^Missing: cable .* lands on something that is gone\.$/.test(text))).toBe(true);
    expect(words.some((text) => /^Missing: cable .*'s pathway is drawn on a Sheet that is gone\.$/.test(text))).toBe(true);
  });

  it("deleting a closet opens nothing and leaves no id behind", () => {
    let doc = drop(job(), "block-c");
    doc = act(doc, { type: "addCloset", closet: { id: "mdf", name: "MDF", buildingFloor: 1, room: "" } });
    doc = act(doc, { type: "setHomeCloset", deviceIds: [doc.devices[0]!.id], closetId: "mdf" });
    doc = act(doc, { type: "setFloorRule", buildingFloor: 1, closetId: "mdf" });
    doc = act(doc, { type: "deleteCloset", closetId: "mdf" });
    expect(doc.devices[0]!.homeClosetId).toBeUndefined();
    expect(texts(doc).filter((text) => text.startsWith("Missing"))).toEqual([]);
    expect(runsOfDevice(doc, doc.devices[0]!.id)).toHaveLength(1);
  });

  it("catches two Devices with one tag", () => {
    let doc = drop(drop(job(), "block-c"), "block-c", 6);
    const raw = JSON.parse(serializePlot(doc)) as Record<string, any>;
    raw.devices[1].name = "C-1-01";
    doc = parsePlot(JSON.stringify(raw));
    expect(texts(doc)).toContain("Tag: 2 Devices are tagged C-1-01.");
    expect(texts(doc)).toContain("Tag: C-1-01 is typed by hand; its Series and floor would give C-1-02.");
  });
});
