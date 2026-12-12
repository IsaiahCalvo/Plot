import { describe, expect, it } from "vitest";
import type { Shape } from "../src/document/shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";

/**
 * Dead or invisible controls the control sweep found (docs/ui/control-sweep/SWEEP-1.md),
 * pinned so they stay fixed.
 */

const line = (weightIn: number): Shape =>
  ({
    id: "l1",
    layerId: "layer-notes",
    stroke: { weightIn, dash: [], color: "#111111" },
    geom: { kind: "line", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 1 }, mid: null },
  }) as unknown as Shape;

const width = (svg: string): number => {
  const tag = /<[^>]*class="shape-stroke"[^>]*>/.exec(svg)?.[0] ?? "";
  return Number(/stroke-width="([\d.]+)"/.exec(tag)?.[1]);
};

describe("a line's Stroke pick shows while the line is picked", () => {
  it("draws each weight at its own width, picked or not", () => {
    const zoom = 1;
    const weights = [0.02, 0.03, 0.05];
    const picked = weights.map((w) => svgForShape(line(w), 96, true, zoom));
    expect(new Set(picked).size).toBe(3);
    // Picking a line no longer fattens it: same width as when it is not picked.
    for (const w of weights) {
      const on = svgForShape(line(w), 96, true, zoom, false);
      const off = svgForShape(line(w), 96, false, zoom, false);
      expect(width(on)).toBeCloseTo(width(off), 5);
    }
  });
});
