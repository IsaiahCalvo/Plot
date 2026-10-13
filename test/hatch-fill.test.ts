import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { historyLabel } from "../src/document/history.ts";
import { shapeFillSvg } from "../src/document/fill-paint.ts";
import { fillRings } from "../src/document/fill-style.ts";
import { shoelace } from "../src/document/hatch-region.ts";
import { geomContainsPoint, shapeHitsPoint, translateShape, type Shape } from "../src/document/shapes.ts";
import { interiorShapeUnderPointer, topShapeUnderPointer } from "../src/sheet/hit.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { shapePrintPaths } from "../src/document/print-shape-geometry.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";

/**
 * The Hatch tool (H): one click inside an area closed by lines, walls or arcs
 * lays a Fill there with its islands left empty (hatch-fill.ts, tracer ported
 * from cadcraft's region.rs).
 */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function blank(): Doc {
  return applyAction({ document: createProject({ name: "Hatch" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

/** Four separate lines that overshoot, a circle inside, and an arc closing a bay on the right. */
function drawing(): Doc {
  return apply(
    blank(),
    { type: "drawLine", sheetId: S, a: P(1.9, 2), b: P(8.1, 2) },
    { type: "drawLine", sheetId: S, a: P(8, 1.9), b: P(8, 6.1) },
    { type: "drawLine", sheetId: S, a: P(8.1, 6), b: P(1.9, 6) },
    { type: "drawLine", sheetId: S, a: P(2, 6.1), b: P(2, 1.9) },
    { type: "drawCircle", sheetId: S, construction: "radius", points: [P(4, 4), P(4.8, 4)] },
  );
}

const regions = (doc: Doc): Shape[] => findSheet(doc, S)!.shapes.filter((s) => s.geom.kind === "polyline" && s.geom.region === "hatch");

describe("Hatch: click inside a closed area", () => {
  it("fills the area four loose lines close, leaving the circle inside empty", () => {
    const doc = apply(drawing(), { type: "drawHatch", sheetId: S, at: P(6.5, 3) });
    const [region] = regions(doc);
    expect(region).toBeDefined();
    const geom = region!.geom as Extract<Shape["geom"], { kind: "polyline" }>;
    expect(geom.closed).toBe(true);
    expect(geom.points).toHaveLength(4);
    expect(Math.abs(shoelace(geom.points))).toBeCloseTo(24, 6);
    expect(geom.holes).toHaveLength(1);
    expect(Math.abs(shoelace(geom.holes![0]!))).toBeCloseTo(Math.PI * 0.64, 1);
    expect(region!.fill).toMatchObject({ kind: "hatch", pattern: "ANSI31" });
    expect(region!.layerId).toBe("layer-shapes");
    expect(geomContainsPoint(geom, P(6.5, 3))).toBe(true);
    expect(geomContainsPoint(geom, P(4, 4))).toBe(false);
  });

  it("fills the circle alone when clicked inside it, with the picked pattern, color and opacity", () => {
    const fillStyle = { kind: "hatch", pattern: "NET3", color: "#1e6fd9", scale: 0.5, angleDeg: 15, opacity: 0.5 } as const;
    const doc = apply(drawing(), { type: "drawHatch", sheetId: S, at: P(4, 4), fillStyle });
    const [region] = regions(doc);
    expect(region!.fill).toEqual(fillStyle);
    const geom = region!.geom as Extract<Shape["geom"], { kind: "polyline" }>;
    expect(geom.holes).toBeUndefined();
    expect(Math.abs(shoelace(geom.points))).toBeCloseTo(Math.PI * 0.64, 1);
  });

  it("closes a bay with an arc and finds the area inside Walls", () => {
    const arc = apply(blank(), { type: "drawLine", sheetId: S, a: P(2, 2), b: P(2, 4) }, { type: "drawArc", sheetId: S, construction: "3point", points: [P(2, 2), P(3, 3), P(2, 4)] });
    const bay = apply(arc, { type: "drawHatch", sheetId: S, at: P(2.5, 3), fillStyle: { kind: "solid", color: "#e4e4e4" } });
    expect(regions(bay)).toHaveLength(1);
    const room = apply(blank(), { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
    const filled = apply(room, { type: "drawHatch", sheetId: S, at: P(5, 5) });
    const geom = regions(filled)[0]!.geom as Extract<Shape["geom"], { kind: "polyline" }>;
    // The inside faces: 2.1..11.9 by 2.1..7.9.
    expect(Math.abs(shoelace(geom.points))).toBeCloseTo(9.8 * 5.8, 4);
  });

  it("refuses a click outside any closed area, in plain words, and changes nothing", () => {
    expect(() => apply(drawing(), { type: "drawHatch", sheetId: S, at: P(9, 9) })).toThrow(/close on every side/);
    expect(() => apply(drawing(), { type: "drawHatch", sheetId: S, at: P(5, 3), fillStyle: { kind: "none" } })).toThrow(/Pick Solid or a hatch/);
  });

  it("forgives a gap under 1/32 in, as drafters leave", () => {
    const gappy = apply(blank(), { type: "drawPolyline", sheetId: S, points: [P(1, 1), P(4, 1), P(4, 4), P(1, 4), P(1, 1.02)] });
    expect(regions(apply(gappy, { type: "drawHatch", sheetId: S, at: P(2, 2) }))).toHaveLength(1);
  });

  it("is one undo step named Hatch, and saves and reopens with its holes", () => {
    expect(historyLabel({ type: "drawHatch", sheetId: S, at: P(6.5, 3) })).toBe("Hatch");
    const doc = apply(drawing(), { type: "drawHatch", sheetId: S, at: P(6.5, 3) });
    const reopened = parsePlot(serializePlot(doc));
    const geom = regions(reopened)[0]!.geom as Extract<Shape["geom"], { kind: "polyline" }>;
    expect(geom.region).toBe("hatch");
    expect(geom.holes).toHaveLength(1);
  });

  it("moves its holes with it, and paints the same strokes on the desk and the PDF", async () => {
    const doc = apply(drawing(), { type: "drawHatch", sheetId: S, at: P(6.5, 3) });
    const region = regions(doc)[0]!;
    const moved = translateShape(region, 1, 0);
    expect(geomContainsPoint(moved.geom, P(5, 4))).toBe(false);
    expect(fillRings(moved)!).toHaveLength(2);
    const svg = shapeFillSvg(region, 96);
    expect(svg).toContain('data-fill-pattern="ANSI31"');
    // No outline: the lines it filled draw their own edges, on the desk and on paper.
    expect(svgForShape(region, 96, false)).not.toContain("shape-stroke");
    expect(shapePrintPaths(region)).toHaveLength(0);
    // On paper the region adds its strokes and nothing else: no outline.
    const without = (await renderIssuePdf(drawing())).length;
    const withHatch = (await renderIssuePdf(doc)).length;
    expect(withHatch).toBeGreaterThan(without);
  });

  it("draws the same strokes on the desk and the PDF, none past its edge or in its hole", () => {
    const doc = apply(drawing(), { type: "drawHatch", sheetId: S, at: P(6.5, 3), fillStyle: { kind: "hatch", pattern: "ANSI37", color: "#555555", scale: 1, angleDeg: 0 } });
    const sheet = findSheet(doc, S)!;
    const region = regions(doc)[0]!;
    const d = /class="hatch-lines" d="([^"]*)"/.exec(shapeFillSvg(region, 96))![1]!;
    const desk = [...d.matchAll(/M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)/g)].map((m) => m.slice(1, 5).map((v) => Number(v) / 96));
    const page = new PdfPageBuilder();
    drawShapes(page, { ...sheet, shapes: [region] });
    const strokes = page.build().operators.split("\n").filter((line) => /^[-\d.]+ [-\d.]+ m [-\d.]+ [-\d.]+ l S$/.test(line));
    expect(desk.length).toBeGreaterThan(50);
    expect(strokes).toHaveLength(desk.length);
    for (const [x0, y0, x1, y1] of desk) {
      for (const [x, y] of [[x0!, y0!], [x1!, y1!]]) {
        expect(x).toBeGreaterThanOrEqual(2 - 1e-3);
        expect(x).toBeLessThanOrEqual(8 + 1e-3);
        expect(y).toBeGreaterThanOrEqual(2 - 1e-3);
        expect(y).toBeLessThanOrEqual(6 + 1e-3);
      }
      // No stroke's middle lies in the circle (r 0.8 at 4,4).
      expect(Math.hypot((x0! + x1!) / 2 - 4, (y0! + y1!) / 2 - 4)).toBeGreaterThan(0.79);
    }
  });

  it("is picked by its inside, never over the lines it filled", () => {
    const doc = apply(drawing(), { type: "drawHatch", sheetId: S, at: P(6.5, 3) });
    const shapes = findSheet(doc, S)!.shapes;
    const region = regions(doc)[0]!;
    expect(interiorShapeUnderPointer({ shapes, point: P(6.5, 3), zoom: 1 })?.id).toBe(region.id);
    expect(topShapeUnderPointer({ shapes, point: P(8, 3), zoom: 1 })?.geom.kind).toBe("line");
    expect(interiorShapeUnderPointer({ shapes, point: P(4, 4), zoom: 1 })?.id).not.toBe(region.id);
    expect(shapeHitsPoint(region, P(6.5, 3), 0.1)).toBe(true);
  });
});
