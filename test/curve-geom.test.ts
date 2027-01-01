// Tests ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/geom/src/tests.rs and crates/engine/src/cmd/draw2_tests.rs. See vendor/cadcraft/README.md.
import { describe, expect, it } from "vitest";
import { circleCircle, commonTangents, lineCircle, tangentPoints } from "../src/document/curve-geom.ts";
import { ttr, type TanObj } from "../src/document/curve-tangent.ts";
import { ttt } from "../src/document/curve-ttt.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const near = (p: { xIn: number; yIn: number }, x: number, y: number, tol = 1e-9) => Math.abs(p.xIn - x) < tol && Math.abs(p.yIn - y) < tol;
const C = (cx: number, cy: number, r: number) => ({ cx, cy, r });

describe("line and circle crossings (cadcraft line_circle)", () => {
  it("finds both crossings of a line through a circle", () => {
    expect(lineCircle(P(-5, 0), P(5, 0), C(0, 0, 2))).toHaveLength(2);
  });

  it("does not invent a crossing for a long line just outside a small circle", () => {
    const far = 1e8;
    expect(lineCircle(P(-far, 1 + 1e-9), P(far, 1 + 1e-9), C(0, 0, 1))).toEqual([]);
    const hits = lineCircle(P(-far, 1), P(far, 1), C(0, 0, 1));
    expect(hits).toHaveLength(1);
    expect(near(hits[0]!.point, 0, 1)).toBe(true);
  });

  it("keeps both crossings of a long secant", () => {
    const hits = lineCircle(P(-1e8, 0), P(1e8, 0), C(0, 0, 2));
    expect(hits).toHaveLength(2);
    expect(near(hits[0]!.point, -2, 0, 1e-8)).toBe(true);
    expect(near(hits[1]!.point, 2, 0, 1e-8)).toBe(true);
  });
});

describe("circle and circle crossings (cadcraft circle_circle)", () => {
  it("finds the two crossings", () => {
    const hits = circleCircle(C(0, 0, 5), C(8, 0, 5));
    expect(hits).toHaveLength(2);
    for (const p of hits) {
      expect(p.xIn).toBeCloseTo(4);
      expect(Math.abs(p.yIn)).toBeCloseTo(3);
    }
  });

  it("works at the circles' own scale, tiny or huge", () => {
    const tiny = C(0, 0, 1e-9);
    const hits = circleCircle(tiny, C(5e-10, 0, 1e-9));
    expect(hits).toHaveLength(2);
    const y = Math.sqrt(1e-18 - 2.5e-10 ** 2);
    for (const p of hits) expect(Math.abs(p.xIn - 2.5e-10) < 1e-20 && Math.abs(Math.abs(p.yIn) - y) < 1e-20).toBe(true);
    expect(circleCircle(tiny, C(2.5e-9, 0, 1e-9))).toEqual([]);
    const huge = circleCircle(C(0, 0, 1e160), C(1e160, 0, 1e160));
    expect(huge).toHaveLength(2);
    for (const p of huge) {
      expect(Math.abs(p.xIn / 1e160 - 0.5)).toBeLessThan(1e-12);
      expect(Math.abs(Math.abs(p.yIn) / 1e160 - Math.sqrt(3) / 2)).toBeLessThan(1e-12);
    }
  });
});

