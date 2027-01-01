import { PDFDocument } from "pdf-lib";
import { encodeUnderlayBytes } from "../src/document/index.ts";
import { leveledPlanBytes } from "../src/document/level-plan.ts";
import { makePng } from "./underlay-fixtures.ts";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import type { WallGeom } from "../src/document/walls.ts";

// Gaps the hub met tracing Calvary and St Leos over their scans with Plot's own tools (2026-11-10).
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const walls = (doc: PlotDocument) => b1(doc).shapes.filter((shape) => shape.geom.kind === "wall").map((shape) => ({ id: shape.id, geom: shape.geom as WallGeom }));

describe("Offset on a Wall", () => {
  it("makes a parallel wall a typed distance away, on the clicked side, with the same thickness and no openings", () => {
    let doc = act(newProjectDocument({ name: "Trace" }), { type: "drawWall", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 7, yIn: 3 }, thicknessIn: 0.07 } as PlotAction);
    const first = walls(doc)[0]!;
    doc = act(doc, { type: "offsetLine", sheetId: "B1", shapeId: first.id, through: { xIn: 5, yIn: 6 }, distanceIn: 0.75 } as PlotAction);
    const made = walls(doc).find((wall) => wall.id !== first.id)!;
    expect(made.geom.a.yIn).toBeCloseTo(3.75, 6);
    expect(made.geom.b.yIn).toBeCloseTo(3.75, 6);
    expect(made.geom.a.xIn).toBeCloseTo(3, 6);
    expect(made.geom.b.xIn).toBeCloseTo(7, 6);
    expect(made.geom.thicknessIn).toBeCloseTo(0.07, 6);
    expect(made.geom.openings).toEqual([]);
    // With no distance the copy's center line runs through the click.
    doc = act(doc, { type: "offsetLine", sheetId: "B1", shapeId: first.id, through: { xIn: 5, yIn: 2.4 } } as PlotAction);
    expect(walls(doc).some((wall) => Math.abs(wall.geom.a.yIn - 2.4) < 1e-6)).toBe(true);
  });
});

describe("Turn plan by any angle", () => {
  const withPlan = (): PlotDocument => {
    let doc = act(newProjectDocument({ name: "Tilt" }), { type: "placeUnderlay", sheetId: "B1", fileName: "scan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32 } as PlotAction);
    const p = b1(doc).viewport.underlay!.placement;
    doc = act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: p.xIn, yIn: p.yIn }, b: { xIn: p.xIn + p.widthIn, yIn: p.yIn }, length: "200'", apply: { kind: "thisPage" } } as PlotAction);
    const camera = doc.stencil.blocks.find((block) => block.figure === "camera")!;
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: camera.id, xIn: p.xIn + p.widthIn / 2 + 2, yIn: p.yIn + p.heightIn / 2 } as PlotAction);
    return act(doc, { type: "drawWall", sheetId: "B1", a: { xIn: p.xIn + 1, yIn: p.yIn + p.heightIn / 2 }, b: { xIn: p.xIn + 3, yIn: p.yIn + p.heightIn / 2 } } as PlotAction);
  };

  it("turns the plan, the Device, its heading, the wall and the north arrow together, and keeps the scale", async () => {
    const doc = withPlan();
    const before = b1(doc).viewport.underlay!;
    const mid = { xIn: before.placement.xIn + before.placement.widthIn / 2, yIn: before.placement.yIn + before.placement.heightIn / 2 };
    const baked = await leveledPlanBytes(before, 30);
    const page = (await PDFDocument.load(Buffer.from(baked.bytesBase64, "base64"))).getPage(0).getSize();
    // 48 x 32 turned 30 degrees needs 48 cos + 32 sin by 48 sin + 32 cos.
    expect(page.width).toBeCloseTo(48 * Math.cos(Math.PI / 6) + 32 * 0.5, 3);
    expect(page.height).toBeCloseTo(48 * 0.5 + 32 * Math.cos(Math.PI / 6), 3);
    const turned = act(doc, { type: "levelPlan", sheetId: "B1", deg: 30, baked } as PlotAction);
    const after = b1(turned).viewport.underlay!;
    expect(after.source.kind).toBe("pdf");
    expect(after.placement.xIn + after.placement.widthIn / 2).toBeCloseTo(mid.xIn, 6);
    expect(after.placement.widthIn / after.source.width).toBeCloseTo(before.placement.widthIn / before.source.width, 6);
    // The Device was 2 in right of the middle: now 2 in out at 30 degrees clockwise (down the page).
    const at = turned.devices[0]!.placement as { xIn: number; yIn: number };
    expect(at.xIn - mid.xIn).toBeCloseTo(2 * Math.cos(Math.PI / 6), 6);
    expect(at.yIn - mid.yIn).toBeCloseTo(1, 6);
    expect(turned.devices[0]!.view?.headingDeg).toBe(30);
    expect(b1(turned).north?.deg).toBe(30);
    const wall = walls(turned)[0]!.geom;
    expect(Math.atan2(wall.b.yIn - wall.a.yIn, wall.b.xIn - wall.a.xIn) * (180 / Math.PI)).toBeCloseTo(30, 6);
    // The two points the scale was set by are still the same distance apart on the paper.
    const scale = (u: typeof before) => {
      const s = u.pageScales[0]!;
      return Math.hypot((s.b.u - s.a.u) * u.placement.widthIn, (s.b.v - s.a.v) * u.placement.heightIn);
    };
    expect(scale(after)).toBeCloseTo(scale(before), 6);
  });

  it("turns a Sheet of traced walls with no floor plan, and refuses a turn of 0", () => {
    const doc = act(newProjectDocument({ name: "Tilt" }), { type: "drawWall", sheetId: "B1", a: { xIn: 3, yIn: 3 }, b: { xIn: 7, yIn: 3 } } as PlotAction);
    const turned = act(doc, { type: "levelPlan", sheetId: "B1", deg: -10 } as PlotAction);
    const wall = walls(turned)[0]!.geom;
    expect(Math.atan2(wall.b.yIn - wall.a.yIn, wall.b.xIn - wall.a.xIn) * (180 / Math.PI)).toBeCloseTo(-10, 6);
    expect(() => act(doc, { type: "levelPlan", sheetId: "B1", deg: 0 } as PlotAction)).toThrow(/other than 0/);
  });
});
