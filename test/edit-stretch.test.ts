import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { Shape } from "../src/document/shapes.ts";
import { insideWindow } from "../src/document/edit-stretch.ts";

// AutoCAD's STRETCH ("STRETCH (Command)", Autodesk Help): only points inside the crossing move.
type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const run = (document: Doc, action: PlotAction): Doc => applyAction({ document, action });
const blank = (): Doc => run(createProject({ name: "Stretch Site" }), { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 });
const shapes = (d: Doc): Shape[] => [...findSheet(d, "B1")!.shapes];
const item = (s: Shape) => ({ kind: "shape" as const, id: s.id });
// A crossing round the right-hand side: x 8..12, y -1..11.
const RIGHT = [P(8, -1), P(12, -1), P(12, 11), P(8, 11)];

describe("Stretch", () => {
  it("with copy (a grip Stretch with C or Ctrl) leaves the Line and adds one from the same far end", () => {
    let d = run(blank(), { type: "drawLine", sheetId: "B1", a: P(2, 5), b: P(9, 5) });
    const line = shapes(d)[0]!;
    d = run(d, { type: "editVerb", sheetId: "B1", edit: { verb: "stretch", items: [item(line)], window: RIGHT, whole: [], dxIn: 1, dyIn: 2, copy: true } });
    const [kept, made] = shapes(d);
    expect(kept!.geom).toEqual(line.geom);
    expect(made!.id).not.toBe(line.id);
    if (made!.geom.kind === "line") expect([made!.geom.a, made!.geom.b]).toEqual([P(2, 5), P(10, 7)]);
    else throw new Error("expected a Line");
  });

  it("pulls a Rectangle's right side and leaves the left where it was", () => {
    let d = run(blank(), { type: "drawRectangle", sheetId: "B1", a: P(0, 0), b: P(10, 10) });
    const rect = shapes(d)[0]!;
    d = run(d, { type: "editVerb", sheetId: "B1", edit: { verb: "stretch", items: [item(rect)], window: RIGHT, whole: [], dxIn: 3, dyIn: 0 } });
    const g = shapes(d)[0]!.geom;
    expect(g.kind).toBe("rectangle");
    if (g.kind === "rectangle") expect([g.a, g.b]).toEqual([P(0, 0), P(13, 10)]);
  });

  it("turns a Rectangle into a closed Polyline when one corner leaves it out of square", () => {
    let d = run(blank(), { type: "drawRectangle", sheetId: "B1", a: P(0, 0), b: P(10, 10) });
    const rect = shapes(d)[0]!;
    d = run(d, { type: "editVerb", sheetId: "B1", edit: { verb: "stretch", items: [item(rect)], window: [P(9, 9), P(11, 9), P(11, 11), P(9, 11)], whole: [], dxIn: 2, dyIn: 2 } });
    const g = shapes(d)[0]!.geom;
    expect(g.kind).toBe("polyline");
    if (g.kind === "polyline") {
      expect(g.closed).toBe(true);
      expect(g.points).toContainEqual(P(12, 12));
      expect(g.points).toContainEqual(P(0, 0));
    }
  });

  it("moves only the Line end and Polyline corners inside the window", () => {
    let d = run(blank(), { type: "drawLine", sheetId: "B1", a: P(2, 5), b: P(9, 5) });
    d = run(d, { type: "drawPolyline", sheetId: "B1", points: [P(1, 1), P(9, 1), P(9, 3)] });
    const [line, poly] = shapes(d);
    d = run(d, { type: "editVerb", sheetId: "B1", edit: { verb: "stretch", items: [item(line!), item(poly!)], window: RIGHT, whole: [], dxIn: 1, dyIn: 0 } });
    const [l, p] = shapes(d).map((s) => s.geom);
    if (l?.kind === "line") expect([l.a, l.b]).toEqual([P(2, 5), P(10, 5)]);
    if (p?.kind === "polyline") expect(p.points).toEqual([P(1, 1), P(10, 1), P(10, 3)]);
  });

  it("moves a Circle whole when its center is inside, and leaves it when not", () => {
    let d = run(blank(), { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(9, 5), P(10, 5)] });
    d = run(d, { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(7, 5), P(8.5, 5)] });
    const [inC, outC] = shapes(d);
    d = run(d, { type: "editVerb", sheetId: "B1", edit: { verb: "stretch", items: [item(inC!), item(outC!)], window: RIGHT, whole: [], dxIn: 2, dyIn: 0 } });
    const [a, b] = shapes(d).map((s) => s.geom);
    if (a?.kind === "circle") expect([a.cx, a.r]).toEqual([11, 1]);
    if (b?.kind === "circle") expect([b.cx, b.r]).toEqual([7, 1.5]);
  });

  it("moves whole what he picked on its own", () => {
    let d = run(blank(), { type: "drawLine", sheetId: "B1", a: P(2, 5), b: P(9, 5) });
    const line = shapes(d)[0]!;
    d = run(d, { type: "editVerb", sheetId: "B1", edit: { verb: "stretch", items: [item(line)], window: RIGHT, whole: [item(line)], dxIn: 1, dyIn: 1 } });
    const g = shapes(d)[0]!.geom;
    if (g.kind === "line") expect([g.a, g.b]).toEqual([P(3, 6), P(10, 6)]);
  });

  it("counts a point on the window's edge as inside", () => {
    expect(insideWindow(RIGHT, P(8, 5))).toBe(true);
    expect(insideWindow(RIGHT, P(7.99, 5))).toBe(false);
  });
});
