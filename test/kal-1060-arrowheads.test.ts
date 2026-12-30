import { describe, expect, it } from "vitest";
import { calloutArrow } from "../src/document/callout-head.ts";
import { GRID_HEADS, HEAD_LENGTH_SHARE, bodyInsetIn, gridHeadInk, headSizeIn, openHeadPoints } from "../src/document/drawing-geometry.ts";
import type { Point } from "../src/document/geom.ts";
import { shapePrintPaths } from "../src/document/print-shape-geometry.ts";
import type { HeadStyle, Shape } from "../src/document/shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";

// The owner, 2026-12-30: "the arrow head is proportional to the arrow line as it gets resized".
const arrow = (lengthIn: number, style: HeadStyle, both = false, mid: Point | null = null): Shape => ({
  id: "s", layerId: "layer-shapes", stroke: { color: "#e5202e", weightIn: 1 / 72, dash: [] },
  geom: { kind: "arrow", a: { xIn: 1, yIn: 1 }, b: { xIn: 1 + lengthIn, yIn: 1 }, heads: { start: both, end: true, startStyle: style, endStyle: style, sizeIn: 0.18 }, mid },
});
const xs = (shape: Shape, index: number): number[] => {
  const path = shapePrintPaths(shape)[index]!;
  return [path.start.xIn, ...path.segments.map((segment) => segment.to.xIn)];
};
const span = (values: number[]): number => Math.max(...values) - Math.min(...values);

describe("KAL-1060: an arrowhead keeps to its share of the line", () => {
  it("draws a short arrow's open head at 3/8 of it, and a long one at full size", () => {
    expect(span(xs(arrow(0.16, "vShape"), 1))).toBeCloseTo(HEAD_LENGTH_SHARE * 0.16, 6);
    expect(span(xs(arrow(3, "vShape"), 1))).toBeCloseTo(0.18 * Math.cos(Math.PI / 6), 6);
  });

  it("grows the head with the line, then holds it", () => {
    const sizes = [0.05, 0.1, 0.2, 0.4, 0.8, 4].map((lengthIn) => span(xs(arrow(lengthIn, "vShape"), 1)));
    sizes.forEach((size, i) => i && expect(size).toBeGreaterThanOrEqual(sizes[i - 1]! - 1e-9));
    expect(sizes[4]).toBeCloseTo(sizes[5]!, 9);
  });

  it("leaves line between two heads, in every style", () => {
    for (const style of ["solid", "openTriangle", "openCircle", "vShape", ...GRID_HEADS] as HeadStyle[]) {
      for (const lengthIn of [0.03, 0.1, 0.3]) {
        const inset = bodyInsetIn(style, 1 / 72, headSizeIn({ weightIn: 1 / 72, zoom: 1, lengthIn }), lengthIn);
        expect(inset, `${style} ${lengthIn}`).toBeLessThanOrEqual(lengthIn / 2 + 1e-9);
      }
    }
  });

  it("counts a bent arrow by its whole run, not its last leg", () => {
    const [arm, tip] = shapePrintPaths(arrow(0.1, "vShape", false, { xIn: 1.05, yIn: 3 })).slice(1).map((path) => [path.start, path.segments[0]!.to])[0]!;
    expect(Math.hypot(arm!.xIn - tip!.xIn, arm!.yIn - tip!.yIn)).toBeCloseTo(0.18, 6);
  });

  it("shows the same head on the desk as in the PDF", () => {
    for (const style of ["solid", "vShape", "closedArrow"] as HeadStyle[]) {
      const head = /class="shape-head" (?:points|d)="([^"]+)"/.exec(svgForShape(arrow(0.2, style), 96, false))![1]!;
      const numbers = [...head.matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map((hit) => Number(hit[0]) / 96);
      expect(span(numbers.filter((_, i) => i % 2 === 0)), style).toBeCloseTo(span(xs(arrow(0.2, style), 1)), 6);
    }
  });

  it("holds a callout's head to the leg it sits on", () => {
    const run = [{ xIn: 0, yIn: 0 }, { xIn: 0.1, yIn: 0 }, { xIn: 2, yIn: 0 }];
    const { line } = calloutArrow({ head: "circle" }, run, 1 / 72);
    expect(line[0]!.xIn).toBeGreaterThan(0);
    expect(line[0]!.xIn).toBeLessThan(0.05);
  });

  it("gives no broken numbers at no length", () => {
    expect(headSizeIn({ weightIn: 0.02, zoom: 1, lengthIn: 0 })).toBe(0);
    expect(JSON.stringify([openHeadPoints({ at: { xIn: 1, yIn: 1 }, angleRad: 0, weightIn: 0.02, lengthIn: 0 }), gridHeadInk("diamond", { at: { xIn: 1, yIn: 1 }, angleRad: 0, weightIn: 0.02, lengthIn: 0 })])).not.toContain("null");
  });
});
