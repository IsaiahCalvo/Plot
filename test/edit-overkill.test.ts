import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { OVERKILL_DEFAULTS, overkillOn, type OverkillOptions } from "../src/document/edit-overkill.ts";
import type { Shape } from "../src/document/shapes.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function blank(): Doc {
  return applyAction({ document: createProject({ name: "Overkill Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
}
function run(document: Doc, ...actions: PlotAction[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
const line = (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): PlotAction => ({ type: "drawLine", sheetId: "B1", a, b });
function shapes(document: Doc): Shape[] {
  return [...findSheet(document, "B1")!.shapes];
}
function kill(document: Doc, options: Partial<OverkillOptions> = {}) {
  const sheet = findSheet(document, "B1")!;
  return overkillOn(sheet, sheet.shapes.map((s) => s.id), { ...OVERKILL_DEFAULTS, ...options });
}

describe("Overkill", () => {
  it("deletes duplicate copies, a Line drawn either way round, and keeps the first", () => {
    const doc = run(blank(), line(P(1, 1), P(5, 1)), line(P(5, 1), P(1, 1)), line(P(1, 1), P(5, 1)));
    const first = shapes(doc)[0]!.id;
    const out = kill(doc);
    expect(out.deleted).toBe(2);
    expect(out.sheet.shapes.map((s) => s.id)).toEqual([first]);
  });

  it("leaves copies that differ in a property, unless that property is ignored", () => {
    const doc = run(blank(), line(P(1, 1), P(5, 1)), { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(5, 1), stroke: { color: "#ff0000" } });
    expect(kill(doc).deleted).toBe(0);
    expect(kill(doc, { ignore: ["color"] }).deleted).toBe(1);
  });

  it("combines Lines that partly overlap at the same angle, and deletes one inside another", () => {
    const doc = run(blank(), line(P(0, 2), P(4, 2)), line(P(3, 2), P(8, 2)), line(P(5, 2), P(6, 2)));
    const out = kill(doc);
    expect(out.sheet.shapes).toHaveLength(1);
    const g = out.sheet.shapes[0]!.geom;
    if (g.kind !== "line") throw new Error("a Line");
    expect(Math.min(g.a.xIn, g.b.xIn)).toBeCloseTo(0);
    expect(Math.max(g.a.xIn, g.b.xIn)).toBeCloseTo(8);
  });

  it("joins Lines end to end only when asked", () => {
    const doc = run(blank(), line(P(0, 2), P(4, 2)), line(P(4, 2), P(8, 2)));
    expect(kill(doc).sheet.shapes).toHaveLength(2);
    expect(kill(doc, { endToEnd: true }).sheet.shapes).toHaveLength(1);
  });

  it("keeps partial overlaps apart when Combine partial is off, still deleting what is inside", () => {
    const doc = run(blank(), line(P(0, 2), P(4, 2)), line(P(3, 2), P(8, 2)), line(P(1, 2), P(2, 2)));
    const out = kill(doc, { partial: false });
    expect(out.sheet.shapes).toHaveLength(2);
  });

  it("deletes an Arc over a Circle, and a Line on a Polyline's side", () => {
    const doc = run(
      blank(),
      { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(5, 5), P(6, 5)] },
      { type: "drawRectangle", sheetId: "B1", a: P(10, 10), b: P(14, 12) },
      line(P(11, 10), P(13, 10)),
    );
    const circle = shapes(doc)[0]!;
    if (circle.geom.kind !== "circle") throw new Error("a Circle");
    const withArc = { ...findSheet(doc, "B1")!, shapes: [...shapes(doc), { ...circle, id: "arc1", geom: { kind: "arc" as const, cx: 5, cy: 5, r: 1, startRad: 0, endRad: 1, construction: "cse" as const } }] };
    const out = overkillOn(withArc, withArc.shapes.map((s) => s.id), OVERKILL_DEFAULTS);
    expect(out.deleted).toBe(2);
    expect(out.sheet.shapes.map((s) => s.geom.kind).sort()).toEqual(["circle", "rectangle"]);
  });

  it("takes duplicate vertices out of a Polyline", () => {
    const doc = run(blank(), { type: "drawPolyline", sheetId: "B1", points: [P(0, 0), P(2, 0), P(2, 3)] });
    const sheet = findSheet(doc, "B1")!;
    const poly = sheet.shapes[0]!;
    if (poly.geom.kind !== "polyline") throw new Error("a Polyline");
    const doubled = { ...sheet, shapes: [{ ...poly, geom: { ...poly.geom, points: [P(0, 0), P(2, 0), P(2, 0), P(2, 3)] } }] };
    const g = overkillOn(doubled, [poly.id], OVERKILL_DEFAULTS).sheet.shapes[0]!.geom;
    expect(g.kind === "polyline" && g.points.length).toBe(3);
  });

  it("runs as one undo step through the edit verb", () => {
    const doc = run(blank(), line(P(1, 1), P(5, 1)), line(P(1, 1), P(5, 1)));
    const items = shapes(doc).map((s) => ({ kind: "shape" as const, id: s.id }));
    const out = run(doc, { type: "editVerb", sheetId: "B1", edit: { verb: "overkill", items, options: OVERKILL_DEFAULTS } });
    expect(shapes(out)).toHaveLength(1);
  });
});
