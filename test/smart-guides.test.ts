import { describe, expect, it } from "vitest";
import { alignGuides, edgeLines, edgePull } from "../src/sheet/smart-guides.ts";

const box = (xIn: number, yIn: number, widthIn = 2, heightIn = 2) => ({ xIn, yIn, widthIn, heightIn });

describe("smart guides pair like with like (Survey snapGuides.js)", () => {
  it("pulls an edge onto an edge and a middle onto a middle", () => {
    // Left edge 0.03 short of the target's left edge.
    expect(alignGuides(box(4.97, 20), [box(5, 0)], 0.06).dx).toBeCloseTo(0.03);
    // Middle 0.03 short of the target's middle (target twice as wide, so no edges meet).
    expect(alignGuides(box(4.97, 20), [box(3, 0, 6, 2)], 0.06).dx).toBeCloseTo(0.03);
  });

  it("does not pull an edge onto another box's middle, or a middle onto an edge", () => {
    // Moving left edge at 5.97; the target's middle is at 6, its edges far off.
    expect(alignGuides(box(5.97, 20), [box(1, 0, 10, 2)], 0.06)).toMatchObject({ dx: 0, dy: 0, lines: [] });
    // Moving middle at 5.97; the target's left edge is at 6.
    expect(alignGuides(box(4.97, 20), [box(6, 0, 10, 2)], 0.06)).toMatchObject({ dx: 0, lines: [] });
  });

  it("takes the nearest line and leaves a box out of reach alone", () => {
    expect(alignGuides(box(4.9, 20), [box(5, 0)], 0.06).dx).toBe(0);
    expect(alignGuides(box(4.96, 20), [box(5, 0), box(4.95, 40)], 0.06).dx).toBeCloseTo(-0.01);
  });
});

describe("a resized edge pulls onto other boxes' edges (Survey snapResizePoint)", () => {
  it("snaps only the axes the handle drags, each on its own", () => {
    const targets = [box(10, 10, 4, 4)];
    expect(edgePull({ xIn: 9.97, yIn: 13.96 }, { x: true, y: true }, targets, 0.06)).toMatchObject({ atX: 10, atY: 14 });
    expect(edgePull({ xIn: 9.97, yIn: 13.96 }, { x: true, y: false }, targets, 0.06)).toMatchObject({ atX: 10, atY: null, dy: 0 });
    // Never onto a middle.
    expect(edgePull({ xIn: 11.98, yIn: 0 }, { x: true, y: false }, targets, 0.06)).toMatchObject({ dx: 0, atX: null });
  });

  it("draws a guide through both boxes for each edge that landed", () => {
    const targets = [box(10, 10, 4, 4)];
    const lines = edgeLines(box(6, 0, 4, 3), 10, null, targets);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ axis: "x", at: 10, from: 0, to: 14 });
  });
});
