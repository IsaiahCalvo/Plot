import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { pageScaleOf } from "../src/document/scale.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { makePng } from "./underlay-fixtures.ts";
import { movePlanContents, pagePictureShapes, scalePlanContents } from "../src/document/move-plan.ts";

// Hazlet B02 (look pass 11): a picture plan with no scale sat small, and the only way to enlarge it
// with its Devices was to move each Device by the ratio, by hand.
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function placed(): PlotDocument {
  let doc = act(createProject({ name: "Hazlet" }), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32 });
  return doc;
}
const sheetOf = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.id === "B1")!;
const planOf = (doc: PlotDocument) => sheetOf(doc).viewport.underlay!.placement;

describe("Resize plan", () => {
  it("grows the plan about its middle and keeps every Device on its room", () => {
    let doc = placed();
    const before = planOf(doc);
    const blockId = doc.stencil.blocks[0]!.id;
    // A Device a quarter of the way across and down the plan.
    const at = { xIn: before.xIn + before.widthIn * 0.25, yIn: before.yIn + before.heightIn * 0.25 };
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId, ...at });
    doc = act(doc, { type: "resizePlan", sheetId: "B1", k: 0.5 });
    const after = planOf(doc);
    expect(after.widthIn).toBeCloseTo(before.widthIn / 2, 6);
    expect(after.xIn + after.widthIn / 2).toBeCloseTo(before.xIn + before.widthIn / 2, 6);
    const place = doc.devices[0]!.placement;
    if (place.kind !== "placed") throw new Error("not placed");
    expect((place.xIn - after.xIn) / after.widthIn).toBeCloseTo(0.25, 6);
    expect((place.yIn - after.yIn) / after.heightIn).toBeCloseTo(0.25, 6);
    // The symbol keeps its paper size.
    const was = act(placed(), { type: "dropDevice", sheetId: "B1", blockId, ...at }).devices[0]!.placement;
    if (was.kind !== "placed") throw new Error("not placed");
    expect(place.widthIn).toBe(was.widthIn);
  });

  it("fits a small plan to the Viewport, centered, about a typed point when one is given", () => {
    let doc = act(placed(), { type: "resizePlan", sheetId: "B1", k: 0.4, pivot: { xIn: 0, yIn: 0 } });
    const small = planOf(doc);
    const view = viewportBoxInches(sheetOf(doc));
    expect(small.widthIn).toBeLessThan(view.w / 2);
    doc = act(doc, { type: "resizePlan", sheetId: "B1", fit: true });
    const fit = planOf(doc);
    expect(Math.max(fit.widthIn / view.w, fit.heightIn / view.h)).toBeCloseTo(1, 6);
    expect(fit.xIn + fit.widthIn / 2).toBeCloseTo(view.w / 2, 6);
    expect(fit.yIn + fit.heightIn / 2).toBeCloseTo(view.h / 2, 6);
  });

  it("keeps a set Drawing Scale true: half the paper reads at half the scale", () => {
    let doc = placed();
    const p = planOf(doc);
    doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: p.xIn, yIn: p.yIn }, b: { xIn: p.xIn + p.widthIn, yIn: p.yIn }, length: "200'", apply: { kind: "thisPage" } });
    const was = pageScaleOf(sheetOf(doc).viewport.underlay!)!.paperInPerWorldIn;
    doc = act(doc, { type: "resizePlan", sheetId: "B1", k: 0.5 });
    const now = pageScaleOf(sheetOf(doc).viewport.underlay!)!;
    expect(now.paperInPerWorldIn).toBeCloseTo(was / 2, 9);
    expect(sheetOf(doc).viewport.drawingScale).toBe(now.label);
    expect(planOf(doc).widthIn / now.paperInPerWorldIn / 12).toBeCloseTo(200, 4);
  });

  it("refuses a Sheet with no plan, a locked plan and a ratio of nothing", () => {
    const bare = act(createProject({ name: "Bare" }), { type: "createSheet", section: "B" });
    expect(() => act(bare, { type: "resizePlan", sheetId: "B1", k: 2 })).toThrow(/floor plan/);
    expect(() => act(placed(), { type: "resizePlan", sheetId: "B1", k: 0 })).toThrow(/over 0/);
    expect(() => act(placed(), { type: "resizePlan", sheetId: "B1" })).toThrow(/over 0/);
  });
});

