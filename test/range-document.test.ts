import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { isLayerHidden, LAYER_COVERAGE } from "../src/document/layers.ts";
import { parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { printedRangeRings } from "../src/document/print-ranges.ts";
import { coverageGapsOn, coverageGapText } from "../src/document/range-checks.ts";
import { deviceCoverage, deviceCoverageShape, paperInPerFt } from "../src/document/range-resolve.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { allSheets } from "../src/document/sheet.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const sheetOf = (document: PlotDocument, id: string) => allSheets(document).find((sheet) => sheet.id === id)!;
const dev = (document: PlotDocument, name: string) => document.devices.find((device) => device.name === name)!;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

/** The demo with library Typicals copied in and set on Devices by name. */
function withTypicals(set: Record<string, string>): PlotDocument {
  let document = demo();
  const library = builtinTypicalsLibrary();
  for (const id of new Set(Object.values(set))) {
    const typical = library.typicals.find((item) => item.id === id)!;
    document = act(document, { type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id: `job-${id}` });
  }
  for (const [name, id] of Object.entries(set)) {
    document = act(document, { type: "setDeviceTypical", deviceIds: [dev(document, name).id], value: { kind: "ref", typicalId: `job-${id}` } });
  }
  return document;
}

describe("coverage in a job", () => {
  it("opens an old job unchanged: the Coverage Layer exists, off on every Sheet, no ranges", () => {
    const document = demo();
    expect(document.layers.some((layer) => layer.id === LAYER_COVERAGE)).toBe(true);
    for (const sheet of allSheets(document)) expect(isLayerHidden(sheet.layerStates, LAYER_COVERAGE)).toBe(true);
    expect(document.devices.every((device) => device.range === undefined && deviceCoverage(document, device) === null)).toBe(true);
  });

  it("draws a gateway circle from its Typical, sized by the plan scale", () => {
    const document = withTypicals({ "WAP-1-01": "lib-misc-m4" });
    const sheet = sheetOf(document, "B1");
    const coverage = deviceCoverage(document, dev(document, "WAP-1-01"))!;
    // M4 is a Schlage PIM400-485 (2026-10-03): 200 ft through normal walls.
    expect(coverage).toMatchObject({ role: "gateway", kind: "circle", reachFt: 200, angleDeg: 360 });
    const shape = deviceCoverageShape(document, sheet, dev(document, "WAP-1-01"))!;
    const r = Math.hypot(shape.polygon[0]!.xIn - shape.apex.xIn, shape.polygon[0]!.yIn - shape.apex.yIn);
    expect(r).toBeCloseTo(200 * paperInPerFt(sheet)!, 6);
  });

  it("takes the typed reach over the Typical's, and 0 draws nothing", () => {
    let document = withTypicals({ "WAP-1-01": "lib-misc-m4" });
    const id = dev(document, "WAP-1-01").id;
    document = act(document, { type: "setDeviceRange", deviceId: id, range: { reachFt: 60 } });
    expect(deviceCoverage(document, dev(document, "WAP-1-01"))!.reachFt).toBe(60);
    expect(parsePlot(JSON.stringify(document)).devices.find((d) => d.id === id)!.range).toEqual({ reachFt: 60 });
    document = act(document, { type: "setDeviceRange", deviceId: id, range: { reachFt: 0 } });
    expect(deviceCoverageShape(document, sheetOf(document, "B1"), dev(document, "WAP-1-01"))).toBeNull();
  });

  it("flags a wireless lock past every gateway's reach, in Isaiah's words", () => {
    let document = withTypicals({ "WAP-1-01": "lib-misc-m4", "CR-1-01": "lib-door-c1", "CR-1-02": "lib-door-c1" });
    // A gateway typed down to 30 ft (a site survey's figure) leaves the locks out.
    document = act(document, { type: "setDeviceRange", deviceId: dev(document, "WAP-1-01").id, range: { reachFt: 30 } });
    const sheet = sheetOf(document, "B1");
    const gaps = coverageGapsOn(document, sheet);
    expect(gaps.length).toBeGreaterThan(0);
    const text = coverageGapText(gaps[0]!);
    expect(text).toMatch(/^Lock CR-1-0\d is [\d,]+ ft from its nearest gateway, WAP-1-01, which reaches only 30 ft\.$/);
    // A long enough reach covers them all.
    document = act(document, { type: "setDeviceRange", deviceId: dev(document, "WAP-1-01").id, range: { reachFt: 500 } });
    expect(coverageGapsOn(document, sheetOf(document, "B1"))).toEqual([]);
    expect(setWarnings(document).some((w) => w.kind === "coverage")).toBe(false);
  });

  it("lists the gap in Issue with its Sheet", () => {
    let document = withTypicals({ "WAP-1-01": "lib-misc-m4", "CR-1-01": "lib-door-c1" });
    document = act(document, { type: "setDeviceRange", deviceId: dev(document, "WAP-1-01").id, range: { reachFt: 30 } });
    const warning = setWarnings(document).find((w) => w.kind === "coverage")!;
    expect(setWarningText(warning)).toMatch(/^On .+: Lock CR-1-01 is/);
  });

  it("aims two radios at each other in one step and warns when they can't see each other", () => {
    let document = withTypicals({ "WAP-1-02": "lib-misc-m8", "WAP-1-03": "lib-misc-m8" });
    const a = dev(document, "WAP-1-02").id;
    const b = dev(document, "WAP-1-03").id;
    expect(() => act(document, { type: "aimRadios", deviceId: a, targetId: a })).toThrow("can't aim at itself");
    expect(coverageGapsOn(document, sheetOf(document, "B1"))).toEqual([]);
    document = act(document, { type: "aimRadios", deviceId: a, targetId: b });
    expect(dev(document, "WAP-1-02").range).toMatchObject({ linkTo: b });
    expect(dev(document, "WAP-1-03").range).toMatchObject({ linkTo: a });
    const ha = dev(document, "WAP-1-02").range!.headingDeg!;
    const hb = dev(document, "WAP-1-03").range!.headingDeg!;
    expect(Math.abs(Math.abs(ha - hb) - 180)).toBeLessThan(0.02);
    expect(coverageGapsOn(document, sheetOf(document, "B1"))).toEqual([]);
    // Turn one away: it no longer sees the other.
    document = act(document, { type: "setDeviceRange", deviceId: a, range: { headingDeg: ha + 90 } });
    expect(coverageGapsOn(document, sheetOf(document, "B1")).map(coverageGapText)).toEqual(["WAP-1-03 is outside WAP-1-02's beam. Use Aim at to point them at each other."]);
    // Too short a reach.
    document = act(document, { type: "aimRadios", deviceId: a, targetId: b });
    document = act(document, { type: "setDeviceRange", deviceId: b, range: { reachFt: 10 } });
    expect(coverageGapsOn(document, sheetOf(document, "B1")).map(coverageGapText)[0]).toMatch(/^Radios WAP-1-03 and WAP-1-02 are [\d,]+ ft apart\. WAP-1-03 reaches 10 ft\.$/);
  });

  it("prints coverage only when the Layer is on for that Sheet", () => {
    let document = withTypicals({ "WAP-1-01": "lib-misc-m4" });
    expect(printedRangeRings(document, sheetOf(document, "B1"))).toEqual([]);
    document = act(document, { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_COVERAGE, hidden: false });
    expect(printedRangeRings(document, sheetOf(document, "B1")).length).toBe(1);
  });
});
