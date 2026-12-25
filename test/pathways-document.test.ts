import { readFileSync } from "node:fs";
import { boldWidthIn } from "../src/document/print-text.ts";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { parseScheduleTsv, scheduleRowsOf, serializeScheduleTsv } from "../src/document/schedule.ts";
import { allSheets } from "../src/document/sheet.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const sheetOf = (document: PlotDocument, id = "B1") => allSheets(document).find((sheet) => sheet.id === id)!;
const idOf = (document: PlotDocument, name: string) => document.devices.find((device) => device.name === name)!.id;
const p = (xIn: number, yIn: number) => ({ xIn, yIn });

/** C-1-03 across to C-1-01, up past C-1-02, and on to the closet by ACP-1-01. */
function withHomeRun(): PlotDocument {
  return applyAction({
    document: demo(),
    action: {
      type: "drawPathway",
      sheetId: "B1",
      id: "hr",
      kind: "homeRun",
      toLabel: "IDF-1",
      points: [p(23.8, 13.97), p(23.8, 15.1), p(15.93, 15.1), p(15.93, 8.72), p(16.3, 8.72), p(16.3, 6.5), p(18.74, 6.5), p(18.74, 4.97)],
    },
  });
}

describe("pathways in a job", () => {
  it("opens an old job unchanged and saves no field for a Sheet with none", () => {
    const document = demo();
    expect(document.layers.some((layer) => layer.id === "layer-pathways")).toBe(true);
    expect(JSON.stringify(sheetOf(document))).not.toContain("pathways");
  });

  it("serves the Devices the route passes, but not the panel at its closet end", () => {
    const document = withHomeRun();
    const served = sheetOf(document).pathways![0]!.deviceIds;
    expect([...served].sort()).toEqual(["C-1-01", "C-1-02", "C-1-03"].map((name) => idOf(document, name)).sort());
    expect(served).not.toContain(idOf(document, "ACP-1-01"));
  });

  it("round-trips through the .plt and drops a bad entry", () => {
    const document = withHomeRun();
    const raw = JSON.parse(JSON.stringify(document));
    raw.sections[1].sheets[0].pathways.push({ id: "bad", kind: "rope", points: [] });
    const again = parsePlot(JSON.stringify(raw));
    expect(sheetOf(again).pathways).toEqual(sheetOf(document).pathways);
  });

  it("puts lengths and the route on the Camera Schedule, and Excel import skips them", () => {
    const document = withHomeRun();
    const rows = scheduleRowsOf(document, "camera");
    const c1 = rows.find((row) => row.tag === "C-1-01")!;
    expect(c1.cableLength).toMatch(/^\d+ ft$/);
    expect(c1.pathway).toBe("Home run to IDF-1");
    expect(rows.find((row) => row.tag === "C-1-04")!.cableLength).toBe("");
    const tsv = serializeScheduleTsv(document, "camera");
    expect(tsv.split("\n")[0]).toContain("Cable length\tPathway");
    const read = parseScheduleTsv(tsv);
    expect(Object.keys(read[0]!)).not.toContain("cableLength");
    expect(Object.keys(read[0]!)).not.toContain("pathway");
  });

  it("drops a deleted Device from the route in the same step", () => {
    let document = withHomeRun();
    const c2 = idOf(document, "C-1-02");
    document = applyAction({ document, action: { type: "deleteDevice", deviceId: c2 } });
    expect(sheetOf(document).pathways![0]!.deviceIds).not.toContain(c2);
    expect(sheetOf(document).pathways![0]!.deviceIds).toHaveLength(2);
  });

  it("copies routes on Duplicate Sheet, served by the copies or by nothing", () => {
    const base = withHomeRun();
    const brought = applyAction({ document: base, action: { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true } });
    const copy = sheetOf(brought, "B3");
    const route = copy.pathways![0]!;
    expect(route.id).not.toBe("hr");
    expect(route.deviceIds).toHaveLength(3);
    for (const id of route.deviceIds) expect(brought.devices.find((device) => device.id === id)?.placement).toMatchObject({ sheetId: copy.id });
    const bare = applyAction({ document: base, action: { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false } });
    expect(sheetOf(bare, "B3").pathways![0]!.deviceIds).toEqual([]);
  });

  it("edits kind, size and points, deletes with the route picked, and refuses junk", () => {
    let document = withHomeRun();
    document = applyAction({ document, action: { type: "editPathway", sheetId: "B1", pathwayId: "hr", patch: { kind: "conduit" } } });
    expect(sheetOf(document).pathways![0]).toMatchObject({ kind: "conduit", size: '3/4"' });
    expect(sheetOf(document).pathways![0]!.toLabel).toBeUndefined();
    expect(() => applyAction({ document, action: { type: "editPathway", sheetId: "B1", pathwayId: "hr", patch: { points: [p(1, 1)] } } })).toThrow(/two points/);
    expect(() => applyAction({ document, action: { type: "editPathway", sheetId: "B1", pathwayId: "hr", patch: { kind: "jHooks", spacingFt: 0 } } })).toThrow(/spacing/);
    document = applyAction({ document, action: { type: "selectItems", sheetId: "B1", items: [{ kind: "pathway", id: "hr" }] } });
    document = applyAction({ document, action: { type: "deleteSelection" } });
    expect(sheetOf(document).pathways).toBeUndefined();
  });

  it("draws the closet end short of the panel glyph, with TO IDF-1 beside the shaft, off the panel and its bubble", () => {
    const document = withHomeRun();
    const [drawing] = pathwayScene(sheetOf(document), document.devices);
    const tip = drawing!.fills[0]![0]!;
    expect(tip.yIn).toBeGreaterThan(4.97 + 0.1);
    const label = drawing!.labels[0]!;
    expect(label.text).toBe("TO IDF-1");
    // The panel glyph spans 4.845 to 5.095; the label's capitals sit below it, back along the shaft.
    expect(label.yIn - (label.sizePt / 72) * 0.72).toBeGreaterThan(4.97 + 0.125);
    // Beside the vertical shaft at x 18.74, on either side, never across it.
    const right = label.xIn + boldWidthIn(label.text, label.sizePt);
    expect(label.xIn > 18.74 || right < 18.74).toBe(true);
  });
});
