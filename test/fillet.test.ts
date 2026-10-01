import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { chamferCorner, filletCorner } from "../src/document/fillet.ts";

function withSheet() {
  return applyAction({
    document: createProject({ name: "Plot Test" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
}

describe("fillet and chamfer", () => {
  it("rounds a right angle back by the radius", () => {
    const cut = filletCorner(
      { a: { xIn: 0, yIn: 0 }, b: { xIn: 2, yIn: 0 } },
      { a: { xIn: 0, yIn: 0 }, b: { xIn: 0, yIn: 2 } },
      0.5,
    );
    expect(cut.arc?.r).toBeCloseTo(0.5);
    expect(cut.arc?.cx).toBeCloseTo(0.5);
    expect(cut.arc?.cy).toBeCloseTo(0.5);
    expect(Math.hypot(cut.arc!.cx, cut.arc!.cy)).toBeCloseTo(0.5 * Math.SQRT2);
    const ends = [cut.first.a, cut.first.b, cut.second.a, cut.second.b];
    expect(ends.some((point) => Math.abs(point.xIn - 0.5) < 1e-6 && Math.abs(point.yIn) < 1e-6)).toBe(true);
    expect(ends.some((point) => Math.abs(point.yIn - 0.5) < 1e-6 && Math.abs(point.xIn) < 1e-6)).toBe(true);
  });

  it("cuts equal legs and bridges them", () => {
    const cut = chamferCorner(
      { a: { xIn: 2, yIn: 2 }, b: { xIn: 5, yIn: 2 } },
      { a: { xIn: 2, yIn: 2 }, b: { xIn: 2, yIn: 5 } },
      0.5,
    );
    expect(cut.bridge?.a).toEqual({ xIn: 2.5, yIn: 2 });
    expect(cut.bridge?.b).toEqual({ xIn: 2, yIn: 2.5 });
  });

  it("fillets two lines on a sheet into an arc", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 5, yIn: 2 } },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 2, yIn: 5 } },
    });
    const lines = findSheet(document, "B1")?.shapes ?? [];
    document = applyAction({
      document,
      action: { type: "filletLines", sheetId: "B1", firstId: lines[0]!.id, secondId: lines[1]!.id, radiusIn: 0.5 },
    });
    const shapes = findSheet(document, "B1")?.shapes ?? [];
    expect(shapes).toHaveLength(3);
    expect(shapes[2]?.geom.kind).toBe("arc");
    if (shapes[2]?.geom.kind === "arc") {
      expect(shapes[2].geom.r).toBeCloseTo(0.5);
      expect(shapes[2].geom.cx).toBeCloseTo(2.5);
      expect(shapes[2].geom.cy).toBeCloseTo(2.5);
    }
  });

  it("turns a rectangle about a picked center, positive up the page", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 6, yIn: 4 }, b: { xIn: 8, yIn: 6 } },
    });
    const shape = findSheet(document, "B1")?.shapes[0];
    document = applyAction({
      document,
      action: {
        type: "rotateShape",
        sheetId: "B1",
        shapeId: shape!.id,
        deg: -90,
        center: { xIn: 6, yIn: 4 },
      },
    });
    const turned = findSheet(document, "B1")?.shapes[0];
    expect(turned?.geom.kind).toBe("polyline");
    if (turned?.geom.kind === "polyline") {
      expect(turned.geom.points.some((point) => Math.abs(point.xIn - 6) < 1e-6 && Math.abs(point.yIn - 2) < 1e-6)).toBe(true);
    }
  });

  it("copies, scales, and mirrors a line", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
    });
    const line = findSheet(document, "B1")?.shapes[0];
    document = applyAction({
      document,
      action: { type: "copyShape", sheetId: "B1", shapeId: line!.id, dxIn: 0, dyIn: 3 },
    });
    expect(findSheet(document, "B1")?.shapes).toHaveLength(2);
    document = applyAction({
      document,
      action: { type: "scaleShape", sheetId: "B1", shapeId: line!.id, ratio: 2, origin: { xIn: 2, yIn: 2 } },
    });
    const scaled = findSheet(document, "B1")?.shapes[0];
    if (scaled?.geom.kind === "line") {
      expect(scaled.geom.b.xIn).toBeCloseTo(10);
      expect(scaled.geom.a.xIn).toBeCloseTo(2);
    }
    document = applyAction({
      document,
      action: {
        type: "mirrorShape",
        sheetId: "B1",
        shapeId: line!.id,
        a: { xIn: 11, yIn: 2 },
        b: { xIn: 11, yIn: 6 },
      },
    });
    const mirrored = findSheet(document, "B1")?.shapes[0];
    if (mirrored?.geom.kind === "line") {
      expect(mirrored.geom.b.xIn).toBeCloseTo(12);
      expect(mirrored.geom.b.yIn).toBeCloseTo(2);
    }
  });

  it("arrays a line into three copies along a step", () => {
    let document = withSheet();
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 2 } },
    });
    const line = findSheet(document, "B1")?.shapes[0];
    document = applyAction({
      document,
      action: { type: "arrayShape", sheetId: "B1", shapeId: line!.id, dxIn: 3, dyIn: 0, count: 3 },
    });
    const lines = findSheet(document, "B1")?.shapes ?? [];
    expect(lines).toHaveLength(3);
    const starts = lines.map((shape) => (shape.geom.kind === "line" ? shape.geom.a.xIn : 0));
    expect(starts).toEqual([2, 5, 8]);
  });
});
