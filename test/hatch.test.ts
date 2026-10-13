import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLOT_PAT } from "../src/document/hatch-pat.ts";
import { HATCH_PATTERNS, hatchPattern, hatchRuns, hatchSegments, MAX_HATCH_SEGMENTS, parsePat } from "../src/document/hatch.ts";

/**
 * Hatches come from ezdxf's MIT pattern table in AutoCAD's .pat format
 * (docs/research/hatch-and-color.md). These pin the parser, the numbers and
 * how the lines land on the page.
 */

const box = { x0: 0, y0: 0, x1: 2, y1: 2 };

describe("hatch patterns", () => {
  it("reads the vendored .pat file, the same text the app carries", () => {
    expect(readFileSync(new URL("../vendor/hatch-patterns/plot.pat", import.meta.url), "utf8")).toBe(PLOT_PAT);
    const names = HATCH_PATTERNS.map((p) => p.name);
    for (const name of ["ANSI31", "ANSI32", "ANSI33", "ANSI34", "ANSI35", "ANSI36", "ANSI37", "ANSI38", "AR-CONC", "AR-SAND", "BRICK", "CROSS", "DOTS", "EARTH", "GRAVEL", "HONEY", "INSUL", "NET", "DASH", "NET3", "ZIGZAG", "GRASS"]) {
      expect(names).toContain(name);
    }
  });

  it("keeps acad.pat's numbers in inches: ANSI31 is 45° lines 1/8 in apart", () => {
    expect(hatchPattern("ansi31")!.lines).toEqual([{ angleDeg: 45, x: 0, y: 0, dx: 0, dy: 0.125, dashes: [] }]);
    expect(hatchPattern("DOTS")!.lines[0]).toMatchObject({ dx: 0.03125, dy: 0.0625, dashes: [0, -0.0625] });
  });

  it("parses comments, names and dashes, and refuses a damaged line", () => {
    const [one] = parsePat(";; note\n*MINE, My lines\n0, 0,0, 0,0.25, 0.1,-0.05\n");
    expect(one).toEqual({ name: "MINE", label: "My lines", lines: [{ angleDeg: 0, x: 0, y: 0, dx: 0, dy: 0.25, dashes: [0.1, -0.05] }] });
    expect(() => parsePat("*BAD\n0,0,x,0,1")).toThrow("damaged line");
  });

  it("lays ANSI31 lines 1/8 in apart, rising to the right on the page", () => {
    const segs = hatchSegments("ANSI31", box);
    const [a, b] = segs[0]!;
    // y runs down on the page: a line that rises to the right has x + y constant.
    expect(a.xIn + a.yIn).toBeCloseTo(b.xIn + b.yIn, 6);
    const sums = segs.map(([p]) => p.xIn + p.yIn).sort((l, r) => l - r);
    expect((sums[1]! - sums[0]!) / Math.SQRT2).toBeCloseTo(0.125, 6);
  });

  it("scales and turns: scale 2 doubles the gap, 45° more makes ANSI31 vertical", () => {
    const wide = hatchSegments("ANSI31", box, 2).map(([p]) => p.xIn + p.yIn).sort((l, r) => l - r);
    expect((wide[1]! - wide[0]!) / Math.SQRT2).toBeCloseTo(0.25, 6);
    const [a, b] = hatchSegments("ANSI31", box, 1, 45)[0]!;
    expect(a.xIn).toBeCloseTo(b.xIn, 6);
  });

  it("draws dots as zero-length strokes", () => {
    const dots = hatchSegments("DOTS", box);
    expect(dots.length).toBeGreaterThan(100);
    expect(dots.every(([a, b]) => Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9)).toBe(true);
  });

  it("spaces lines out instead of drawing millions of strokes on a huge shape at a tiny scale", () => {
    const segs = hatchSegments("AR-SAND", { x0: 0, y0: 0, x1: 30, y1: 20 }, 0.05);
    expect(segs.length).toBeLessThanOrEqual(MAX_HATCH_SEGMENTS * 1.5);
    expect(segs.length).toBeGreaterThan(1000);
  });

  it("draws an unknown name as ANSI31", () => {
    expect(hatchSegments("NOPE", box)).toEqual(hatchSegments("ANSI31", box));
  });
});

describe("hatch strokes cut to the shape (cadcraft's sweep)", () => {
  const P = (xIn: number, yIn: number) => ({ xIn, yIn });
  const square = (x: number, y: number, s: number) => [P(x, y), P(x + s, y), P(x + s, y + s), P(x, y + s)];
  const inSquare = (p: { xIn: number; yIn: number }, x: number, y: number, s: number, slack = 1e-6) =>
    p.xIn >= x - slack && p.xIn <= x + s + slack && p.yIn >= y - slack && p.yIn <= y + s + slack;

  it("ends every stroke on the shape's edge, never past it", () => {
    const tri = [P(0, 0), P(4, 0), P(0, 3)];
    const runs = hatchRuns("ANSI31", [tri]);
    expect(runs.length).toBeGreaterThan(20);
    for (const [a, b] of runs) {
      for (const p of [a, b]) expect(p.xIn / 4 + p.yIn / 3).toBeLessThanOrEqual(1 + 1e-6);
    }
  });

  it("leaves a hole empty: no stroke crosses an island", () => {
    const runs = hatchRuns("ANSI37", [square(0, 0, 4), square(1, 1, 2)]);
    expect(runs.length).toBeGreaterThan(40);
    for (const [a, b] of runs) {
      const mid = P((a.xIn + b.xIn) / 2, (a.yIn + b.yIn) / 2);
      expect(inSquare(mid, 1.01, 1.01, 1.98, 0)).toBe(false);
    }
  });

  it("keeps whole dots inside only", () => {
    const dots = hatchRuns("DOTS", [square(0.5, 0.5, 1)]);
    expect(dots.length).toBeGreaterThan(100);
    expect(dots.every(([a]) => inSquare(a, 0.5, 0.5, 1))).toBe(true);
  });

  it("anchors the pattern to the page, so two shapes side by side line up", () => {
    const step = 0.125 * Math.SQRT2;
    const phases = [...hatchRuns("ANSI31", [square(0, 0, 1)]), ...hatchRuns("ANSI31", [square(1, 0, 1)])].map(([a]) => (a.xIn + a.yIn) / step);
    expect(phases.length).toBeGreaterThan(20);
    for (const k of phases) expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-6);
  });

  it("draws the four cadcraft patterns", () => {
    for (const name of ["DASH", "NET3", "ZIGZAG", "GRASS"]) expect(hatchSegments(name, { x0: 0, y0: 0, x1: 3, y1: 3 }).length).toBeGreaterThan(5);
    expect(hatchPattern("net3")!.lines.map((l) => l.angleDeg)).toEqual([0, 60, 120]);
  });
});
