import { describe, expect, it } from "vitest";
import { feetInches, onShelf, wallPrims } from "../src/document/wall-fields/draw-wall.ts";
import { wallFieldPlan, wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { pt, textWidth } from "../src/document/typical-gen/geometry.ts";
import { schoolJob } from "./wall-fields-job.ts";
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
      // Each wall carries its own height and width; the MDF's group stands 5'-4 7/8": the 18U SRW18USDP (35.61 in, job 76)
      // leaves room for the ACP under it, 15 in to 79.86 in down the plywood (an IDF on a CAT6 uplink has no fiber enclosure, so a shorter rack).
      expect(words.filter((word) => /^\d+'-\d/.test(word ?? "")).length).toBeGreaterThanOrEqual(2);
      if (c.closetKey === "closet-mdf") expect(words).toContain("5'-4 7/8\"");
    }
  });
  it("writes the width figure clear of the nipples that run up to the trough (look pass 10)", () => {
    // One box alone on the plywood: its nipple pair runs up through the middle of its own width.
    const gear = wallFieldPlan(schoolJob({ doors: 8, cameras: 20, aps: 6 })).gear.find((item) => item.wall.some((g) => !onShelf(g)))!;
    const lone = { ...gear, wall: [gear.wall.find((g) => !onShelf(g))!] };
    const prims = wallPrims(lone, () => undefined);
    const line = prims.flatMap((p) => (p.t === "line" && p.tag === "equipmentWidth" && Math.abs(p.y1 - p.y2) < 1e-9 && Math.abs(p.x1 - p.x2) > pt(10) ? [p] : []))[0]!;
    const figure = prims.flatMap((p) => (p.t === "text" && p.tag === "dimension" && Math.abs(p.y - line.y1) < pt(4) ? [p] : []))[0]!;
    const half = textWidth(figure.s, figure.size) / 2;
    const nipples = prims.flatMap((p) => (p.t === "line" && p.tag === "nipple" && Math.abs(p.x1 - p.x2) < 1e-9 && Math.min(p.y1, p.y2) < line.y1 && Math.max(p.y1, p.y2) >= line.y1 ? [p.x1] : []));
    expect(nipples.length).toBe(2);
    for (const x of nipples) expect(Math.abs(x - figure.x)).toBeGreaterThan(half);
    expect(figure.x - half).toBeGreaterThanOrEqual(Math.min(line.x1, line.x2));
    expect(figure.x + half).toBeLessThanOrEqual(Math.max(line.x1, line.x2));
  });
});
