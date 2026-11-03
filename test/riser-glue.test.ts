import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import type { ArrowGeom, LineGeom, Shape, TextGeom } from "../src/document/shapes.ts";

/**
 * Hand-drawn lines and arrows glue to boxes, as Visio's connectors do ("Add connectors between
 * shapes in Visio": a connector glued to a shape stays glued when the shape moves). Risers,
 * Typicals and details glue; floor plans keep AutoCAD's rule and never glue on their own.
 */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const newest = (before: PlotDocument, after: PlotDocument, id: string): Shape => {
  const had = new Set(sheet(before, id).shapes.map((shape) => shape.id));
  return sheet(after, id).shapes.find((shape) => !had.has(shape.id))!;
};
const shapeOf = (doc: PlotDocument, id: string, shapeId: string): Shape => sheet(doc, id).shapes.find((shape) => shape.id === shapeId)!;
const lineOf = (doc: PlotDocument, id: string, shapeId: string): LineGeom | ArrowGeom => shapeOf(doc, id, shapeId).geom as LineGeom | ArrowGeom;
const closetBox = (doc: PlotDocument, closetId: string) => {
  const box = riserItemsForSheet(doc, sheet(doc, "C1")).find((item) => item.kind === "box" && item.trace?.kind === "closet" && item.trace.id === closetId);
  if (!box || box.kind !== "box") throw new Error(`no box for ${closetId}`);
  return box;
};

/** A Text box on C01 in an empty spot, and its new id. */
function withNote(doc: PlotDocument, sheetId = "C1"): { doc: PlotDocument; note: string } {
  const next = act(doc, { type: "drawText", sheetId, origin: { xIn: 1, yIn: 1 }, widthIn: 1, heightIn: 0.5, text: "Note" });
  return { doc: next, note: newest(doc, next, sheetId).id };
}

describe("hand lines glue to boxes on a riser (Visio connectors)", { timeout: 60_000 }, () => {
  it("glues an end dropped on a Text box, and the end follows the box", () => {
    const { doc, note } = withNote(sample());
    const drawn = act(doc, { type: "drawLine", sheetId: "C1", a: { xIn: 1.5, yIn: 1.25 }, b: { xIn: 4, yIn: 3 } });
    const line = newest(doc, drawn, "C1");
    expect((line.geom as LineGeom).aGlue).toEqual({ shapeId: note, dxIn: 0.5, dyIn: 0.25 });
    expect((line.geom as LineGeom).bGlue).toBeUndefined();
    const moved = act(drawn, { type: "moveShapes", sheetId: "C1", shapeIds: [note], dxIn: 1, dyIn: 0.5 });
    const after = lineOf(moved, "C1", line.id);
    expect(after.a).toEqual({ xIn: 2.5, yIn: 1.75 });
    expect(after.b).toEqual({ xIn: 4, yIn: 3 });
    // Kept through save and reopen.
    expect(lineOf(parsePlot(serializePlot(moved)), "C1", line.id).aGlue?.shapeId).toBe(note);
  });

  it("glues an arrow's end too", () => {
    const { doc, note } = withNote(sample());
    const drawn = act(doc, { type: "drawArrow", sheetId: "C1", a: { xIn: 4, yIn: 3 }, b: { xIn: 1.2, yIn: 1.1 } });
    const arrow = newest(doc, drawn, "C1");
    expect((arrow.geom as ArrowGeom).bGlue?.shapeId).toBe(note);
    const moved = act(drawn, { type: "moveShapes", sheetId: "C1", shapeIds: [note], dxIn: 0, dyIn: 1 });
    expect(lineOf(moved, "C1", arrow.id).b.yIn).toBeCloseTo(2.1, 9);
  });

  it("lets go of an end he drags off the box, and glues it where it lands", () => {
    const { doc, note } = withNote(sample());
    const drawn = act(doc, { type: "drawLine", sheetId: "C1", a: { xIn: 1.5, yIn: 1.25 }, b: { xIn: 4, yIn: 3 } });
    const line = newest(doc, drawn, "C1");
    const off = act(drawn, { type: "setShapeEnd", sheetId: "C1", shapeId: line.id, end: "a", point: { xIn: 0.2, yIn: 0.2 } } as PlotAction);
    expect(lineOf(off, "C1", line.id).aGlue).toBeUndefined();
    const boxMoved = act(off, { type: "moveShapes", sheetId: "C1", shapeIds: [note], dxIn: 1, dyIn: 0 });
    expect(lineOf(boxMoved, "C1", line.id).a).toEqual({ xIn: 0.2, yIn: 0.2 });
    const back = act(off, { type: "setShapeEnd", sheetId: "C1", shapeId: line.id, end: "a", point: { xIn: 1.9, yIn: 1.4 } } as PlotAction);
    expect(lineOf(back, "C1", line.id).aGlue?.shapeId).toBe(note);
  });

  it("glues an end dropped on a closet's box, and the end follows the closet when the closets reorder", () => {
    const doc = sample();
    const mdf = closetBox(doc, "closet-mdf");
    const start = { xIn: mdf.x + mdf.w / 2, yIn: mdf.y + mdf.h / 2 };
    const drawn = act(doc, { type: "drawLine", sheetId: "C1", a: start, b: { xIn: start.xIn, yIn: start.yIn - 1.5 } });
    const line = newest(doc, drawn, "C1");
    expect((line.geom as LineGeom).aGlue?.shapeId).toBe("riser/closet-mdf");
    const reordered = act(drawn, { type: "moveRiserCloset", closetId: "closet-mdf", toIndex: 1 } as PlotAction);
    const moved = closetBox(reordered, "closet-mdf");
    const after = lineOf(reordered, "C1", line.id);
    expect(after.a.xIn).toBeCloseTo(moved.x + mdf.w / 2, 6);
    expect(after.a.yIn).toBeCloseTo(moved.y + mdf.h / 2, 6);
    // The loose end stays where he put it: a glued connector moves only its glued end.
    expect(after.b).toEqual((line.geom as LineGeom).b);
  });
});

describe("floor plans keep AutoCAD's rule", { timeout: 60_000 }, () => {
  it("never glues a line drawn over a Text box on a floor plan", () => {
    const { doc } = withNote(sample(), "B1");
    const drawn = act(doc, { type: "drawLine", sheetId: "B1", a: { xIn: 1.5, yIn: 1.25 }, b: { xIn: 4, yIn: 3 } });
    const geom = newest(doc, drawn, "B1").geom as LineGeom;
    expect(geom.aGlue).toBeUndefined();
    expect(geom.bGlue).toBeUndefined();
  });

  it("leaves a Text box's own geometry as drawn", () => {
    const { doc, note } = withNote(sample());
    expect((shapeOf(doc, "C1", note).geom as TextGeom).origin).toEqual({ xIn: 1, yIn: 1 });
  });
});
