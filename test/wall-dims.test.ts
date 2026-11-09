import { describe, expect, it } from "vitest";
import { feetInches } from "../src/document/wall-fields/draw-wall.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { readFileSync } from "node:fs";

/**
 * SE-011 SEC-G02 dimensions the boxes on a wall layout, tick to tick: their
 * full height down the left (6'-2") and their full width over the top
 * (4'-1 5/8"), so the installer can lay the group out on the plywood.
 */
describe("wall layout dimensions", () => {
  it("writes lengths as SE-011 does, feet and inches to the eighth", () => {
    expect(feetInches(74)).toBe("6'-2\"");
    expect(feetInches(49.625)).toBe("4'-1 5/8\"");
    expect(feetInches(22)).toBe("1'-10\"");
    expect(feetInches(8.5)).toBe("8 1/2\"");
  });

  it("dimensions the boxes' height and width on every wall", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const columns = wallFieldSet(doc).columns;
    expect(columns.length).toBeGreaterThan(0);
    for (const c of columns) {
      const prims = c.column.drawing.prims as { t: string; tag?: string; s?: string }[];
      if (!prims.some((p) => p.tag?.startsWith("gear:"))) continue;
      const words = prims.filter((p) => p.t === "text" && p.tag === "dimension").map((p) => p.s);
      expect(prims.some((p) => p.tag === "equipmentHeight")).toBe(true);
      expect(prims.some((p) => p.tag === "equipmentWidth")).toBe(true);
      // Each wall carries its own height and width; the MDF's group stands 4'-11 3/4" (an IDF on a CAT6 uplink has no fiber enclosure, so a shorter rack).
      expect(words.filter((word) => /^\d+'-\d/.test(word ?? "")).length).toBeGreaterThanOrEqual(2);
      if (c.closetKey === "closet-mdf") expect(words).toContain("4'-11 3/4\"");
    }
  });
});
