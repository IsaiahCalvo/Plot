import { afterEach, describe, expect, it } from "vitest";
import { annotate, annotateModes, resetAnnotate } from "../src/sheet/annotate-state.ts";
import { draftDimension } from "../src/sheet/dimension-draft.ts";
import { applyVertexOp, vertexSpec } from "../src/document/vertex-edit.ts";
import { dimensionAngleDeg } from "../src/document/dimension-figure.ts";
import type { DimensionGeom } from "../src/document/dimension.ts";

/** What the angle, radius and diameter commands would place, and their grips (KAL-749). */

const p = (xIn: number, yIn: number) => ({ xIn, yIn });

afterEach(() => {
  annotateModes.kind = "length";
  resetAnnotate(null);
});

describe("the draft at the place step", () => {
  it("measures the corner of two picked lines that the pointer is in", () => {
    annotateModes.kind = "angle";
    annotate.lines = { a: { a: p(0, 0), b: p(4, 0) }, b: { a: p(0, 0), b: p(0, 4) } };
    annotate.step = "place";
    const geom = draftDimension(p(1, 1))!;
    expect(geom.measure).toBe("angle");
    expect(geom.vertex).toEqual(p(0, 0));
    expect(dimensionAngleDeg(geom)).toBeCloseTo(90);
    expect(draftDimension(null)).toBeNull();
  });

  it("puts a radius through the circle toward the pointer", () => {
    annotateModes.kind = "radius";
    annotate.ring = { c: p(2, 2), r: 1 };
    annotate.step = "place";
    const geom = draftDimension(p(5, 2))!;
    expect(geom).toMatchObject({ measure: "radius", a: p(2, 2), b: p(3, 2), at: p(5, 2) });
  });

  it("gives nothing before the ring is picked", () => {
    annotateModes.kind = "diameter";
    expect(draftDimension(p(1, 1))).toBeNull();
  });
});

describe("grips", () => {
  const base = { kind: "dimension" as const, angleRad: null, offsetIn: 0, textPt: 8, ends: "arrow" as const, roundIn: 1 / 8, aLink: null, bLink: null };
  it("moves an angle's arc, which carries its words", () => {
    const geom: DimensionGeom = { ...base, measure: "angle", vertex: p(0, 0), a: p(2, 0), b: p(0, 2), at: p(1, 1) };
    expect(vertexSpec(geom)?.points).toHaveLength(4);
    const moved = applyVertexOp(geom, { op: "move", index: 3, point: p(3, 3) }) as DimensionGeom;
    expect(moved.at).toEqual(p(3, 3));
    expect(moved.vertex).toEqual(p(0, 0));
  });

  it("moves a radius's words", () => {
    const geom: DimensionGeom = { ...base, measure: "radius", a: p(0, 0), b: p(1, 0), at: p(2, 0) };
    const moved = applyVertexOp(geom, { op: "move", index: 2, point: p(0, 3) }) as DimensionGeom;
    expect(moved).toMatchObject({ a: p(0, 0), b: p(1, 0), at: p(0, 3) });
  });
});
