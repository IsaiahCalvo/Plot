import { describe, expect, it } from "vitest";
import { breakShapeOn, divideShapeOn, gapCut } from "../src/document/edit-divide.ts";
import { offsetShapeOn } from "../src/document/edit-offset.ts";
import { ellipseRing, isEllipse } from "../src/document/ellipse.ts";
import { flattenCubics, polylineLength } from "../src/document/ink.ts";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import type { Shape } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";

const oval = (): Sheet => {
  const blank = applyAction({ document: createProject({ name: "Curves" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return findSheet(applyAction({ document: blank, action: { type: "drawCircle", sheetId: "B1", construction: "box", points: [{ xIn: 2, yIn: 2 }, { xIn: 6, yIn: 4 }] } }), "B1")!;
};
const box = (shape: Shape) => {
  if (!isEllipse(shape.geom)) throw new Error("not an ellipse");
  const ring = ellipseRing(shape.geom);
  const xs = ring.map((p) => p.xIn);
  const ys = ring.map((p) => p.yIn);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((n) => Math.round(n * 1000) / 1000);
};
const runOf = (shape: Shape) => (shape.geom.kind === "curve" ? flattenCubics(shape.geom.cubics) : []);

describe("the edit tools on the shape the Circle button draws (KAL-1016)", () => {
  it("offsets an Ellipse out and in by a typed distance", () => {
    const sheet = oval();
    const id = sheet.shapes[0]!.id;
    expect(box(offsetShapeOn(sheet, { shapeId: id, through: { xIn: 8, yIn: 3 }, distanceIn: 0.5 }).made)).toEqual([1.5, 1.5, 6.5, 4.5]);
    expect(box(offsetShapeOn(sheet, { shapeId: id, through: { xIn: 4, yIn: 3 }, distanceIn: 0.5 }).made)).toEqual([2.5, 2.5, 5.5, 3.5]);
  });
  it("runs the copy through the click with no distance typed", () => {
    const sheet = oval();
    expect(box(offsetShapeOn(sheet, { shapeId: sheet.shapes[0]!.id, through: { xIn: 7, yIn: 3 } }).made)).toEqual([1, 1, 7, 5]);
  });
  it("says so when the offset is bigger than the Ellipse, or the click is on it", () => {
    const sheet = oval();
    const id = sheet.shapes[0]!.id;
    expect(() => offsetShapeOn(sheet, { shapeId: id, through: { xIn: 4, yIn: 3 }, distanceIn: 1.2 })).toThrow("bigger than the Ellipse");
    expect(() => offsetShapeOn(sheet, { shapeId: id, through: { xIn: 6, yIn: 3 } })).toThrow("Click off the Ellipse");
  });
  it("divides an Ellipse into equal curves that keep its size", () => {
    const sheet = oval();
    const whole = ellipseRing(sheet.shapes[0]!.geom as never);
    const { made } = divideShapeOn(sheet, { shapeId: sheet.shapes[0]!.id, count: 4 });
    expect(made).toHaveLength(4);
    const total = made.reduce((sum, piece) => sum + polylineLength(runOf(piece)), 0);
    expect(total).toBeCloseTo(polylineLength([...whole, whole[0]!]), 1);
    expect(made.every((piece) => piece.geom.kind === "curve")).toBe(true);
  });
  it("breaks a part out of an Ellipse, and the preview is the part that goes", () => {
    const sheet = oval();
    const shape = sheet.shapes[0]!;
    const top = { xIn: 4, yIn: 2 };
    const right = { xIn: 6, yIn: 3 };
    const { made } = breakShapeOn(sheet, { shapeId: shape.id, mode: "gap", point: right, second: top });
    expect(made).toHaveLength(1);
    // Counterclockwise from the right end to the top goes, as on a Circle.
    expect(runOf(made[0]!).some((p) => p.xIn > 5 && p.yIn < 2.7)).toBe(false);
    const cut = gapCut(shape, right, top)!;
    expect(cut.geom.kind === "polyline" && cut.geom.points.every((p) => p.xIn > 3.9 && p.yIn < 3.1)).toBe(true);
    expect(() => breakShapeOn(sheet, { shapeId: shape.id, mode: "point", point: top })).toThrow("can't break at one point");
  });
});
