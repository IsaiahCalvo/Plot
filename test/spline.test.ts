import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { bezierPoint } from "../src/document/ink.ts";
import { cvSpline, fitSpline } from "../src/document/spline.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

describe("Spline (AutoCAD's SPLINE)", () => {
  it("Fit passes through every fit point, one cubic between each pair", () => {
    const pts = [P(0, 0), P(2, 1), P(4, 0), P(6, 2)];
    for (const knots of ["chord", "sqrt", "uniform"] as const) {
      const c = fitSpline(pts, false, knots);
      expect(c).toHaveLength(3);
      c.forEach((piece, i) => {
        expect(piece.p0).toEqual(pts[i]);
        expect(piece.p1).toEqual(pts[i + 1]);
      });
    }
  });

  it("Fit is smooth at each fit point: the handles either side line up", () => {
    const c = fitSpline([P(0, 0), P(2, 1), P(4, 0), P(6, 2)], false);
    for (let i = 1; i < c.length; i += 1) {
      const a = c[i - 1]!;
      const b = c[i]!;
      const cross = (a.p1.xIn - a.c2.xIn) * (b.c1.yIn - b.p0.yIn) - (a.p1.yIn - a.c2.yIn) * (b.c1.xIn - b.p0.xIn);
      expect(Math.abs(cross)).toBeLessThan(1e-9);
    }
  });

  it("a closed Fit spline comes back to its first point, smooth there too", () => {
    const c = fitSpline([P(0, 0), P(4, 0), P(4, 4), P(0, 4)], true);
    expect(c).toHaveLength(4);
    expect(c.at(-1)!.p1).toEqual(P(0, 0));
    const a = c.at(-1)!;
    const b = c[0]!;
    const cross = (a.p1.xIn - a.c2.xIn) * (b.c1.yIn - b.p0.yIn) - (a.p1.yIn - a.c2.yIn) * (b.c1.xIn - b.p0.xIn);
    expect(Math.abs(cross)).toBeLessThan(1e-9);
  });

  it("CV starts and ends on the end vertices and is pulled toward, not through, the inner ones", () => {
    const pts = [P(0, 0), P(2, 4), P(4, 4), P(6, 0), P(8, 0)];
    const c = cvSpline(pts, false);
    expect(c[0]!.p0).toEqual(P(0, 0));
    const end = c.at(-1)!.p1;
    expect(end.xIn).toBeCloseTo(8);
    expect(end.yIn).toBeCloseTo(0);
    const mid = bezierPoint(c[0]!, 1);
    expect(mid.yIn).toBeLessThan(4);
    // n - degree pieces: 5 - 3.
    expect(c).toHaveLength(2);
  });

  it("drawSpline makes one curve Shape, refusing one point", () => {
    let doc = applyAction({ document: createProject({ name: "Spline Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "drawSpline", sheetId: "B1", points: [P(1, 1), P(2, 2), P(3, 1)], method: "fit", knots: "chord", closed: false } });
    const shape = findSheet(doc, "B1")!.shapes.at(-1)!;
    expect(shape.geom.kind).toBe("curve");
    expect(() => applyAction({ document: doc, action: { type: "drawSpline", sheetId: "B1", points: [P(1, 1)], method: "fit", knots: "chord", closed: false } })).toThrow(/two points/);
  });
});
