import { describe, expect, it } from "vitest";
import { fitCurve } from "../src/document/fit-curve.ts";
import { arcRoute, flattenCubics, freehandRoute } from "../src/document/pathway-curves.ts";
import { polylineLengthIn } from "../src/document/pathways.ts";
import { distance } from "../src/document/geom.ts";
import { addDrawPoint, appendStreamPoint, ensureDrawSession, finishDraw, resetDrawSession, streamsNow } from "../src/sheet/draw-ui.ts";
import { pathwayDraft } from "../src/sheet/pathway-command.ts";
import { defaultStroke } from "../src/document/shapes.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });

/** A shaky hand along a quarter circle of radius 4 around (0, 0). */
function shakyQuarter(): { xIn: number; yIn: number }[] {
  const out = [];
  for (let i = 0; i <= 60; i += 1) {
    const t = (i / 60) * (Math.PI / 2);
    const wobble = 0.01 * Math.sin(i * 2.7);
    out.push(p((4 + wobble) * Math.cos(t), (4 + wobble) * Math.sin(t)));
  }
  return out;
}

describe("Schneider fit (Takeoff's fitCurve)", () => {
  it("fits a shaky stroke with a few cubics that keep its ends", () => {
    const samples = shakyQuarter();
    const cubics = fitCurve(samples, 0.04);
    expect(cubics.length).toBeGreaterThan(0);
    expect(cubics.length).toBeLessThan(6);
    expect(cubics[0]![0]).toEqual(samples[0]);
    expect(cubics.at(-1)![3]).toEqual(samples.at(-1));
  });

  it("gives a straight two-point stroke one cubic", () => {
    expect(fitCurve([p(0, 0), p(3, 0)], 0.04)).toHaveLength(1);
    expect(fitCurve([p(1, 1)], 0.04)).toEqual([]);
  });
});

describe("curved pathways", () => {
  it("smooths a freehand route to the curve's length", () => {
    const route = freehandRoute(shakyQuarter());
    const quarter = (Math.PI / 2) * 4;
    expect(Math.abs(polylineLengthIn(route) - quarter)).toBeLessThan(0.05);
    for (const point of route) expect(Math.abs(distance(point, p(0, 0)) - 4)).toBeLessThan(0.05);
  });

  it("flattens within its tolerance", () => {
    const cubic = [p(0, 0), p(0, 2), p(2, 2), p(2, 0)] as const;
    const pts = flattenCubics([cubic], 0.005);
    expect(pts[0]).toEqual(p(0, 0));
    expect(pts.at(-1)).toEqual(p(2, 0));
    expect(pts.length).toBeGreaterThan(8);
  });

  it("lays an arc through its middle point, either way round", () => {
    const ccw = arcRoute(p(4, 0), p(0, 4), p(-4, 0));
    expect(ccw[0]).toEqual(p(4, 0));
    expect(ccw.at(-1)).toEqual(p(-4, 0));
    expect(Math.abs(polylineLengthIn(ccw) - Math.PI * 4)).toBeLessThan(0.02);
    expect(ccw.some((q) => q.yIn > 3.9)).toBe(true);
    const cw = arcRoute(p(4, 0), p(0, -4), p(-4, 0));
    expect(cw.some((q) => q.yIn < -3.9)).toBe(true);
    expect(arcRoute(p(0, 0), p(1, 0), p(2, 0))).toEqual([p(0, 0), p(2, 0)]);
  });

  it("draws an arc segment in a Pathway: start, through, end", () => {
    pathwayDraft.shape = "arc";
    try {
      ensureDrawSession({ sheetId: "B1", tool: "pathway", circle: "radius", arc: "3point", stroke: defaultStroke() });
      addDrawPoint(p(4, 4));
      addDrawPoint(p(6, 2));
      addDrawPoint(p(8, 4));
      const commit = finishDraw();
      expect(commit?.type).toBe("drawPathway");
      const points = commit && "points" in commit ? commit.points : [];
      expect(points.length).toBeGreaterThan(10);
      expect(points.at(-1)).toEqual(p(8, 4));
      expect(Math.abs(polylineLengthIn(points) - Math.PI * 2)).toBeLessThan(0.02);
    } finally {
      pathwayDraft.shape = "line";
      resetDrawSession();
    }
  });

  it("streams a Freehand pathway and fits it on finish", () => {
    pathwayDraft.shape = "freehand";
    try {
      expect(streamsNow("pathway")).toBe(true);
      ensureDrawSession({ sheetId: "B1", tool: "pathway", circle: "radius", arc: "3point", stroke: defaultStroke() });
      const samples = shakyQuarter().map((q) => p(q.xIn + 6, q.yIn + 2));
      addDrawPoint(samples[0]!);
      for (const q of samples.slice(1)) appendStreamPoint(q);
      const commit = finishDraw();
      const points = commit && "points" in commit ? commit.points : [];
      expect(points.length).toBeLessThan(samples.length);
      expect(Math.abs(polylineLengthIn(points) - Math.PI * 2)).toBeLessThan(0.05);
    } finally {
      pathwayDraft.shape = "line";
      resetDrawSession();
    }
    expect(streamsNow("pathway")).toBe(false);
  });
});
