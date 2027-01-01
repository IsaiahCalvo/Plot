import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";

// Avon (look pass 12): a levelled copy of a scan, the same size, was fitted afresh when it replaced the old
// picture, because a picture with no scale carried nothing over. Every Device then sat off its room.
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const png = (r: number, width = 48, height = 32): PlotAction =>
  ({ type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width, height, r, g: 90, b: 180 })), sourceWidth: width, sourceHeight: height }) as PlotAction;
const planOf = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.id === "B1")!.viewport.underlay!;

describe("a picture plan replaced by one of the same size", () => {
  it("keeps its place, size and look though it has no scale", () => {
    let doc = act(act(createProject({ name: "Avon" }), { type: "createSheet", section: "B" }), png(20));
    doc = act(doc, { type: "resizePlan", sheetId: "B1", k: 0.5 });
    doc = act(doc, { type: "nudgeUnderlay", sheetId: "B1", xIn: 3, yIn: 2 });
    const before = planOf(doc);
    expect(before.pageScales).toEqual([]);
    doc = act(doc, png(200));
    const after = planOf(doc);
    expect(after.source.bytesBase64).not.toBe(before.source.bytesBase64);
    expect(after.placement).toEqual(before.placement);
    expect(after.display).toEqual(before.display);
  });

  it("fits a picture of another size afresh", () => {
    let doc = act(act(createProject({ name: "Avon" }), { type: "createSheet", section: "B" }), png(20));
    doc = act(doc, { type: "resizePlan", sheetId: "B1", k: 0.5 });
    const before = planOf(doc);
    doc = act(doc, png(200, 96, 32));
    expect(planOf(doc).placement.widthIn).not.toBeCloseTo(before.placement.widthIn, 3);
  });
});
