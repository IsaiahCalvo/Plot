import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { keyPlanSheets, ownKeyPlanBox, planFurniture } from "../src/document/plan-furniture.ts";

// Look pass 19, Franklin B04: Plot's key plan was four boxes in a row that did not say where Area D is. A Sheet
// can take the architect's key plan picture instead; Plot keeps a framed, titled place for it.
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const tags = (doc: PlotDocument) => (planFurniture(doc as never, b1(doc))?.column.drawing.prims ?? []).map((p) => (p as { tag?: string }).tag ?? "");

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("a key plan picture of his own", () => {
  it("keeps a framed, titled place of its size, and survives a save", () => {
    let doc = act(newProjectDocument({ name: "Franklin" }), { type: "setOwnKeyPlan", sheetId: "B1", size: { widthIn: 2.2, heightIn: 1.4, shapeId: "pic" } } as PlotAction);
    // No picture, no place: a picture deleted like any Shape left an empty KEY PLAN box (hub, Franklin B03).
    expect(tags(doc)).not.toContain("keyOwnFrame");
    doc = act(doc, { type: "drawPicture", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 3.2, yIn: 2.4 }, mimeType: "image/png", bytesBase64: PIXEL, widthPx: 1, heightPx: 1, id: "pic" } as PlotAction);
    expect(tags(doc)).toContain("keyOwnFrame");
    expect(tags(doc)).toContain("keyTitle");
    expect(keyPlanSheets(doc as never, b1(doc))).toEqual([]);
    const box = ownKeyPlanBox(doc as never, b1(doc))!;
    expect(box.widthIn).toBeCloseTo(2.2, 6);
    expect(box.heightIn).toBeCloseTo(1.4, 6);
    doc = parsePlot(serializePlot(doc));
    expect(b1(doc).keyPlanOwn).toEqual({ widthIn: 2.2, heightIn: 1.4, shapeId: "pic" });
    expect(tags(act(doc, { type: "deleteShapes", sheetId: "B1", shapeIds: ["pic"] }))).not.toContain("keyOwnFrame");
    doc = act(doc, { type: "setOwnKeyPlan", sheetId: "B1", size: null } as PlotAction);
    expect(b1(doc).keyPlanOwn).toBeUndefined();
    expect(tags(doc)).not.toContain("keyOwnFrame");
  });

  it("is refused off a plan Sheet and at a silly size", () => {
    const doc = newProjectDocument({ name: "Franklin" });
    expect(() => act(doc, { type: "setOwnKeyPlan", sheetId: "A1", size: { widthIn: 2, heightIn: 1 } } as PlotAction)).toThrow(/Only a plan Sheet/);
    expect(() => act(doc, { type: "setOwnKeyPlan", sheetId: "B1", size: { widthIn: 20, heightIn: 1 } } as PlotAction)).toThrow(/0\.5 to 6/);
  });
});
