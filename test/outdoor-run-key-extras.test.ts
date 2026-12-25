import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { cableTypeIdFor } from "../src/document/cable-types.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { runsOfDevice, wiringCablesOf } from "../src/document/links/resolve.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Typical } from "../src/document/typicals.ts";

const library = builtinTypicalsLibrary();
const N1 = library.typicals.find((t) => t.id === "lib-camera-n1")!;

function cameraJob() {
  let doc = applyAction({ document: createProject({ name: "Camp" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: N1, cableTypes: library.cableTypes, id: "n1" } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 } });
  const id = doc.devices[0]!.id;
  doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [id], value: { kind: "ref", typicalId: "n1" } } });
  return { doc, id };
}

describe("an outdoor run in place of the Typical's cable (YMCA Camp Mason 3)", () => {
  it("lands an A7 run where the Typical's A1 lands, so no No terminal finding and no new Typical", () => {
    let { doc, id } = cameraJob();
    doc = applyAction({ document: doc, action: { type: "setDeviceCable", deviceIds: [id], value: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("A7"), count: 1 }] } } });
    const run = runsOfDevice(doc, id).find((r) => r.cableTypeId === cableTypeIdFor("A7"))!;
    expect(run).toBeDefined();
    expect(wiringCablesOf(doc, run, doc.typicals.find((t) => t.id === "n1")!)?.map((c) => c.code)).toEqual(["A1"]);
    expect(modelFindings(doc).filter((f) => f.text.includes("not in Typical"))).toEqual([]);
  });

  it("still flags a cable with other conductors", () => {
    let { doc, id } = cameraJob();
    doc = applyAction({ document: doc, action: { type: "setDeviceCable", deviceIds: [id], value: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("E1"), count: 1 }] } } });
    expect(modelFindings(doc).some((f) => f.text.includes("E1 cable is not in Typical"))).toBe(true);
  });
});

describe("a zone moved to 16/2 because 18/2 is too long (Saddle River, Kent Place, Nov 9 audit)", () => {
  it("lands a U1H run where the speaker Typical's U1 lands, so no No terminal finding", () => {
    const speaker = library.typicals.find((t) => t.wiring?.cables.some((c) => c.code === "U1") && !t.wiring.cables.some((c) => c.code === "U1H"))!;
    expect(speaker).toBeDefined();
    let doc = applyAction({ document: createProject({ name: "Paging" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: speaker, cableTypes: library.cableTypes, id: "spk" } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-spk", xIn: 3, yIn: 3 } });
    const id = doc.devices[0]!.id;
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [id], value: { kind: "ref", typicalId: "spk" } } });
    doc = applyAction({ document: doc, action: { type: "setDeviceCable", deviceIds: [id], value: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("U1H"), count: 1 }] } } });
    const run = runsOfDevice(doc, id).find((r) => r.cableTypeId === cableTypeIdFor("U1H"))!;
    expect(run).toBeDefined();
    expect(wiringCablesOf(doc, run, doc.typicals.find((t) => t.id === "spk")!)?.map((c) => c.code)).toEqual(["U1"]);
    expect(modelFindings(doc).filter((f) => f.text.includes("not in Typical"))).toEqual([]);
  });
});

describe("parts rows past the drawing's own keys print in its key (YMCA Camp Mason 5, Camden 4)", () => {
  const withRows = (typical: Typical): Typical => ({
    ...typical,
    parts: [...typical.parts, { key: typical.parts.length + 1, description: "Corner Mount", maker: "Verkada", partNumber: "ACC-MNT-CORNER-1", byOthers: false }],
  });
  const words = (typical: Typical) =>
    generateTypical(typicalGenInput(typical)!).drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])).join(" | ");

  it("adds the row to the generator input with its own key number", () => {
    const spec = typicalGenInput(withRows(N1))!;
    expect(spec.keyExtras).toEqual([{ key: N1.parts.length + 1, text: "Verkada, Corner Mount, ACC-MNT-CORNER-1" }]);
    expect(typicalGenInput(N1)!.keyExtras).toBeUndefined();
  });

  it("prints it on a lifted Schneider camera detail and on a drawn one", () => {
    expect(words(N1)).not.toContain("ACC-MNT-CORNER-1");
    expect(words(withRows(N1))).toContain("ACC-MNT-CORNER-1");
    const door = library.typicals.find((t) => t.id === "lib-door-a6")!;
    expect(words(withRows(door))).toContain("ACC-MNT-CORNER-1");
  });

  it("leaves every library Typical's key as it is but A12's bought wall mount and the cameras' EDC junction boxes", () => {
    // Hub jobs 119 to 121: the Verkada camera Typicals key the junction box EDC buys (SJBOX, MJBOX) past the drawing.
    // R1 and R5, the pendant multisensors, key the HPEND-1 cap they buy (KAL-622).
    // P8 keys its angle mount and R26 its cap and I-beam adapter (KAL-606).
    expect(library.typicals.filter((t) => typicalGenInput(t)?.keyExtras).map((t) => t.id).sort()).toEqual(
      // Q18 keys its SJBOX as Q7 does (Verkada mount matrix, help.verkada.com 10706965), and the Avigilon H5A multisensors key
      // their dome cover and surface adapter (H5A multisensor datasheet: camera only) (owner OK 2026-12-02).
      ["lib-door-a12", "lib-camera-vk-n16", "lib-camera-vk-n18", "lib-camera-vk-n25", "lib-camera-vk-n7", "lib-camera-vk-q1", "lib-camera-vk-q4", "lib-camera-vk-q5", "lib-camera-vk-q6", "lib-camera-vk-q7", "lib-camera-vk-q18", "lib-camera-vk-r1", "lib-camera-vk-r5", "lib-camera-vk-p8", "lib-camera-vk-r26", "lib-camera-av-r42", "lib-camera-av-r43", "lib-camera-av-r44", "lib-camera-av-r45", "lib-camera-avc-r46", "lib-camera-avc-r47"].sort(),
    );
    // The ButterflyMX 45-degree mount is on A12's parts and its BOM, but not drawn, so the key lists it.
    const a12 = library.typicals.find((t) => t.id === "lib-door-a12")!;
    expect(typicalGenInput(a12)?.keyExtras).toEqual([{ key: 3, text: "ButterflyMX, 45-degree Angle Wall Mount, XBUT-HG003S" }]);
  });
});
