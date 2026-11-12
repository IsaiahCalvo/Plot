import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, titleBlockScaleLabel } from "../src/document/sheet.ts";
import { planFurniture, planScaleOf } from "../src/document/plan-furniture.ts";
import { cableSchedule, APPROX_MARK } from "../src/document/set-schedules/cable.ts";
import { closetsOf } from "../src/document/links/types.ts";

// Saint James B01 and Varisco B04 (Nov 10): plans not drawn to scale. Taking the scale off lost the cones and
// every measured length. A plan marked not to scale keeps its working scale and says NTS, as an AutoCAD set does.
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const tags = (doc: PlotDocument) => (planFurniture(doc as never, b1(doc))?.column.drawing.prims ?? [] as { tag?: string }[]).map((p) => (p as { tag?: string }).tag ?? "");

function job(): PlotDocument {
  let doc = act(newProjectDocument({ name: "Saint James" }), { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32 } as PlotAction);
  const p = b1(doc).viewport.underlay!.placement;
  doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: p.xIn, yIn: p.yIn }, b: { xIn: p.xIn + p.widthIn, yIn: p.yIn }, length: "200'", apply: { kind: "thisPage" } } as PlotAction, { type: "addCloset", closet: { buildingFloor: 1, name: "MDF" } } as PlotAction);
  doc = act(doc, { type: "placeClosetSpot", closetId: closetsOf(doc)[0]!.id, sheetId: "B1", at: { xIn: 4, yIn: 4 } } as PlotAction);
  const camera = doc.stencil.blocks.find((block) => block.figure === "camera")!;
  return act(doc, { type: "dropDevice", sheetId: "B1", blockId: camera.id, xIn: 12, yIn: 9 } as PlotAction);
}
const lengths = (doc: PlotDocument) => {
  const table = cableSchedule(doc as never);
  const at = (key: string) => table.columns.findIndex((column) => column.key === key);
  return table.groups.flatMap((group) => group.rows.map((row) => ({ pathway: row.cells[at("pathway")] ?? "", length: row.cells[at("length")] ?? "" })));
};

describe("a plan marked not to scale", () => {
  it("prints NTS and no bar scale, and keeps its working scale", () => {
    let doc = job();
    const scale = planScaleOf(b1(doc));
    const label = titleBlockScaleLabel(b1(doc));
    expect(label).not.toBe("NTS");
    expect(scale).not.toBeNull();
    expect(tags(doc)).toContain("barFill");
    doc = act(doc, { type: "setSheetNotToScale", sheetId: "B1", on: true });
    expect(titleBlockScaleLabel(b1(doc))).toBe("NTS");
    expect(planScaleOf(b1(doc))).toBe(scale);
    expect(tags(doc)).not.toContain("barFill");
    // Saved and opened, then taken off.
    doc = parsePlot(serializePlot(doc));
    expect(b1(doc).notToScale).toBe(true);
    doc = act(doc, { type: "setSheetNotToScale", sheetId: "B1", on: false });
    expect(b1(doc).notToScale).toBeUndefined();
    expect(titleBlockScaleLabel(b1(doc))).toBe(label);
  });

  it("keeps each measured length and marks it approximate", () => {
    const doc = job();
    const before = lengths(doc);
    expect(before.some((row) => /ft$/.test(row.length))).toBe(true);
    const after = lengths(act(doc, { type: "setSheetNotToScale", sheetId: "B1", on: true }));
    expect(after.map((row) => row.pathway)).toEqual(before.map((row) => row.pathway));
    expect(after.map((row) => row.length)).toEqual(before.map((row) => (row.length ? `${APPROX_MARK}${row.length}` : "")));
  });

  it("leaves a length he typed as he typed it", () => {
    let doc = act(job(), { type: "setSheetNotToScale", sheetId: "B1", on: true });
    const camera = doc.devices[0]!;
    doc = { ...doc, devices: doc.devices.map((device) => (device.id === camera.id ? { ...device, fields: { ...device.fields, cableLength: "250" } } : device)) };
    const rows = lengths(doc).filter((row) => row.length);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.length === "250 ft")).toBe(true);
  });

  it("is a plan Sheet's mark only", () => {
    expect(() => act(job(), { type: "setSheetNotToScale", sheetId: "A1", on: true })).toThrow(/Only a plan Sheet/);
  });
});
