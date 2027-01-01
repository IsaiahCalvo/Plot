import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { missingFacts } from "../src/document/spec-facts.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { SPLITTER, TAP_7DB } from "../src/document/typical-gen/presets/cellular-parts.ts";

// Black Horse Pike (job 169 gap 4): Issue and job check said "No voltage" on the 28 dome and panel antennas fed
// through WilsonPro's -7 dB tap 859114. A tap or splitter is passive RF like the antenna (job 117): no power.
const library = builtinTypicalsLibrary();

function antennaOnTap(tapPart: typeof TAP_7DB) {
  const m7 = library.typicals.find((t) => t.family === "M" && t.number === 7)!;
  const dome = m7.wiring!.parts.find((part) => part.kind === "serverAntenna")!;
  const wiring = { ...m7.wiring!, parts: [tapPart, { ...dome, role: undefined }], cables: [{ id: "IN", code: "J2", home: "From the amplifier's inside port", conductors: [] }] };
  const typical = { ...m7, id: "tap", wiring };
  let doc = applyAction({ document: createProject({ name: "Black Horse Pike" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: typical as never, cableTypes: library.cableTypes, id: "tap" } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 3, yIn: 3 } });
  doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "tap" } } });
  return missingFacts(doc, doc.devices[0]!);
}

describe("an antenna fed through a passive tap (Black Horse Pike, job 169 gap 4)", () => {
  it("asks for no voltage: the -7 dB tap is passive RF", () => {
    const tap = { ...TAP_7DB, productId: "WilsonPro 859114" };
    expect(tap.kind).toBe("splitter");
    expect(antennaOnTap(tap)).not.toContain("voltage");
  });

  it("does the same for a 2-way splitter", () => {
    expect(antennaOnTap(SPLITTER)).not.toContain("voltage");
  });

  it("still asks for a voltage when the splitter has a power input", () => {
    const fed = { ...TAP_7DB, terminals: [...TAP_7DB.terminals, { name: "DC", text: "DC IN", role: "power+" as const }] };
    expect(antennaOnTap(fed)).toContain("voltage");
  });
});
