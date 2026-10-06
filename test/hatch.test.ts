import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLOT_PAT } from "../src/document/hatch-pat.ts";
import { HATCH_PATTERNS, hatchPattern, hatchSegments, MAX_HATCH_SEGMENTS, parsePat } from "../src/document/hatch.ts";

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
    for (const name of ["ANSI31", "ANSI32", "ANSI33", "ANSI34", "ANSI35", "ANSI36", "ANSI37", "ANSI38", "AR-CONC", "AR-SAND", "BRICK", "CROSS", "DOTS", "EARTH", "GRAVEL", "HONEY", "INSUL", "NET"]) {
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
