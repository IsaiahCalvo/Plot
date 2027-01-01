import { describe, expect, it } from "vitest";
import { liveLengthAttr, routeDragPillSvg, routeLengthText, setRouteDrag } from "../src/sheet/cable-length-live.ts";
import type { Sheet } from "../src/document/sheet.ts";

// Isaiah, 2026-10-02: "When I adjust the cable length, I want to see the cable
// length value change dynamically." The words the panel and the drag pill show.

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
// 1/8" = 1'-0": one paper inch is 8 ft.
const scaled = { viewport: { underlay: { source: { page: 1 }, pageScales: [{ page: 1, paperInPerWorldIn: 0.125 / 12 }] } } } as unknown as Sheet;
const unscaled = { viewport: { underlay: null } } as unknown as Sheet;

describe("live cable lengths", () => {
  it("says a route's length in feet, and when there is no scale", () => {
    expect(routeLengthText([p(0, 0), p(4, 0)], scaled)).toBe("32 ft");
    expect(routeLengthText([p(0, 0), p(4, 0), p(4, 1)], scaled)).toBe("40 ft");
    expect(routeLengthText([p(0, 0), p(4, 0)], unscaled)).toBe("No scale");
  });

  it("tags a panel value so a drag can rewrite it", () => {
    expect(liveLengthAttr("pathway", "r1")).toBe('data-live-length="pathway:r1"');
    expect(liveLengthAttr("run", "d-1")).toBe('data-live-length="run:d-1"');
  });

  it("draws the pill only beside the point being dragged", () => {
    const points = [p(0, 0), p(4, 0)];
    const sheet = { ...scaled, id: "B1" } as Sheet;
    expect(routeDragPillSvg("r1", points, sheet, 96, 1)).toBe("");
    setRouteDrag({ pathwayId: "r1", index: 1 });
    expect(routeDragPillSvg("r1", points, sheet, 96, 1)).toContain("32 ft");
    expect(routeDragPillSvg("r2", points, sheet, 96, 1)).toBe("");
    setRouteDrag(null);
    expect(routeDragPillSvg("r1", points, sheet, 96, 1)).toBe("");
  });
});
