import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { missingFacts, specGaps } from "../src/document/spec-facts.ts";
import { BUILTIN_A9 } from "../src/document/typicals-builtin-verkada.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

type Doc = ReturnType<typeof createProject>;

function job(): Doc {
  let doc = applyAction({ document: createProject({ name: "Spec" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: BUILTIN_A9, cableTypes: builtinTypicalsLibrary().cableTypes, id: "a9" } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-ic", xIn: 3, yIn: 3 } });
  doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices[0]!.id], value: { kind: "ref", typicalId: "a9" } } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 3 } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-chair", xIn: 9, yIn: 3 } });
  return doc;
}

describe("the spec's shop drawing facts", () => {
  const doc = job();
  const [intercom, camera] = doc.devices;

  it("finds every fact for a Device on a full Typical", () => {
    expect(missingFacts(doc, intercom!)).toEqual([]);
  });

  it("lists what a Device with no Typical lacks, and skips furniture", () => {
    expect(missingFacts(doc, camera!)).toEqual(["mountHeight", "backBox", "partNumber", "voltage", "cable", "label", "termination"]);
    const gaps = specGaps(doc);
    expect(gaps.map((gap) => gap.tags)).toEqual(gaps.map(() => [camera!.name]));
  });

  it("asks nothing of an intercom desk station: an iPad on a stand, on Wi-Fi and its own charger (Hillsdale scope)", () => {
    const withDesk = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-ds", xIn: 12, yIn: 3 } });
    const desk = withDesk.devices.at(-1)!;
    expect(desk.name).toMatch(/^DS/);
    expect(specGaps(withDesk).flatMap((gap) => gap.tags)).not.toContain(desk.name);
  });

  it("fills a fact from the Device's own field", () => {
    const typed = { ...camera!, fields: { mountHeight: "10 ft", model: "Verkada CD43" } };
    expect(missingFacts(doc, typed)).not.toContain("mountHeight");
    expect(missingFacts(doc, typed)).not.toContain("partNumber");
  });

  it("warns at Issue in plain words", () => {
    const lines = setWarnings(doc).filter((w) => w.kind === "specFact").map(setWarningText);
    expect(lines[0]).toBe(`No mounting height: ${camera!.name}.`);
    expect(lines).toHaveLength(7);
  });
});
