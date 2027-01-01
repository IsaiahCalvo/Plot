import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { offsetShapeOn } from "../src/document/edit-offset.ts";

/**
 * Control sweep 5: the modify tools used the way an AutoCAD user would, on a
 * real drawing. Offset said "Click a Line" on anything else; AutoCAD offsets a
 * Polyline, a Rectangle, a Circle and an Arc, and the copy keeps its Layer.
 */

function sheetWith(...actions: PlotAction[]) {
  let document = applyAction({ document: createProject({ name: "Sweep Five" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const action of actions) document = applyAction({ document, action });
  return document;
}

const offset = (document: ReturnType<typeof sheetWith>, through: { xIn: number; yIn: number }, distanceIn?: number) => {
  const sheet = findSheet(document, "B1")!;
  const shapeId = sheet.shapes[0]!.id;
  const next = applyAction({ document, action: { type: "offsetLine", sheetId: "B1", shapeId, through, ...(distanceIn ? { distanceIn } : {}) } });
  return findSheet(next, "B1")!.shapes;
};

describe("Offset, AutoCAD's way", () => {
  it("offsets a Line by a typed distance on the clicked side, however far the click is", () => {
    const doc = sheetWith({ type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } });
    const shapes = offset(doc, { xIn: 4, yIn: 5 }, 0.5);
    expect(shapes[1]!.geom).toMatchObject({ kind: "line", a: { xIn: 2, yIn: 2.5 }, b: { xIn: 6, yIn: 2.5 } });
    expect(offset(doc, { xIn: 4, yIn: 1 }, 0.5)[1]!.geom).toMatchObject({ a: { yIn: 1.5 } });
  });

  it("grows a Rectangle outward, or shrinks it with a click inside", () => {
    const doc = sheetWith({ type: "drawRectangle", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 5 } });
    expect(offset(doc, { xIn: 7, yIn: 3 }, 0.5)[1]!.geom).toMatchObject({ kind: "rectangle", a: { xIn: 1.5, yIn: 1.5 }, b: { xIn: 6.5, yIn: 5.5 } });
    expect(offset(doc, { xIn: 3, yIn: 3 }, 0.5)[1]!.geom).toMatchObject({ a: { xIn: 2.5, yIn: 2.5 }, b: { xIn: 5.5, yIn: 4.5 } });
    expect(() => offset(doc, { xIn: 3, yIn: 3 }, 2)).toThrow("bigger than the Rectangle");
  });

  it("offsets a Circle and an Arc by radius, through the click when nothing is typed", () => {
    const doc = sheetWith({ type: "drawCircle", sheetId: "B1", construction: "radius", points: [{ xIn: 5, yIn: 5 }, { xIn: 7, yIn: 5 }] });
    expect(offset(doc, { xIn: 8, yIn: 5 })[1]!.geom).toMatchObject({ kind: "circle", cx: 5, cy: 5, r: 3 });
    expect(offset(doc, { xIn: 5.5, yIn: 5 }, 0.25)[1]!.geom).toMatchObject({ r: 1.75 });
  });

  it("offsets a closed Polyline all round, its corners mitered", () => {
    const square = [{ xIn: 2, yIn: 2 }, { xIn: 6, yIn: 2 }, { xIn: 6, yIn: 6 }, { xIn: 2, yIn: 6 }];
    const doc = sheetWith({ type: "drawPolyline", sheetId: "B1", points: [...square, square[0]!] });
    const out = offset(doc, { xIn: 4, yIn: 7 }, 1)[1]!.geom as unknown as { points: { xIn: number; yIn: number }[] };
    const xs = out.points.map((p) => Math.round(p.xIn * 100) / 100);
    const ys = out.points.map((p) => Math.round(p.yIn * 100) / 100);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([1, 7, 1, 7]);
  });

  it("keeps the copy on the original's Layer, with its line", () => {
    const doc = sheetWith({ type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } });
    const sheet = findSheet(doc, "B1")!;
    const moved = { ...sheet, shapes: [{ ...sheet.shapes[0]!, layerId: "layer-cameras" }] };
    const { made } = offsetShapeOn(moved, { shapeId: sheet.shapes[0]!.id, through: { xIn: 4, yIn: 3 } });
    expect(made.layerId).toBe("layer-cameras");
    expect(made.stroke).toEqual(sheet.shapes[0]!.stroke);
  });
});
