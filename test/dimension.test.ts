import { describe, expect, it } from "vitest";
import {
  dimensionEndMarks,
  dimensionLayout,
  linearAngleForCursor,
  mapDimension,
  offsetForCursor,
  type DimensionGeom,
} from "../src/document/dimension.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";
import {
  decimalFractions,
  formatArea,
  formatDimensionLength,
  formatFeetInchesFraction,
  polygonAreaIn2,
  polygonCentroid,
  runLengthIn,
} from "../src/document/dimension-format.ts";

function dim(partial: Partial<DimensionGeom> = {}): DimensionGeom {
  return {
    kind: "dimension",
    a: { xIn: 1, yIn: 1 },
    b: { xIn: 5, yIn: 1 },
    angleRad: null,
    offsetIn: -0.5,
    textPt: 8,
    ends: "arrow",
    roundIn: 1 / 8,
    aLink: null,
    bLink: null,
    ...partial,
  };
}

describe("feet and inches", () => {
  it("says a length the way a tape does", () => {
    expect(formatFeetInchesFraction(78.75)).toBe(`6'-6 3/4"`);
    expect(formatFeetInchesFraction(144)).toBe(`12'-0"`);
    expect(formatFeetInchesFraction(0.5)).toBe(`0'-0 1/2"`);
    expect(formatFeetInchesFraction(84.875)).toBe(`7'-0 7/8"`);
    expect(formatFeetInchesFraction(11.9999)).toBe(`1'-0"`);
  });

  it("rounds to the step and reduces the fraction", () => {
    expect(formatFeetInchesFraction(30.06, 1 / 16)).toBe(`2'-6 1/16"`);
    expect(formatFeetInchesFraction(30.06, 1 / 8)).toBe(`2'-6"`);
    expect(formatFeetInchesFraction(30.3, 1 / 4)).toBe(`2'-6 1/4"`);
    expect(formatFeetInchesFraction(30.6, 1)).toBe(`2'-7"`);
  });

  it("reads its own fractions back when he types them", () => {
    expect(decimalFractions(`6'-6 3/4"`)).toBe(`6'-6.75"`);
    expect(decimalFractions(`0'-1/2"`)).toBe(`0'-0.5"`);
    expect(decimalFractions(`3-1/2`)).toBe(`3.5`);
    const quarter = 0.25 / 12;
    expect(parseTypedLength(decimalFractions(formatFeetInchesFraction(78.75)), quarter)).toBeCloseTo(78.75 * quarter);
  });

  it("reads through the Drawing Scale, and says paper inches with none", () => {
    // 1/4" = 1'-0": a quarter inch of paper is a foot.
    const quarter = 0.25 / 12;
    expect(formatDimensionLength(1.625, quarter)).toBe(`6'-6"`);
    expect(formatDimensionLength(1.640625, quarter)).toBe(`6'-6 3/4"`);
    expect(formatDimensionLength(1.64, null)).toBe(`1.64"`);
  });
});

describe("dimension layout", () => {
  it("measures the horizontal run and lifts the line by the offset", () => {
    const layout = dimensionLayout(dim());
    expect(layout.lengthIn).toBeCloseTo(4);
    expect(layout.lineA).toEqual({ xIn: 1, yIn: 0.5 });
    expect(layout.lineB.yIn).toBeCloseTo(0.5);
    expect(layout.textDeg).toBeCloseTo(0);
    expect(layout.textAt.yIn).toBeLessThan(0.5);
    expect(layout.extA?.[0].yIn).toBeCloseTo(1 - 1 / 16);
    expect(layout.extA?.[1].yIn).toBeCloseTo(0.5 - 3 / 32);
  });

  it("measures only the horizontal part when the line is held horizontal", () => {
    const layout = dimensionLayout(dim({ b: { xIn: 4, yIn: 3 }, angleRad: 0, offsetIn: 3 }));
    expect(layout.lengthIn).toBeCloseTo(3);
    expect(layout.lineA.yIn).toBeCloseTo(4);
    expect(layout.lineB).toEqual({ xIn: 4, yIn: 4 });
  });

  it("measures the true length when aligned, and reads a vertical run bottom to top", () => {
    expect(dimensionLayout(dim({ b: { xIn: 4, yIn: 5 } })).lengthIn).toBeCloseTo(5);
    const up = dimensionLayout(dim({ a: { xIn: 2, yIn: 1 }, b: { xIn: 2, yIn: 4 } }));
    expect(up.textDeg).toBeCloseTo(-90);
    expect(up.lengthIn).toBeCloseTo(3);
  });

  it("points arrows out to the extension lines and ticks across them", () => {
    const layout = dimensionLayout(dim());
    const [left, right] = dimensionEndMarks(layout, "arrow");
    expect(left?.kind).toBe("arrow");
    if (left?.kind === "arrow" && right?.kind === "arrow") {
      expect(left.points[0]).toEqual(layout.lineA);
      expect(left.points[1].xIn).toBeGreaterThan(layout.lineA.xIn);
      expect(right.points[1].xIn).toBeLessThan(layout.lineB.xIn);
    }
    expect(dimensionEndMarks(layout, "tick")[0]?.kind).toBe("tick");
    expect(dimensionEndMarks(layout, "dot")[1]?.kind).toBe("dot");
  });

  it("places the line where the cursor is, and picks horizontal or vertical like DIMLINEAR", () => {
    const a = { xIn: 1, yIn: 1 };
    const b = { xIn: 5, yIn: 3 };
    expect(linearAngleForCursor(a, b, { xIn: 3, yIn: 0 })).toBe(0);
    expect(linearAngleForCursor(a, b, { xIn: 7, yIn: 2 })).toBeCloseTo(Math.PI / 2);
    expect(offsetForCursor(a, b, 0, { xIn: 3, yIn: 0.25 })).toBeCloseTo(-0.75);
  });

  it("keeps its line through a move and a quarter turn", () => {
    const moved = mapDimension(dim(), (p) => ({ xIn: p.xIn + 2, yIn: p.yIn + 1 }));
    expect(dimensionLayout(moved).lineA).toEqual({ xIn: 3, yIn: 1.5 });
    const turned = mapDimension(dim({ angleRad: 0 }), (p) => ({ xIn: -p.yIn, yIn: p.xIn }));
    const layout = dimensionLayout(turned);
    expect(layout.lengthIn).toBeCloseTo(4);
    expect(layout.lineA.xIn).toBeCloseTo(-0.5);
  });
});

describe("measure", () => {
  it("adds up a run and finds an outline's area and middle", () => {
    expect(runLengthIn([{ xIn: 0, yIn: 0 }, { xIn: 3, yIn: 4 }, { xIn: 3, yIn: 6 }])).toBeCloseTo(7);
    const square = [{ xIn: 0, yIn: 0 }, { xIn: 2, yIn: 0 }, { xIn: 2, yIn: 2 }, { xIn: 0, yIn: 2 }];
    expect(polygonAreaIn2(square)).toBeCloseTo(4);
    expect(polygonCentroid(square)).toEqual({ xIn: 1, yIn: 1 });
  });

  it("says an area in square feet through the scale", () => {
    const eighth = 0.125 / 12;
    // 2.5 in x 2.5 in of paper at 1/8" = 1'-0" is 20 ft x 20 ft.
    expect(formatArea(6.25, eighth)).toBe("400 sq ft");
    expect(formatArea(0.5 * 0.125 * 0.125 * 9, eighth)).toBe("4.5 sq ft");
    expect(formatArea(6.25, null)).toBe("6.25 sq in");
  });
});
