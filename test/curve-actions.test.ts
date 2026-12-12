// The Polyline fillet and tangent Circle cases follow CADCraft's (storytold/cadcraft) tests, © the ArtCraft Team and the
// CADCraft contributors, MIT OR Apache-2.0: modify2_tests.rs fillet_polyline_json_and_command_line, draw2_tests.rs circle_ttr/ttt.
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { historyLabel } from "../src/document/history.ts";
import type { Point } from "../src/document/geom.ts";

function sheetWith(...actions: PlotAction[]) {
  let document = applyAction({ document: createProject({ name: "Curve Actions" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const action of actions) document = applyAction({ document, action });
  return document;
}

type Doc = ReturnType<typeof sheetWith>;
const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const shapes = (doc: Doc) => findSheet(doc, "B1")!.shapes as unknown as { id: string; geom: { kind: string; points: Point[]; closed: boolean; cx: number; cy: number; r: number } }[];
const poly = (points: Point[], closed: boolean): PlotAction => ({ type: "drawPolyline", sheetId: "B1", points, closed }) as PlotAction;
const apply = (doc: Doc, action: PlotAction) => applyAction({ document: doc, action });

function area(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    sum += a.xIn * b.yIn - b.xIn * a.yIn;
  }
  return Math.abs(sum) / 2;
}

describe("Fillet and Chamfer with the Polyline option: every corner", () => {
  it("rounds all four corners of a closed Polyline (cadcraft's square)", () => {
    const doc = sheetWith(poly([P(1, 1), P(9, 1), P(9, 9), P(1, 9)], true));
    const id = shapes(doc)[0]!.id;
    const g = shapes(apply(doc, { type: "filletPolyline", sheetId: "B1", shapeId: id, radiusIn: 1 }))[0]!.geom;
    expect(g.closed).toBe(true);
    // 64 less the four corner pieces (4 − π), with the arcs drawn as short sides.
    expect(area(g.points)).toBeCloseTo(60 + Math.PI, 1);
    expect(g.points.every((p) => p.xIn >= 1 - 1e-9 && p.xIn <= 9 + 1e-9)).toBe(true);
  });

  it("chamfers every corner of a Rectangle, which becomes a closed Polyline", () => {
    const doc = sheetWith({ type: "drawRectangle", sheetId: "B1", a: P(1, 1), b: P(5, 4) });
    const id = shapes(doc)[0]!.id;
    const g = shapes(apply(doc, { type: "chamferPolyline", sheetId: "B1", shapeId: id, distanceIn: 0.5 }))[0]!.geom;
    expect(g.kind).toBe("polyline");
    expect(g.points).toHaveLength(8);
    expect(area(g.points)).toBeCloseTo(12 - 4 * 0.125);
  });

  it("leaves an open Polyline's ends and too-short sides alone, and says so when no corner fits", () => {
    const doc = sheetWith(poly([P(1, 1), P(5, 1), P(5, 5), P(5.3, 5.3)], false));
    const id = shapes(doc)[0]!.id;
    const g = shapes(apply(doc, { type: "filletPolyline", sheetId: "B1", shapeId: id, radiusIn: 0.5 }))[0]!.geom;
    expect(g.points[0]).toEqual(P(1, 1));
    expect(g.points.at(-1)).toEqual(P(5.3, 5.3));
    const tight = sheetWith(poly([P(1, 1), P(3, 1), P(3, 3)], false));
    expect(() => apply(tight, { type: "filletPolyline", sheetId: "B1", shapeId: shapes(tight)[0]!.id, radiusIn: 5 })).toThrow(/No corner has room/);
    expect(() => apply(tight, { type: "chamferPolyline", sheetId: "B1", shapeId: shapes(tight)[0]!.id, distanceIn: 0 })).toThrow(/above 0/);
  });

  it("does not round a corner it already rounded", () => {
    const doc = sheetWith(poly([P(1, 1), P(6, 1), P(6, 6)], false));
    const id = shapes(doc)[0]!.id;
    const once = apply(doc, { type: "filletPolyline", sheetId: "B1", shapeId: id, radiusIn: 1 });
    const count = shapes(once)[0]!.geom.points.length;
    expect(() => apply(once, { type: "filletPolyline", sheetId: "B1", shapeId: id, radiusIn: 1 })).toThrow(/No corner/);
    expect(count).toBeGreaterThan(5);
  });

  it("is one undo step each, with its own name", () => {
    expect(historyLabel({ type: "filletPolyline", sheetId: "B1", shapeId: "x", radiusIn: 1 })).toBe("Fillet Polyline");
    expect(historyLabel({ type: "chamferPolyline", sheetId: "B1", shapeId: "x", distanceIn: 1 })).toBe("Chamfer Polyline");
    expect(historyLabel({ type: "drawTangentCircle", sheetId: "B1", picks: [] })).toBe("Draw tangent Circle");
  });
});

describe("A Circle tangent to Shapes (TTR and TTT)", () => {
  const corner = () => sheetWith({ type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(9, 1) }, { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(1, 9) });

  it("TTR: two Lines and a radius make the Circle in their corner", () => {
    const doc = corner();
    const [a, b] = shapes(doc);
    const next = apply(doc, { type: "drawTangentCircle", sheetId: "B1", picks: [{ shapeId: a!.id, at: P(4, 1) }, { shapeId: b!.id, at: P(1, 4) }], radiusIn: 1 });
    expect(shapes(next)[2]!.geom).toMatchObject({ kind: "circle", r: 1 });
    expect(shapes(next)[2]!.geom.cx).toBeCloseTo(2);
    expect(shapes(next)[2]!.geom.cy).toBeCloseTo(2);
  });

  it("TTT: three sides of a 3-4-5 triangle make its inscribed Circle", () => {
    const doc = sheetWith(poly([P(1, 1), P(5, 1), P(1, 4)], true));
    const id = shapes(doc)[0]!.id;
    const picks = [P(3, 1), P(1, 2), P(3, 2.5)].map((at) => ({ shapeId: id, at }));
    const g = shapes(apply(doc, { type: "drawTangentCircle", sheetId: "B1", picks }))[1]!.geom;
    expect(g.cx).toBeCloseTo(2, 5);
    expect(g.cy).toBeCloseTo(2, 5);
    expect(g.r).toBeCloseTo(1, 5);
  });

  it("TTR between two Circles, and a refusal when the radius is too small", () => {
    const doc = sheetWith(
      { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(3, 5), P(4, 5)] },
      { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(6, 5), P(7, 5)] },
    );
    const [a, b] = shapes(doc);
    const picks = [{ shapeId: a!.id, at: P(3.5, 4.2) }, { shapeId: b!.id, at: P(5.5, 4.2) }];
    const g = shapes(apply(doc, { type: "drawTangentCircle", sheetId: "B1", picks, radiusIn: 1 }))[2]!.geom;
    expect(g.cx).toBeCloseTo(4.5);
    expect(g.cy).toBeLessThan(5);
    expect(() => apply(doc, { type: "drawTangentCircle", sheetId: "B1", picks, radiusIn: 0.1 })).toThrow(/No Circle of that radius/);
  });
});
