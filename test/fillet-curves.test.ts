// The first three cases are ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors,
// MIT OR Apache-2.0: crates/engine/src/cmd/modify2_tests.rs fillet_line_arc_and_arcs, scaled and moved onto a B Sheet.
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { filletLinesOn } from "../src/document/fillet.ts";
import type { Point } from "../src/document/geom.ts";

function sheetWith(...actions: PlotAction[]) {
  let document = applyAction({ document: createProject({ name: "Curve Fillet" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const action of actions) document = applyAction({ document, action });
  return document;
}

type Doc = ReturnType<typeof sheetWith>;
type G = { kind: string; a: Point; b: Point; cx: number; cy: number; r: number; startRad: number; endRad: number };
const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const shapes = (doc: Doc) => findSheet(doc, "B1")!.shapes as unknown as { id: string; layerId: string; geom: G }[];
const line = (a: Point, b: Point): PlotAction => ({ type: "drawLine", sheetId: "B1", a, b });
const arc = (center: Point, start: Point, end: Point): PlotAction => ({ type: "drawArc", sheetId: "B1", construction: "cse", points: [center, start, end] });
const circle = (center: Point, r: number): PlotAction => ({ type: "drawCircle", sheetId: "B1", construction: "radius", points: [center, P(center.xIn + r, center.yIn)] });
const at = (g: G, rad: number) => P(g.cx + g.r * Math.cos(rad), g.cy + g.r * Math.sin(rad));
const near = (p: Point, q: Point, tol = 1e-6) => Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) < tol;

function fillet(doc: Doc, radiusIn: number, firstAt: Point, secondAt: Point): Doc {
  const [first, second] = shapes(doc);
  return applyAction({ document: doc, action: { type: "filletLines", sheetId: "B1", firstId: first!.id, secondId: second!.id, radiusIn, firstAt, secondAt } });
}

/** The fillet arc starts and ends on the two touch points, and each touch is tangent. */
function expectJoins(made: G, ends: Point[]): void {
  const s = at(made, made.startRad);
  const e = at(made, made.endRad);
  for (const end of ends) expect(near(s, end) || near(e, end)).toBe(true);
}

describe("Fillet between a Line and an Arc, and two Arcs (cadcraft)", () => {
  it("rounds a Line into an Arc: the Line keeps the clicked part and ends under the fillet's center", () => {
    const doc = sheetWith(line(P(1, 5), P(9, 5)), arc(P(5, 6.6), P(3.8, 6.6), P(6.2, 6.6)));
    const [l, a, made] = shapes(fillet(doc, 0.4, P(8.2, 5), P(6.2, 6.6)));
    expect(made!.geom.kind).toBe("arc");
    expect(made!.geom.r).toBeCloseTo(0.4);
    expect(made!.geom.cy).toBeCloseTo(5.4);
    expect(made!.geom.cx).toBeCloseTo(5 + 0.4 * Math.sqrt(7));
    expect(l!.geom.a.xIn).toBeCloseTo(made!.geom.cx);
    expect(l!.geom.b.xIn).toBe(9);
    // The Arc now ends where the fillet touches it, 1.6 from the fillet's center.
    const g = a!.geom;
    const ends = [at(g, g.startRad), at(g, g.endRad)].map((p) => Math.hypot(p.xIn - made!.geom.cx, p.yIn - made!.geom.cy));
    expect(ends.some((d) => Math.abs(d - 0.4) < 1e-6)).toBe(true);
    expectJoins(made!.geom, [P(made!.geom.cx, 5)]);
  });

  it("rounds two Arcs with the fillet between them", () => {
    const doc = sheetWith(arc(P(2, 2), P(4, 2), P(2, 4)), arc(P(7, 2), P(7, 4), P(5, 2)));
    const [a1, a2, made] = shapes(fillet(doc, 1, P(3.4, 3.4), P(5.6, 3.4)));
    expect(made!.geom.cx).toBeCloseTo(4.5);
    expect(made!.geom.cy).toBeGreaterThan(2);
    const g1 = a1!.geom;
    const g2 = a2!.geom;
    const touches = [g1, g2].map((g) => [at(g, g.startRad), at(g, g.endRad)].find((p) => Math.abs(Math.hypot(p.xIn - made!.geom.cx, p.yIn - made!.geom.cy) - 1) < 1e-6)!);
    expectJoins(made!.geom, touches);
  });

  it("at radius 0 stretches the Line and the Arc to meet, adding nothing", () => {
    const doc = sheetWith(line(P(1, 4), P(3.5, 4)), arc(P(6, 4), P(6, 5.5), P(6 + 1.5 * Math.cos((5 * Math.PI) / 6), 4 + 1.5 * Math.sin((5 * Math.PI) / 6))));
    const after = shapes(fillet(doc, 0, P(2, 4), P(6, 5.5)));
    expect(after).toHaveLength(2);
    expect(near(after[0]!.geom.b, P(4.5, 4))).toBe(true);
    const g = after[1]!.geom;
    expect(near(at(g, g.endRad), P(4.5, 4))).toBe(true);
  });
});

describe("Fillet with Circles (Plot)", () => {
  it("rounds a Line into a Circle, leaving the Circle whole", () => {
    const doc = sheetWith(line(P(1, 5), P(9, 5)), circle(P(5, 3), 1));
    const [l, c, made] = shapes(fillet(doc, 0.75, P(8, 5), P(5.9, 3.4)));
    expect(c!.geom).toMatchObject({ kind: "circle", cx: 5, cy: 3, r: 1 });
    expect(made!.geom.cy).toBeCloseTo(4.25);
    expect(Math.hypot(made!.geom.cx - 5, made!.geom.cy - 3)).toBeCloseTo(1.75);
    expect(made!.geom.cx).toBeGreaterThan(5);
    expect(l!.geom.a.xIn).toBeCloseTo(made!.geom.cx);
    expect(l!.geom.b.xIn).toBe(9);
    const touch = P(5 + (made!.geom.cx - 5) / 1.75, 3 + (made!.geom.cy - 3) / 1.75);
    expectJoins(made!.geom, [P(made!.geom.cx, 5), touch]);
  });

  it("rounds two Circles with an arc on the side he clicked", () => {
    const doc = sheetWith(circle(P(3, 4), 1), circle(P(6, 4), 1));
    const [c1, c2, made] = shapes(fillet(doc, 1, P(3.7, 3.3), P(5.3, 3.3)));
    expect(c1!.geom.r).toBe(1);
    expect(c2!.geom.r).toBe(1);
    expect(made!.geom.cx).toBeCloseTo(4.5);
    // Above in Plot's paper (smaller y): the side of his clicks.
    expect(made!.geom.cy).toBeLessThan(4);
  });

  it("puts the arc on the first Shape's Layer, as the Line fillet does", () => {
    const sheet = findSheet(sheetWith(line(P(1, 5), P(9, 5)), circle(P(5, 3), 1)), "B1")!;
    const moved = { ...sheet, shapes: sheet.shapes.map((s) => ({ ...s, layerId: "layer-cameras" })) };
    const next = filletLinesOn(moved, { firstId: sheet.shapes[0]!.id, secondId: sheet.shapes[1]!.id, radiusIn: 0.5, firstAt: P(8, 5), secondAt: P(5.9, 3.4) });
    expect(next.shapes[2]!.layerId).toBe("layer-cameras");
  });

  it("says so when no arc fits, and Chamfer sends him to Fillet", () => {
    const doc = sheetWith(circle(P(3, 4), 1), circle(P(9, 4), 1));
    expect(() => fillet(doc, 0.5, P(4, 4), P(8, 4))).toThrow(/No arc of that radius/);
    const [first, second] = shapes(doc);
    const chamfer: PlotAction = { type: "chamferLines", sheetId: "B1", firstId: first!.id, secondId: second!.id, distanceIn: 0.25 };
    expect(() => applyAction({ document: doc, action: chamfer })).toThrow(/Use Fillet/);
  });
});
