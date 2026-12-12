import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { filletLinesOn } from "../src/document/fillet.ts";

/**
 * Control sweep 5: Fillet and Chamfer as an AutoCAD user works them. Plot kept
 * the longer part of each Line whatever he clicked, refused radius 0 (a typed 0
 * even drew the 0.25 default), and put the arc on the Shapes Layer.
 */

function sheetWith(...actions: PlotAction[]) {
  let document = applyAction({ document: createProject({ name: "Sweep Five" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const action of actions) document = applyAction({ document, action });
  return document;
}

type Ends = { geom: { a: { xIn: number; yIn: number }; b: { xIn: number; yIn: number } } };

// Two Lines crossing at (4, 2): the left part of the first is the short one.
const crossing = () =>
  sheetWith(
    { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 2 }, b: { xIn: 8, yIn: 2 } },
    { type: "drawLine", sheetId: "B1", a: { xIn: 4, yIn: 1 }, b: { xIn: 4, yIn: 6 } },
  );
const ids = (doc: ReturnType<typeof sheetWith>) => findSheet(doc, "B1")!.shapes.map((s) => s.id);

describe("Fillet and Chamfer, AutoCAD's way", () => {
  it("keeps the part of each Line he clicked, even the short one", () => {
    const doc = crossing();
    const [firstId, secondId] = ids(doc);
    const next = applyAction({ document: doc, action: { type: "filletLines", sheetId: "B1", firstId: firstId!, secondId: secondId!, radiusIn: 0.25, firstAt: { xIn: 3.3, yIn: 2 }, secondAt: { xIn: 4, yIn: 5 } } });
    const [first, second] = findSheet(next, "B1")!.shapes as unknown as Ends[];
    expect(Math.max(first!.geom.a.xIn, first!.geom.b.xIn)).toBeCloseTo(3.75);
    expect(Math.min(first!.geom.a.xIn, first!.geom.b.xIn)).toBeCloseTo(3);
    expect(Math.min(second!.geom.a.yIn, second!.geom.b.yIn)).toBeCloseTo(2.25);
  });

  it("with no click, keeps the longer part as before", () => {
    const doc = crossing();
    const [firstId, secondId] = ids(doc);
    const next = applyAction({ document: doc, action: { type: "chamferLines", sheetId: "B1", firstId: firstId!, secondId: secondId!, distanceIn: 0.25 } });
    const [first] = findSheet(next, "B1")!.shapes as unknown as Ends[];
    expect(Math.max(first!.geom.a.xIn, first!.geom.b.xIn)).toBeCloseTo(8);
  });

  it("makes a sharp corner at radius 0, stretching short Lines to meet", () => {
    const doc = sheetWith(
      { type: "drawLine", sheetId: "B1", a: { xIn: 1, yIn: 2 }, b: { xIn: 3, yIn: 2 } },
      { type: "drawLine", sheetId: "B1", a: { xIn: 4, yIn: 3 }, b: { xIn: 4, yIn: 6 } },
    );
    const [firstId, secondId] = ids(doc);
    const actions: PlotAction[] = [
      { type: "filletLines", sheetId: "B1", firstId: firstId!, secondId: secondId!, radiusIn: 0 },
      { type: "chamferLines", sheetId: "B1", firstId: firstId!, secondId: secondId!, distanceIn: 0 },
    ];
    for (const action of actions) {
      const shapes = findSheet(applyAction({ document: doc, action }), "B1")!.shapes;
      expect(shapes).toHaveLength(2);
      expect(shapes[0]!.geom).toMatchObject({ a: { xIn: 1, yIn: 2 }, b: { xIn: 4, yIn: 2 } });
      expect(shapes[1]!.geom).toMatchObject({ a: { xIn: 4, yIn: 2 }, b: { xIn: 4, yIn: 6 } });
    }
  });

  it("puts the arc on the Lines' Layer", () => {
    const sheet = findSheet(crossing(), "B1")!;
    const moved = { ...sheet, shapes: sheet.shapes.map((s) => ({ ...s, layerId: "layer-cameras" })) };
    const next = filletLinesOn(moved, { firstId: sheet.shapes[0]!.id, secondId: sheet.shapes[1]!.id, radiusIn: 0.25 });
    expect(next.shapes[2]!.layerId).toBe("layer-cameras");
  });
});
