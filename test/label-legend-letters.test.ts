import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { cableTag, runsOf } from "../src/document/links/index.ts";
import { modelFindings } from "../src/document/links/document.ts";

/** Mt Vernon gap 4 (Nov 13): K1's legend read "yy-Floor, zz-Device" under the rule IC-xx-yy, and every station on a floor printed one tag. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn, yIn: 5 }) as PlotAction;

function withLegend(legend: string[]): PlotDocument {
  const doc = act(newProjectDocument({ name: "Mt Vernon" }), drop(3), drop(4), drop(5));
  const id = doc.stencil.blocks.find((block) => block.id === "block-vk-cd43")!.defaultTypicalId;
  return { ...doc, typicals: doc.typicals.map((typical) => (typical.id === id ? { ...typical, cableLabelRule: "C-xx-yy", wiring: { ...typical.wiring!, labelLegend: legend } } : typical)) };
}
const tags = (doc: PlotDocument): string[] => runsOf(doc).filter((run) => run.a.kind === "device").map((run) => cableTag(doc, run));

describe("a label legend whose letters are not the rule's", () => {
  it("means them in order: yy-Floor, zz-Device under C-xx-yy is xx the floor, yy the Device", () => {
    expect(tags(withLegend(["yy-Floor Number", "zz-Device Number"]))).toEqual(["C-01-01", "C-01-02", "C-01-03"]);
    expect(tags(withLegend(["xx-Floor Number", "yy-Device Number"]))).toEqual(["C-01-01", "C-01-02", "C-01-03"]);
  });

  it("a legend that names the floor twice points Issue at the Type's legend", () => {
    const doc = withLegend(["xx-Floor Number", "yy-Floor Number"]);
    expect(tags(doc)).toEqual(["C-01-01", "C-01-01", "C-01-01"]);
    expect(modelFindings(doc).map((item) => item.text).find((text) => /share tag/.test(text))).toMatch(/^Tag: Three cables share tag C-01-01\. They come from Type N\d+'s label rule C-xx-yy: check its legend/);
  });
});

describe("a Device tagged with letters for its area (St John's gap 2)", () => {
  it("keeps its letters and number in its cable's tag", () => {
    let doc = withLegend(["xx-Floor Number", "yy-Device Number"]);
    const id = doc.devices[1]!.id;
    doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: id, field: "tag", value: "C-CH-07" } as PlotAction });
    expect(tags(doc)).toEqual(["C-01-01", "C-CH-07", "C-01-03"]);
  });
});
