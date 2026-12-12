import { describe, expect, it } from "vitest";
import { dimensionOutline, isUnknownDimension, mapDimension, parseDimensionGeom, type DimensionGeom } from "../src/document/dimension.ts";
import { angleFromLines, angleSpan, dimensionAngleDeg, dimensionFigure, dimensionLabel, formatAngleDeg } from "../src/document/dimension-figure.ts";

const base = { kind: "dimension" as const, angleRad: null, offsetIn: 0, textPt: 8, ends: "arrow" as const, roundIn: 1 / 8, aLink: null, bLink: null };

function angle(at: { xIn: number; yIn: number }, more: Partial<DimensionGeom> = {}): DimensionGeom {
  return { ...base, measure: "angle", vertex: { xIn: 0, yIn: 0 }, a: { xIn: 2, yIn: 0 }, b: { xIn: 0, yIn: 2 }, at, ...more };
}

function radial(measure: "radius" | "diameter", more: Partial<DimensionGeom> = {}): DimensionGeom {
  return { ...base, measure, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, at: { xIn: 3, yIn: 1 }, ...more };
}

describe("angle between two lines", () => {
  it("measures the corner the arc sits in", () => {
    expect(dimensionAngleDeg(angle({ xIn: 1, yIn: 1 }))).toBeCloseTo(90);
    // An arc placed outside the two rays measures the angle outside them.
    expect(dimensionAngleDeg(angle({ xIn: -1, yIn: -1 }))).toBeCloseTo(270);
  });

  it("picks the quadrant of two crossing lines from where the arc goes", () => {
    const l1 = { a: { xIn: -2, yIn: 0 }, b: { xIn: 2, yIn: 0 } };
    const l2 = { a: { xIn: -2, yIn: -2 }, b: { xIn: 2, yIn: 2 } };
    const inside = angleFromLines(l1, l2, { xIn: 1, yIn: 0.3 })!;
    expect(inside.vertex.xIn).toBeCloseTo(0);
    const deg = (got: typeof inside, at: { xIn: number; yIn: number }) => (angleSpan(got.vertex, got.a, got.b, at).sweepRad * 180) / Math.PI;
    expect(deg(inside, { xIn: 1, yIn: 0.3 })).toBeCloseTo(45);
    const other = angleFromLines(l1, l2, { xIn: -1, yIn: 0.3 })!;
    expect(deg(other, { xIn: -1, yIn: 0.3 })).toBeCloseTo(135);
    // Each leg point is the line's far end on that side, where its extension line starts.
    expect(inside.a).toEqual({ xIn: 2, yIn: 0 });
    expect(inside.b.xIn).toBeCloseTo(2);
  });

  it("gives nothing for parallel lines", () => {
    expect(angleFromLines({ a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 0 } }, { a: { xIn: 0, yIn: 1 }, b: { xIn: 1, yIn: 1 } }, { xIn: 0, yIn: 0.5 })).toBeNull();
  });

  it("says degrees rounded to the style's step", () => {
    expect(formatAngleDeg(44.6)).toBe("45°");
    expect(formatAngleDeg(22.47, 0.5)).toBe("22.5°");
    expect(formatAngleDeg(30.04, 0.1)).toBe("30°");
    expect(dimensionLabel(angle({ xIn: 1, yIn: 1 }, { words: "<> TYP." }), null)).toBe("90° TYP.");
  });

  it("draws one arc and extension lines past the drawn legs", () => {
    const fig = dimensionFigure(angle({ xIn: 3, yIn: 3 }), "90°");
    expect(fig.arcs).toHaveLength(1);
    expect(fig.arcs[0]!.r).toBeCloseTo(Math.hypot(3, 3));
    expect(fig.ext).toHaveLength(2);
    expect(fig.marks).toHaveLength(2);
    // Arc inside the legs: no extension lines.
    expect(dimensionFigure(angle({ xIn: 1, yIn: 1 }), "90°").ext).toHaveLength(0);
  });
});

describe("radius and diameter", () => {
  it("states R and Ø with the scaled length", () => {
    // 1/48 scale: one paper inch is 4 feet.
    expect(dimensionLabel(radial("radius"), 1 / 48)).toBe(`R 4'-0"`);
    expect(dimensionLabel(radial("diameter"), 1 / 48)).toBe(`Ø 8'-0"`);
    expect(dimensionLabel(radial("diameter", { words: "<> TYP." }), 1 / 48)).toBe(`Ø 8'-0" TYP.`);
    expect(dimensionLabel(radial("radius"), null)).toBe(`R 1.00"`);
  });

  it("runs a leader out to words placed outside the circle", () => {
    const fig = dimensionFigure(radial("radius"), "R 4'-0\"");
    expect(fig.lines).toEqual([[{ xIn: 2, yIn: 1 }, { xIn: 3, yIn: 1 }]]);
    expect(fig.textAt.xIn).toBeGreaterThan(3);
    const inside = dimensionFigure(radial("radius", { at: { xIn: 1.5, yIn: 1 } }), "R");
    expect(inside.lines[0]).toEqual([{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 1 }]);
  });

  it("spans the circle for a diameter", () => {
    const fig = dimensionFigure(radial("diameter"), "Ø");
    expect(fig.lines[0]).toEqual([{ xIn: 0, yIn: 1 }, { xIn: 2, yIn: 1 }]);
    expect(fig.marks).toHaveLength(2);
  });
});

describe("saving and moving", () => {
  it("reads back what it saved, and an old Dimension stays a length", () => {
    const geom = angle({ xIn: 1, yIn: 1 }, { roundDeg: 0.5, words: "<> TYP." });
    expect(parseDimensionGeom(JSON.parse(JSON.stringify(geom)))).toEqual(geom);
    const r = radial("diameter");
    expect(parseDimensionGeom(JSON.parse(JSON.stringify(r)))).toEqual(r);
    const old = parseDimensionGeom({ kind: "dimension", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 0 }, angleRad: null, offsetIn: 0.3 });
    expect(old.measure).toBeUndefined();
    expect("vertex" in old).toBe(false);
  });

  it("leaves out a kind this Plot does not know", () => {
    expect(isUnknownDimension({ id: "x", geom: { kind: "dimension", measure: "arclength" } })).toBe(true);
    expect(isUnknownDimension({ id: "x", geom: { kind: "dimension", measure: "angle" } })).toBe(false);
    expect(isUnknownDimension({ id: "x", geom: { kind: "dimension" } })).toBe(false);
  });

  it("refuses an angle with no corner", () => {
    expect(() => parseDimensionGeom({ ...base, measure: "angle", a: { xIn: 1, yIn: 0 }, b: { xIn: 0, yIn: 1 }, at: { xIn: 1, yIn: 1 } })).toThrow();
  });

  it("moves every point, and a mirror keeps the same angle", () => {
    const geom = angle({ xIn: 1, yIn: 1 });
    const moved = mapDimension(geom, (p) => ({ xIn: p.xIn + 5, yIn: p.yIn }));
    expect(moved.vertex).toEqual({ xIn: 5, yIn: 0 });
    expect(moved.at).toEqual({ xIn: 6, yIn: 1 });
    const flipped = mapDimension(geom, (p) => ({ xIn: -p.xIn, yIn: p.yIn }));
    expect(dimensionAngleDeg(flipped)).toBeCloseTo(90);
  });

  it("boxes the arc and its words", () => {
    const pts = dimensionOutline(angle({ xIn: 3, yIn: 3 }));
    expect(Math.max(...pts.map((p) => p.xIn))).toBeGreaterThan(4);
  });
});
