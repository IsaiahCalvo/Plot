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

describe("the raised letters of a floor name", () => {
  it("never print under 4.5 pt on 11x17, nor bigger than their line", async () => {
    const { textRuns, SUP_MIN_PT } = await import("../src/document/riser/print-riser.ts");
    const { pt11Of } = await import("../src/document/paper-tokens.ts");
    const { text } = await import("../src/document/riser/riser-items.ts");
    const runs = (sizePt: number) => textRuns(text(0, 0, "1st Floor", { size: sizePt, sup: [1, 3] }) as never);
    // Schneider's line size on the canvas (5.04 pt on 11x17): its "st" at his share would print 3.24 pt.
    const small = runs(11)[1]!;
    expect(pt11Of(small.sizePt)).toBeGreaterThanOrEqual(4.5);
    expect(small.sizePt).toBeLessThanOrEqual(11);
    expect(small.sizePt).toBeCloseTo(SUP_MIN_PT);
    // A line drawn twice the size keeps his share.
    expect(runs(22)[1]!.sizePt).toBeCloseTo(22 * (3.24 / 5.04));
  });
});
