import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { Shape } from "../src/document/shapes.ts";
import { lengthOf } from "../src/document/edit-lengthen.ts";

// AutoCAD's LENGTHEN and MATCHPROP (Autodesk Help, "LENGTHEN (Command)", "MATCHPROP (Command)").
type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const run = (document: Doc, action: PlotAction): Doc => applyAction({ document, action });
const blank = (): Doc => run(createProject({ name: "Len Site" }), { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 });
const shapes = (d: Doc): Shape[] => [...findSheet(d, "B1")!.shapes];
const verb = (d: Doc, edit: Extract<PlotAction, { type: "editVerb" }>["edit"]): Doc => run(d, { type: "editVerb", sheetId: "B1", edit });

describe("Lengthen", () => {
  it("Delta moves the end nearest the click, the other end stays", () => {
    let d = run(blank(), { type: "drawLine", sheetId: "B1", a: P(0, 0), b: P(10, 0) });
    const line = shapes(d)[0]!;
    d = verb(d, { verb: "lengthen", shapeId: line.id, point: P(9, 0), mode: "delta", value: 2 });
    let g = shapes(d)[0]!.geom;
    if (g.kind === "line") expect([g.a, g.b]).toEqual([P(0, 0), P(12, 0)]);
    d = verb(d, { verb: "lengthen", shapeId: line.id, point: P(1, 0), mode: "delta", value: -4 });
    g = shapes(d)[0]!.geom;
    if (g.kind === "line") expect([g.a, g.b]).toEqual([P(4, 0), P(12, 0)]);
  });

  it("Percent and Total set the whole length; a change to nothing is refused", () => {
    let d = run(blank(), { type: "drawLine", sheetId: "B1", a: P(0, 0), b: P(10, 0) });
    const line = shapes(d)[0]!;
    d = verb(d, { verb: "lengthen", shapeId: line.id, point: P(10, 0), mode: "percent", value: 50 });
    expect(lengthOf(shapes(d)[0]!.geom)).toBeCloseTo(5);
    d = verb(d, { verb: "lengthen", shapeId: line.id, point: P(10, 0), mode: "total", value: 7 });
    expect(lengthOf(shapes(d)[0]!.geom)).toBeCloseTo(7);
    expect(() => verb(d, { verb: "lengthen", shapeId: line.id, point: P(10, 0), mode: "delta", value: -8 })).toThrow();
  });

  it("an open Polyline grows at its end segment; a closed Rectangle is left alone", () => {
    let d = run(blank(), { type: "drawPolyline", sheetId: "B1", points: [P(0, 0), P(4, 0), P(4, 3)] });
    const poly = shapes(d)[0]!;
    d = verb(d, { verb: "lengthen", shapeId: poly.id, point: P(4, 3), mode: "delta", value: 1 });
    const g = shapes(d)[0]!.geom;
    if (g.kind === "polyline") expect(g.points).toEqual([P(0, 0), P(4, 0), P(4, 4)]);
    d = run(d, { type: "drawRectangle", sheetId: "B1", a: P(10, 10), b: P(12, 12) });
    const rect = shapes(d)[1]!;
    expect(() => verb(d, { verb: "lengthen", shapeId: rect.id, point: P(12, 12), mode: "delta", value: 1 })).toThrow(/closed/);
  });
});

describe("Match properties", () => {
  it("copies the source's outline and Layer onto the target, geometry kept", () => {
    let d = run(blank(), { type: "drawRectangle", sheetId: "B1", a: P(0, 0), b: P(2, 2) });
    d = run(d, { type: "drawLine", sheetId: "B1", a: P(5, 0), b: P(9, 0) });
    const [rect, line] = shapes(d);
    d = run(d, { type: "setShapeStyle", sheetId: "B1", shapeIds: [rect!.id], style: { stroke: { color: "#cc0000", weightIn: 0.05, dash: [0.1, 0.05] } } });
    d = verb(d, { verb: "matchProps", shapeId: line!.id, sourceId: rect!.id });
    const [src, got] = shapes(d);
    expect(got!.stroke).toEqual(src!.stroke);
    expect(got!.layerId).toBe(src!.layerId);
    expect(got!.geom).toEqual(line!.geom);
  });
});
