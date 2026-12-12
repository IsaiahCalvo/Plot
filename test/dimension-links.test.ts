import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { findDimensionLink } from "../src/document/dimension-links.ts";
import type { DimensionGeom } from "../src/document/dimension.ts";
import { LAYER_DIMENSIONS } from "../src/document/layers.ts";

function sheetWithRect(): PlotDocument {
  const created = applyAction({
    document: createProject({ name: "Woodland Library" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
  return applyAction({
    document: created,
    action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 4 } },
  });
}

function dimensionOf(document: PlotDocument): { id: string; geom: DimensionGeom } {
  const shape = findSheet(document, "B1")?.shapes.find((item) => item.geom.kind === "dimension");
  if (!shape || shape.geom.kind !== "dimension") {
    throw new Error("No Dimension on the Sheet");
  }
  return { id: shape.id, geom: shape.geom };
}

function dimensioned(): PlotDocument {
  const document = sheetWithRect();
  const sheet = findSheet(document, "B1")!;
  const a = { xIn: 2, yIn: 2 };
  const b = { xIn: 6, yIn: 2 };
  return applyAction({
    document,
    action: {
      type: "drawDimension",
      sheetId: "B1",
      a,
      b,
      angleRad: 0,
      offsetIn: -0.5,
      aLink: findDimensionLink(sheet, [], a),
      bLink: findDimensionLink(sheet, [], b),
    },
  });
}

describe("associative Dimensions", () => {
  it("ties each end to the corner it snapped to, on the Dimensions layer", () => {
    const { geom } = dimensionOf(dimensioned());
    expect(geom.aLink).toMatchObject({ kind: "vertex", index: 0 });
    expect(geom.bLink).toMatchObject({ kind: "vertex", index: 1 });
    const shape = findSheet(dimensioned(), "B1")!.shapes.at(-1)!;
    expect(shape.layerId).toBe(LAYER_DIMENSIONS);
  });

  it("follows the Shape when it moves", () => {
    const document = dimensioned();
    const rect = findSheet(document, "B1")!.shapes[0]!;
    const moved = applyAction({ document, action: { type: "moveShapes", sheetId: "B1", shapeIds: [rect.id], dxIn: 1, dyIn: 0.5 } });
    const { geom } = dimensionOf(moved);
    expect(geom.a).toEqual({ xIn: 3, yIn: 2.5 });
    expect(geom.b).toEqual({ xIn: 7, yIn: 2.5 });
    expect(geom.offsetIn).toBeCloseTo(-0.5);
  });

  it("follows a stretch of the Shape and keeps measuring the new length", () => {
    const document = dimensioned();
    const rect = findSheet(document, "B1")!.shapes[0]!;
    const stretched = applyAction({
      document,
      action: { type: "resizeShape", sheetId: "B1", shapeId: rect.id, box: { xIn: 2, yIn: 2, widthIn: 6, heightIn: 2 } },
    });
    expect(dimensionOf(stretched).geom.b.xIn).toBeCloseTo(8);
  });

  it("keeps a chain's line where it was when only one end follows its Shape", () => {
    const document = sheetWithRect();
    const sheet = findSheet(document, "B1")!;
    const a = { xIn: 6, yIn: 2 };
    const placed = applyAction({
      document,
      action: { type: "drawDimension", sheetId: "B1", a, b: { xIn: 9, yIn: 2 }, angleRad: 0, offsetIn: -0.5, aLink: findDimensionLink(sheet, [], a) },
    });
    const rect = findSheet(placed, "B1")!.shapes[0]!;
    const moved = applyAction({ document: placed, action: { type: "moveShapes", sheetId: "B1", shapeIds: [rect.id], dxIn: 0.5, dyIn: 1 } });
    const { geom } = dimensionOf(moved);
    expect(geom.a).toEqual({ xIn: 6.5, yIn: 3 });
    expect(geom.a.yIn + geom.offsetIn).toBeCloseTo(1.5);
  });

  it("turns a drag of the tied Dimension alone into a slide of its line", () => {
    const document = dimensioned();
    const { id } = dimensionOf(document);
    const dragged = applyAction({ document, action: { type: "moveShapes", sheetId: "B1", shapeIds: [id], dxIn: 3, dyIn: -0.25 } });
    const { geom } = dimensionOf(dragged);
    expect(geom.a).toEqual({ xIn: 2, yIn: 2 });
    expect(geom.offsetIn).toBeCloseTo(-0.75);
  });

  it("lets go when its Shape is deleted, and a Copy lets go of the ties", () => {
    const document = dimensioned();
    const rect = findSheet(document, "B1")!.shapes[0]!;
    const picked = applyAction({ document, action: { type: "selectItems", sheetId: "B1", items: [{ kind: "shape", id: rect.id }] } });
    const gone = applyAction({ document: picked, action: { type: "deleteSelection" } });
    expect(dimensionOf(gone).geom.aLink).toBeNull();
    expect(dimensionOf(gone).geom.a).toEqual({ xIn: 2, yIn: 2 });
    const { id } = dimensionOf(document);
    const copied = applyAction({ document, action: { type: "copyShape", sheetId: "B1", shapeId: id, dxIn: 0, dyIn: 1 } });
    const copy = findSheet(copied, "B1")!.shapes.at(-1)!;
    expect(copy.geom.kind === "dimension" && copy.geom.aLink).toBeNull();
  });

  it("restyles, unlinks, and survives a save and reopen", () => {
    const document = dimensioned();
    const { id } = dimensionOf(document);
    const styled = applyAction({
      document,
      action: { type: "setDimensionStyle", sheetId: "B1", shapeIds: [id], style: { textPt: 12, ends: "tick", offsetIn: 1 } },
    });
    expect(dimensionOf(styled).geom).toMatchObject({ textPt: 12, ends: "tick", offsetIn: 1 });
    const reopened = parsePlot(serializePlot(styled));
    expect(dimensionOf(reopened).geom).toEqual(dimensionOf(styled).geom);
    const loose = applyAction({ document: reopened, action: { type: "unlinkDimension", sheetId: "B1", shapeId: id } });
    expect(dimensionOf(loose).geom.bLink).toBeNull();
  });

  it("refuses a Dimension with both ends on one point", () => {
    const document = sheetWithRect();
    expect(() =>
      applyAction({ document, action: { type: "drawDimension", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 1, yIn: 1 }, angleRad: null } }),
    ).toThrow("two different points");
  });
});
