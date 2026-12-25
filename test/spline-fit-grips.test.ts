import { describe, expect, it } from "vitest";
import { applyVertexOp, canClearVertices, startsOnBox, vertexSpec } from "../src/document/vertex-edit.ts";
import { parseShape } from "../src/document/shapes.ts";
import type { CurveGeom, Shape } from "../src/document/shapes.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });

/** Two spans that meet at (2, 0). */
const open: CurveGeom = {
  kind: "curve",
  spline: true,
  cubics: [
    { p0: p(0, 0), c1: p(0.5, 1), c2: p(1.5, 1), p1: p(2, 0) },
    { p0: p(2, 0), c1: p(2.5, -1), c2: p(3.5, -1), p1: p(4, 0) },
  ],
};

describe("a Spline's fit point grips", () => {
  it("has a grip where each span meets the next, and none to add or take away", () => {
    const spec = vertexSpec(open)!;
    expect(spec.points).toEqual([p(0, 0), p(2, 0), p(4, 0)]);
    expect(spec.closed).toBe(false);
    expect(spec.canInsert).toBe(false);
    expect(spec.min).toBe(3);
    expect(canClearVertices(spec)).toBe(false);
    expect(() => applyVertexOp(open, { op: "remove", index: 1 })).toThrow();
  });

  it("a moved point takes the handle on each side with it, so the curve stays smooth", () => {
    const next = applyVertexOp(open, { op: "move", index: 1, point: p(2.5, 0.25) }) as CurveGeom;
    expect(next.spline).toBe(true);
    expect(next.cubics[0]).toEqual({ p0: p(0, 0), c1: p(0.5, 1), c2: p(2, 1.25), p1: p(2.5, 0.25) });
    expect(next.cubics[1]).toEqual({ p0: p(2.5, 0.25), c1: p(3, -0.75), c2: p(3.5, -1), p1: p(4, 0) });
  });

  it("an end point moves its one handle", () => {
    const next = applyVertexOp(open, { op: "move", index: 0, point: p(-1, 0) }) as CurveGeom;
    expect(next.cubics[0]).toEqual({ p0: p(-1, 0), c1: p(-0.5, 1), c2: p(1.5, 1), p1: p(2, 0) });
    expect(next.cubics[1]).toEqual(open.cubics[1]);
  });

  it("a closed Spline's first point is also its last", () => {
    const closed: CurveGeom = { ...open, cubics: [...open.cubics, { p0: p(4, 0), c1: p(4, 3), c2: p(0, 3), p1: p(0, 0) }] };
    const spec = vertexSpec(closed)!;
    expect(spec.closed).toBe(true);
    expect(spec.points).toHaveLength(3);
    const next = applyVertexOp(closed, { op: "move", index: 0, point: p(0, 1) }) as CurveGeom;
    expect(next.cubics[0]!.p0).toEqual(p(0, 1));
    expect(next.cubics[0]!.c1).toEqual(p(0.5, 2));
    expect(next.cubics[2]!.p1).toEqual(p(0, 1));
    expect(next.cubics[2]!.c2).toEqual(p(0, 4));
  });

  it("a Freehand stroke has no point grips and keeps its box", () => {
    const { spline: _s, ...freehand } = open;
    expect(vertexSpec(freehand)).toBeNull();
    const shape = (geom: CurveGeom): Shape => ({ id: "s", layerId: "shapes", stroke: {} as Shape["stroke"], geom });
    expect(startsOnBox(shape(freehand))).toBe(false);
    expect(startsOnBox(shape(open))).toBe(true);
  });

  it("the job file keeps the mark", () => {
    const read = (geom: CurveGeom): CurveGeom => parseShape(JSON.parse(JSON.stringify({ id: "s", geom }))).geom as CurveGeom;
    expect(read(open).spline).toBe(true);
    const { spline: _s, ...freehand } = open;
    expect("spline" in read(freehand)).toBe(false);
  });
});
