import { describe, expect, it } from "vitest";
import { fitSpline } from "../src/document/dxf-spline-fit.ts";
import { readDxf } from "../src/document/dxf-read.ts";

describe("fit-point splines", () => {
  it("matches AutoCAD's control points for a two-point fit spline with end tangents", () => {
    // From ACadSharp's sample_AC1032: acadrust writes the fit points and tangents, AutoCAD's DXF the control points.
    const made = fitSpline([{ x: 250.459, y: 17.426 }, { x: 259.225, y: 27.288 }], { x: 12.765, y: 32.487 }, { x: -0.49, y: 29.353 }, false)!;
    expect(made.knots).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    const want = [[250.459, 17.426], [254.714, 28.255], [259.388, 17.502], [259.225, 27.288]];
    made.control.forEach((p, i) => {
      expect(p.x).toBeCloseTo(want[i]![0]!, 2);
      expect(p.y).toBeCloseTo(want[i]![1]!, 2);
    });
  });

  it("passes through every fit point, with no tangents given", () => {
    const fit = [{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 20, y: 0 }, { x: 30, y: 8 }, { x: 45, y: 2 }];
    const dxf = ["0", "SECTION", "2", "ENTITIES", "0", "SPLINE", "8", "0", "70", "1032", "71", "3", "74", String(fit.length),
      ...fit.flatMap((p) => ["11", String(p.x), "21", String(p.y)]), "0", "ENDSEC", "0", "EOF", ""].join("\n");
    const plan = readDxf(new TextEncoder().encode(dxf));
    const pts = [plan.paths[0]!.from, ...plan.paths[0]!.segs.map((s) => s.to)];
    for (const f of fit) expect(Math.min(...pts.map((p) => Math.hypot(p.x - f.x, p.y - f.y)))).toBeLessThan(0.5);
    // A curve, not straight lines between the fit points.
    expect(plan.pieces).toBeGreaterThan(fit.length * 3);
  });

  it("gives up on a fit spline it can't solve, so the caller draws a smooth path", () => {
    expect(fitSpline([{ x: 1, y: 1 }, { x: 1, y: 1 }], null, null, false)).toBeNull();
  });
});