// St Leos B03 (Nov 10): Resize plan by 2 doubled the key plan's frame and slid the picture off the Sheet.
describe("a picture on the page stays put under the plan", () => {
  const P = (xIn: number, yIn: number) => ({ xIn, yIn });
  function withKeyPlan(): PlotDocument {
    let doc = placed();
    doc = act(doc, { type: "drawRectangle", sheetId: "B1", a: P(20, 14), b: P(23, 16) });
    doc = act(doc, { type: "drawRectangle", sheetId: "B1", a: P(21, 14.5), b: P(21.5, 15) });
    doc = act(doc, { type: "drawRectangle", sheetId: "B1", a: P(4, 4), b: P(6, 5) });
    // The first rectangle becomes the picture; the second is the hatch drawn on it; the third is a room on the plan.
    const sheets = doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id !== "B1" ? sheet : { ...sheet, shapes: sheet.shapes.map((shape, at) => (at === 0 ? { ...shape, geom: { kind: "image", a: P(20, 14), b: P(23, 16), mimeType: "image/png", bytesBase64: "AA==", widthPx: 30, heightPx: 20 } } : shape)) })) }));
    return { ...doc, sections: sheets } as PlotDocument;
  }
  const boxes = (doc: { shapes: readonly { geom: unknown }[] }) => doc.shapes.map((shape) => JSON.stringify((shape.geom as { a: unknown; b: unknown }).a) + JSON.stringify((shape.geom as { a: unknown; b: unknown }).b));

  it("knows the picture and what is drawn on it from what is drawn on the plan", () => {
    const sheet = sheetOf(withKeyPlan());
    expect(pagePictureShapes(sheet).size).toBe(2);
    expect(pagePictureShapes(sheet).has(sheet.shapes[2]!.id)).toBe(false);
    expect(pagePictureShapes(sheetOf(placed())).size).toBe(0);
  });

  it("leaves both where they are when the plan grows, and when it moves", () => {
    const sheet = sheetOf(withKeyPlan());
    const before = boxes(sheet);
    const grown = boxes(scalePlanContents({ sheet, devices: [], k: 2, pivot: P(0, 0) }).sheet);
    expect(grown.slice(0, 2)).toEqual(before.slice(0, 2));
    expect(grown[2]).toBe(JSON.stringify(P(8, 8)) + JSON.stringify(P(12, 10)));
    const moved = boxes(movePlanContents({ sheet, devices: [], dxIn: 1, dyIn: 1 }).sheet);
    expect(moved.slice(0, 2)).toEqual(before.slice(0, 2));
    expect(moved[2]).toBe(JSON.stringify(P(5, 5)) + JSON.stringify(P(7, 6)));
  });
});

// Saint James, Varisco B04 (Nov 10): a plan scaled off a guessed length that the source says is not to scale.
describe("a plan's scale can be taken off", () => {
  it("drops the page's scale and the Sheet's label, and leaves the plan where it is", () => {
    let doc = placed();
    const plan = planOf(doc);
    doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: plan.xIn, yIn: plan.yIn }, b: { xIn: plan.xIn + plan.widthIn, yIn: plan.yIn }, length: "100'", apply: { kind: "thisPage" } });
    expect(sheetOf(doc).viewport.drawingScale).toBeTruthy();
    expect(pageScaleOf(sheetOf(doc).viewport.underlay!)).toBeTruthy();
    doc = act(doc, { type: "setDrawingScale", sheetId: "B1", label: null });
    expect(sheetOf(doc).viewport.drawingScale).toBeNull();
    expect(pageScaleOf(sheetOf(doc).viewport.underlay!)).toBeFalsy();
    expect(planOf(doc)).toEqual(plan);
    // A typed scale still needs two points on a plan.
    expect(() => act(doc, { type: "setDrawingScale", sheetId: "B1", label: "1\" = 20'-0\"" })).toThrow(/two points/);
  });
});