describe("tangent points and common tangents (cadcraft curve.rs)", () => {
  it("gives the two tangent points from outside, none from inside", () => {
    const pts = tangentPoints(C(0, 0, 5), P(10, 0));
    expect(pts).toHaveLength(2);
    // Each radius is square to the line from the point.
    for (const t of pts) expect(t.xIn * (10 - t.xIn) + t.yIn * (0 - t.yIn)).toBeCloseTo(0);
    expect(tangentPoints(C(0, 0, 5), P(1, 1))).toEqual([]);
  });

  it("finds outer and inner tangents, and none for nested circles", () => {
    const dist = (c: { xIn: number; yIn: number }, p: { xIn: number; yIn: number }, q: { xIn: number; yIn: number }) =>
      Math.abs((q.xIn - p.xIn) * (c.yIn - p.yIn) - (q.yIn - p.yIn) * (c.xIn - p.xIn)) / Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn);
    const a = C(0, 0, 10);
    const ts = commonTangents(a, C(30, 0, 4));
    expect(ts).toHaveLength(4);
    for (const [p, q] of ts) {
      expect(Math.hypot(p.xIn, p.yIn)).toBeCloseTo(10);
      expect(Math.hypot(q.xIn - 30, q.yIn)).toBeCloseTo(4);
      expect(dist(P(0, 0), p, q)).toBeCloseTo(10);
      expect(dist(P(30, 0), p, q)).toBeCloseTo(4);
    }
    expect(commonTangents(a, C(12, 0, 4))).toHaveLength(2);
    expect(commonTangents(a, C(0, 0, 3))).toEqual([]);
    expect(commonTangents(a, C(1, 0, 3))).toEqual([]);
    expect(commonTangents(a, C(6, 0, 4))).toEqual([]);
    expect(commonTangents(a, C(Number.NaN, 0, 4))).toEqual([]);
    expect(commonTangents(a, C(Number.POSITIVE_INFINITY, 0, 4))).toEqual([]);
    const z = commonTangents(a, C(30, 0, 0));
    expect(z.length).toBeGreaterThan(0);
    for (const [p, q] of z) {
      expect(dist(P(0, 0), p, q)).toBeCloseTo(10);
      expect(near(q, 30, 0)).toBe(true);
    }
  });
});

const line = (a: [number, number], b: [number, number]): TanObj => ({ kind: "line", a: P(...a), b: P(...b) });
const circle = (cx: number, cy: number, r: number): TanObj => ({ kind: "circle", cx, cy, r });

describe("tangent circles (cadcraft ttr and ttt)", () => {
  it("TTR: a circle in a corner, between two circles, and none when too small", () => {
    const a = line([0, 0], [10, 0]);
    const b = line([0, 0], [0, 10]);
    const c = ttr(a, P(3, 0), b, P(0, 3), 1)!;
    expect(near({ xIn: c.cx, yIn: c.cy }, 1, 1)).toBe(true);
    expect(c.r).toBeCloseTo(1);
    const between = ttr(circle(20, 0, 2), P(21, 1), circle(26, 0, 2), P(25, 1), 2)!;
    expect(between.cx).toBeCloseTo(23);
    expect(between.cy).toBeGreaterThan(0);
    expect(ttr(circle(20, 0, 2), P(21, 1), circle(26, 0, 2), P(25, 1), 0.1)).toBeNull();
    expect(near((({ cx, cy }) => ({ xIn: cx, yIn: cy }))(ttr(a, P(5, 0), b, P(0, 5), 2)!), 2, 2)).toBe(true);
  });

  it("TTT: the circle in a 3-4-5 triangle, and the small circle among three touching circles", () => {
    const c = ttt([[line([0, 0], [10, 0]), P(2, 0)], [line([0, 0], [0, 10]), P(0, 1)], [line([4, 0], [0, 3]), P(2, 1.5)]])!;
    expect(near({ xIn: c.cx, yIn: c.cy }, 1, 1, 1e-6)).toBe(true);
    expect(c.r).toBeCloseTo(1, 6);
    const centers: [number, number][] = [[0, 0], [2, 0], [1, Math.sqrt(3)]];
    const mid = P(1, Math.sqrt(3) / 3);
    const picks = centers.map(([x, y]) => {
      const len = Math.hypot(mid.xIn - x, mid.yIn - y);
      return P(x + (mid.xIn - x) / len, y + (mid.yIn - y) / len);
    });
    const small = ttt([[circle(0, 0, 1), picks[0]!], [circle(2, 0, 1), picks[1]!], [circle(1, Math.sqrt(3), 1), picks[2]!]])!;
    expect(near({ xIn: small.cx, yIn: small.cy }, mid.xIn, mid.yIn, 1e-6)).toBe(true);
    expect(small.r).toBeCloseTo(2 / Math.sqrt(3) - 1, 6);
  });
});
