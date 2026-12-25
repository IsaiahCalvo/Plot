import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { missingFacts } from "../src/document/spec-facts.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";

// Hazlet 7 and Saddle River S19-4: Bogen's 2x2 drop-in (CSD2X2VRU) and angled metal box wall speaker (MB8TSLVR).
const library = builtinTypicalsLibrary();
const byId = (id: string) => library.typicals.find((t) => t.id === id)!;

function jobWith(id: string) {
  let doc = applyAction({ document: createProject({ name: "Hazlet" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: byId(id), cableTypes: library.cableTypes, id: "v" } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-spk", xIn: 3, yIn: 3 } });
  doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "v" } } });
  return doc;
}

describe("Bogen drop-in and metal box speaker Typicals", () => {
  it("are in the library with Bogen's part numbers", () => {
    const v20d = byId("lib-av-v20");
    const v22 = byId("lib-av-v22");
    expect(v20d.parts.map((p) => p.partNumber)).toContain("CSD2X2VRU");
    expect(v22.parts.map((p) => p.partNumber)).toContain("MB8TSLVR");
  });

  it("draw clean wiring", () => {
    for (const id of ["lib-av-v20", "lib-av-v22"]) {
      const check = checkTypicalSpec(byId(id).wiring!);
      expect(check.pass).toBe(true);
      expect(check.drawing.overlaps).toEqual([]);
    }
  });

  it("a drop-in's own back can counts as its box, so no No back box warning", () => {
    const doc = jobWith("lib-av-v20");
    expect(missingFacts(doc, doc.devices[0]!)).not.toContain("backBox");
  });

  it("the wall speaker sits on a box", () => {
    const doc = jobWith("lib-av-v22");
    expect(missingFacts(doc, doc.devices[0]!)).not.toContain("backBox");
  });
});

describe("a cellular dome antenna (Mantua, hub job 117)", () => {
  it("asks for no back box and no voltage: it mounts on its own nut and takes only its coax", () => {
    const m7 = library.typicals.find((t) => t.family === "M" && t.number === 7)!;
    const dome = m7.wiring!.parts.find((part) => part.kind === "serverAntenna")!;
    const typical = { ...m7, id: "ant", wiring: { ...m7.wiring!, parts: [{ ...dome, role: undefined }], cables: [{ id: "IN", code: "J2", home: "From the 2-Way Splitter at the Amplifier", conductors: [] }] } };
    let doc = applyAction({ document: createProject({ name: "Mantua" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: typical as never, cableTypes: library.cableTypes, id: "ant" } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 3, yIn: 3 } });
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "ant" } } });
    const missing = missingFacts(doc, doc.devices[0]!);
    expect(missing).not.toContain("backBox");
    expect(missing).not.toContain("voltage");
  });
});
