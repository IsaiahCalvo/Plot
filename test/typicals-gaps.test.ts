import { describe, expect, it } from "vitest";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { missingFacts, specGaps } from "../src/document/spec-facts.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { DOOR_WIRELESS_C1 } from "../src/document/typical-gen/presets/door-wireless-c1.ts";
import { GATEWAY_M4 } from "../src/document/typical-gen/presets/gateway-pim.ts";
import { RADIO_M8, RADIO_M9 } from "../src/document/typical-gen/presets/radio-ptp.ts";
import { V18 as NQ_AMP_V18 } from "../src/document/typical-gen/presets/av-index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { deviceTypical } from "../src/document/view-cone-resolve.ts";
import { allSheets } from "../src/document/sheet.ts";

/** The Typicals that had no drawing (C1, M4, M8, M9) and the amplifier (V18): docs/ui/build-v4/TYPICALS-GAPS.md. */

const ALL = [DOOR_WIRELESS_C1, GATEWAY_M4, RADIO_M8, RADIO_M9, NQ_AMP_V18];

describe("typicals that had no drawing", () => {
  it.each(ALL.map((s) => [s.code, s] as const))("%s passes the circuit checker with no exceptions", (_, spec) => {
    expect(spec.circuitExceptions).toBeUndefined();
    expect(checkCircuit(spec).problems).toEqual([]);
  });

  it.each(ALL.map((s) => [s.code, s] as const))("%s gives every terminal a role and draws clean", (_, spec) => {
    for (const p of spec.parts) for (const t of p.terminals) expect(t.role, `${p.id} ${t.name}`).toBeTruthy();
    const { report } = generateTypical(spec);
    expect(report.conflicts).toEqual([]);
    expect(report.crossings).toBe(0);
    expect(report.undrawn).toEqual([]);
  });

  it("every library Typical has a drawing now", () => {
    const none = builtinTypicalsLibrary().typicals.filter((t) => t.drawing.kind === "none").map(typicalCode);
    expect(none).toEqual([]);
  });

  it("C1 pulls no cable; M4 takes the L6 to the panel; the radios take A7", () => {
    const lib = builtinTypicalsLibrary().typicals;
    const code = (c: string) => lib.find((t) => typicalCode(t) === c)!;
    expect(code("C1").defaultCable).toEqual({ kind: "none" });
    expect(code("C1").wiring?.cables).toEqual([]);
    expect(code("M4").cableLabelRule).toBe("PIM-xx-yy");
    expect(code("M4").parts[0]).toMatchObject({ maker: "Schlage", partNumber: "PIM400-485" });
    expect(code("M9").parts[0]).toMatchObject({ maker: "Ubiquiti", partNumber: "AF60-LR" });
    expect(code("M8").parts[0]).toMatchObject({ maker: "", partNumber: "" });
    expect(code("M8").parts.find((p) => p.description.startsWith("Pipe Mast"))).toMatchObject({ maker: "", byOthers: true });
    for (const c of ["M8", "M9"]) expect(code(c).cableLabelRule).toBe("PTP-yy-zz");
    expect(code("V18").cableLabelRule).toBe("AMP-yy-zz");
  });
});

/** A new job with each Device on its Typical, the AMP by its Block's default. */
function job(): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = newProjectDocument({ name: "Gaps" });
  const sheet = allSheets(doc).find((s) => s.id.startsWith("B"))!.id;
  const place = (blockId: string, x: number, typical?: string) => {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId, xIn: x, yIn: 4 } });
    if (!typical) return;
    const source = lib.typicals.find((t) => typicalCode(t) === typical)!;
    const id = `job-${typical}`;
    if (!doc.typicals.some((t) => t.id === id)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: source, cableTypes: lib.cableTypes, id } });
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: id } } });
  };
  place("block-cr", 2, "C1");
  place("block-pa", 4, "M4");
  place("block-pa", 6, "M8");
  place("block-pa", 8, "M9");
  place("block-amp", 10);
  return doc;
}

describe("an issued job with these Devices", () => {
  const doc = job();

  it("puts a new AMP on V18 by its Block's default", () => {
    const amp = doc.devices.at(-1)!;
    expect(typicalCode(deviceTypical(doc, amp)!)).toBe("V18");
  });

  it("has no spec-fact warning for any of them", () => {
    for (const device of doc.devices) expect(missingFacts(doc, device), device.name).toEqual([]);
    expect(specGaps(doc)).toEqual([]);
    expect(setWarnings(doc).filter((w) => w.kind === "specFact")).toEqual([]);
  });
});
