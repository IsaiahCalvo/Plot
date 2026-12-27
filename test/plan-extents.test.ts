import { describe, expect, it } from "vitest";
import { EXTENTS_FILL, inkShareOf, planExtentsView, type PlanItem } from "../src/sheet/plan-extents.ts";

/** Ctrl 0 inside a Viewport, as AutoCAD's ZOOM Extents: all of the drawing, in the middle of its frame (KAL-1020). */

const LIMITS = { min: 0.01, max: 100 };
const FRAME = { w: 20, h: 10 };
const box = (left: number, top: number, right: number, bottom: number): PlanItem => ({ left, top, right, bottom });

describe("the view that shows the whole plan", () => {
  it("fits the drawing by its tight side and puts its middle in the frame's middle", () => {
    const view = planExtentsView([box(100, 40, 104, 44)], FRAME, LIMITS)!;
    expect(view.zoom).toBeCloseTo((10 * EXTENTS_FILL) / 4, 4);
    expect(view.xIn + 102 * view.zoom).toBeCloseTo(10, 4);
    expect(view.yIn + 42 * view.zoom).toBeCloseTo(5, 4);
  });

  it("fits one way only for Fit width and Fit height", () => {
    const wide = [box(0, 0, 40, 10)];
    expect(planExtentsView(wide, FRAME, LIMITS, "width")!.zoom).toBeCloseTo((20 * EXTENTS_FILL) / 40, 4);
    expect(planExtentsView(wide, FRAME, LIMITS, "height")!.zoom).toBeCloseTo((10 * EXTENTS_FILL) / 10, 4);
  });

  it("keeps the scale it prints at when that is as good a fit, and only centers", () => {
    const items = [box(0, 0, 18, 9)];
    expect(planExtentsView(items, FRAME, LIMITS, undefined, 1)).toEqual({ zoom: 1, xIn: 1, yIn: 0.5 });
    // Half the size is no fit, and neither is one that cuts the plan.
    expect(planExtentsView(items, FRAME, LIMITS, undefined, 0.5)!.zoom).toBeGreaterThan(1);
    expect(planExtentsView(items, FRAME, LIMITS, undefined, 1.3)!.zoom).toBeLessThan(1.1);
  });

  it("leaves room for a Device at its paper size, however small the plan is drawn", () => {
    const at = (x: number, y: number): PlanItem => ({ left: x, top: y, right: x, bottom: y, fixed: { left: 1, top: 0.5, right: 1, bottom: 0.5 } });
    const view = planExtentsView([at(0, 0), at(1000, 0)], FRAME, LIMITS)!;
    expect(1000 * view.zoom + 2).toBeCloseTo(20 * EXTENTS_FILL, 3);
    expect(view.xIn).toBeCloseTo(10 - 500 * view.zoom, 4);
  });

  it("stops at the limits and has no view for an empty plan", () => {
    expect(planExtentsView([box(5, 5, 5, 5)], FRAME, { min: 0.1, max: 8 })!.zoom).toBeCloseTo(8, 6);
    expect(planExtentsView([], FRAME, LIMITS)).toBeNull();
    expect(planExtentsView([box(0, 0, 1, 1)], { w: 0, h: 10 }, LIMITS)).toBeNull();
  });
});

describe("the lines on a floor plan's page", () => {
  const picture = (paper: number, ink: number, faint = paper): Uint8ClampedArray => {
    const rgba = new Uint8ClampedArray(20 * 10 * 4).fill(255);
    for (let i = 0; i < 200; i += 1) rgba.set([paper, paper, paper], i * 4);
    for (let y = 4; y < 8; y += 1) for (let x = 10; x < 15; x += 1) rgba.set([ink, ink, ink], (y * 20 + x) * 4);
    rgba.set([faint, faint, faint], 0);
    return rgba;
  };

  it("leaves out the blank margins, on white paper and on Dark pages", () => {
    const drawn = { left: 0.5, top: 0.4, right: 0.75, bottom: 0.8 };
    expect(inkShareOf(picture(255, 0), 20, 10)).toEqual(drawn);
    expect(inkShareOf(picture(28, 230), 20, 10)).toEqual(drawn);
    // A speck of the picture's own noise is paper.
    expect(inkShareOf(picture(255, 0, 252), 20, 10)).toEqual(drawn);
  });

  it("reads only the part a crop leaves on show, and finds nothing on blank paper", () => {
    expect(inkShareOf(picture(255, 0), 20, 10, { left: 0, top: 0, right: 0.6, bottom: 1 })).toEqual({ left: 0.5, top: 0.4, right: 0.6, bottom: 0.8 });
    expect(inkShareOf(picture(255, 255), 20, 10)).toBeNull();
  });
});
