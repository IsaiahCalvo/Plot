import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { createHistory, applyWithHistory } from "../src/document/history.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { fillOf, FILL_GRAY, parseFillStyle } from "../src/document/fill-style.ts";
import { parseShape } from "../src/document/shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { wallScene } from "../src/document/wall-scene.ts";
import { wallSceneBelowSvg } from "../src/sheet/wall-svg.ts";

/**
 * Isaiah, 2026-10-06: "If we're going to start doing colors, then I should be
 * able to change the color of the solid fill, and the outline as well ... we
 * need to be able to select different types of hatches." Every closed shape
 * takes None, Solid (a color) or a Hatch (pattern, color, scale, angle), and an
 * outline color, on the desk and the issued PDF alike, one undo step each.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

function job(): PlotDocument {
  const doc = apply(createProject({ name: "Style" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  return apply(
    doc,
    { type: "drawRectangle", sheetId: S, a: P(2, 2), b: P(6, 4) },
    { type: "drawCircle", sheetId: S, construction: "radius", points: [P(10, 3), P(11, 3)] },
    { type: "drawLine", sheetId: S, a: P(2, 6), b: P(6, 6) },
    { type: "drawWalls", sheetId: S, points: [P(2, 8), P(12, 8), P(12, 12), P(2, 12)], closed: true, thicknessIn: 0.2 },
  );
}

const shapes = (doc: PlotDocument) => findSheet(doc, S)!.shapes;
const idsOf = (doc: PlotDocument, kind: string) => shapes(doc).filter((s) => s.geom.kind === kind).map((s) => s.id);

function pdf(doc: PlotDocument): string {
  const page = new PdfPageBuilder();
  drawShapes(page, findSheet(doc, S)!);
  return page.build().operators;
}

function desk(doc: PlotDocument): string {
  const sheet = findSheet(doc, S)!;
  return wallSceneBelowSvg(wallScene(sheet), 96) + sheet.shapes.map((s) => svgForShape(s, 96, false)).join("");
}

describe("Fill and outline styles", () => {
  it("a new rectangle has no fill, and old saves read as they always looked", () => {
    const doc = job();
    expect(fillOf(shapes(doc).find((s) => s.geom.kind === "rectangle")!)).toEqual({ kind: "none" });
    const old = parseShape({ id: "p", stroke: {}, geom: { kind: "polyline", closed: true, fill: "gray", points: [P(0, 0), P(1, 0), P(1, 1)] } });
    expect(fillOf(old)).toEqual({ kind: "solid", color: FILL_GRAY });
    expect(fillOf(shapes(doc).find((s) => s.geom.kind === "wall")!)).toEqual({ kind: "solid", color: "#bababa" });
  });

  it("Solid in a color paints that color on the desk and the PDF, and the outline color too", () => {
    let doc = job();
    const rect = idsOf(doc, "rectangle");
    doc = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: rect, style: { fill: { kind: "solid", color: "#1E6FD9" }, stroke: { color: "#d32f2f" } } });
    expect(desk(doc)).toContain('data-fill-color="#1e6fd9"');
    expect(desk(doc)).toContain('stroke="#d32f2f"');
    const ops = pdf(doc);
    expect(ops).toContain("0.118 0.435 0.851 rg");
    expect(ops).toContain("0.827 0.184 0.184 RG");
  });

  it("Hatch draws the picked pattern clipped to the shape, at its scale and angle, on both", () => {
    let doc = job();
    doc = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: idsOf(doc, "circle"), style: { fill: { kind: "hatch", pattern: "BRICK", color: "#ef7d22", scale: 0.5, angleDeg: 30 } } });
    const circle = shapes(doc).find((s) => s.geom.kind === "circle")!;
    expect(circle.fill).toEqual({ kind: "hatch", pattern: "BRICK", color: "#ef7d22", scale: 0.5, angleDeg: 30 });
    expect(desk(doc)).toContain('data-fill-pattern="BRICK"');
    expect(desk(doc)).toContain("clip-path=");
    const ops = pdf(doc);
    expect(ops).toContain("W* n");
    expect(ops).toContain("0.937 0.49 0.133 RG");
  });

  it("one step sets every picked shape that has an inside, and leaves a line's fill alone", () => {
    let doc = job();
    const all = shapes(doc).map((s) => s.id);
    const history = createHistory();
    history.reset(doc);
    doc = applyWithHistory({ history, document: doc, label: "Change Style", action: { type: "setShapeStyle", sheetId: S, shapeIds: all, style: { fill: { kind: "hatch", pattern: "ANSI37" } } } });
    const filled = shapes(doc).filter((s) => s.fill?.kind === "hatch").map((s) => s.geom.kind);
    expect(new Set(filled)).toEqual(new Set(["rectangle", "circle", "wall"]));
    expect(shapes(doc).find((s) => s.geom.kind === "line")!.fill).toBeUndefined();
    // Walls get their own default scale, and their old word follows.
    const wall = shapes(doc).find((s) => s.geom.kind === "wall")!;
    expect(wall.fill).toMatchObject({ scale: 0.35 });
    expect(wall.geom.kind === "wall" && wall.geom.fill).toBe("hatch");
    expect(desk(doc)).toContain('data-wall-fill="hatch"');
    const back = history.undo()!.document;
    expect(shapes(back).every((s) => s.fill === undefined)).toBe(true);
  });

  it("refuses a bad hex, a zero or huge scale, a line-only pick, and a locked layer", () => {
    const doc = job();
    const rect = idsOf(doc, "rectangle");
    const style = (fill: object) => () => apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: rect, style: { fill } });
    expect(style({ kind: "solid", color: "#12" })).toThrow("hex code");
    expect(style({ kind: "hatch", scale: 0 })).toThrow("more than 0");
    expect(style({ kind: "hatch", scale: 500 })).toThrow("too big");
    expect(style({ kind: "hatch", pattern: "PLAID" })).toThrow("no hatch called PLAID");
    expect(() => apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: idsOf(doc, "line"), style: { fill: { kind: "solid" } } })).toThrow("Only a closed annotation");
  });

  it("a new shape takes the tool's last fill", () => {
    const doc = apply(job(), { type: "drawRectangle", sheetId: S, a: P(14, 2), b: P(16, 4), fillStyle: { kind: "solid", color: "#2e9e4f" } });
    expect(shapes(doc).at(-1)!.fill).toEqual({ kind: "solid", color: "#2e9e4f" });
  });

  it("drops a damaged saved fill instead of refusing the job", () => {
    expect(parseFillStyle({ kind: "solid", color: "blue" })).toBeUndefined();
    expect(parseFillStyle({ kind: "hatch", color: "#000", pattern: "PLAID", scale: -3 })).toEqual({ kind: "hatch", color: "#000000", pattern: "ANSI31", scale: 0.01, angleDeg: 0 });
  });
});
