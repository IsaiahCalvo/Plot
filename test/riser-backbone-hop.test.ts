import { describe, expect, it } from "vitest";
import { hopped } from "../src/document/riser/riser-draw.ts";
import { line, roundedPath } from "../src/document/riser/riser-items.ts";

/**
 * A backbone that joins two rows of closets straight runs up past the lower closet's own runs: it hops each one
 * it crosses, so the two lines never read as joined (Sample School C01, Nov 10).
 */
describe("a backbone hops a run it crosses", () => {
  const run = roundedPath([[5, 8], [5, 2]], 0.1, 0.5);
  const curves = (item: ReturnType<typeof hopped>) => (item.kind === "path" ? item.segments.filter((seg) => seg.kind === "C") : []);

  it("draws one half round at each crossing, bulging right", () => {
    const out = hopped(run, [line(3, 5, 7, 5, 0.5), line(3, 3.5, 7, 3.5, 0.5)], 0.05);
    const hops = curves(out);
    expect(hops).toHaveLength(2);
    for (const hop of hops) if (hop.kind === "C") expect(hop.x1).toBeGreaterThan(5);
    // It still ends where it ended.
    expect(out.kind === "path" && out.segments.at(-1)).toMatchObject({ x: 5, y: 2 });
  });

  it("leaves a run alone that it does not cross, or that only touches its lane", () => {
    expect(curves(hopped(run, [line(6, 5, 7, 5, 0.5)], 0.05))).toHaveLength(0);
    expect(curves(hopped(run, [line(3, 5, 5, 5, 0.5)], 0.05))).toHaveLength(0);
    expect(curves(hopped(run, [line(3, 9, 7, 9, 0.5)], 0.05))).toHaveLength(0);
  });

  it("gives two runs closer than a hop one hop", () => {
    expect(curves(hopped(run, [line(3, 5, 7, 5, 0.5), line(3, 5.05, 7, 5.05, 0.5)], 0.05))).toHaveLength(1);
  });
});
