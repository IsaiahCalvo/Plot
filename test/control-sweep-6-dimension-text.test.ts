import { describe, expect, it } from "vitest";
import { dimensionLabelSize } from "../src/sheet/dimension-svg.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";

/**
 * Control sweep 6: a Dimension's Text size changed the saved job and the PDF,
 * but not the desk. Zoomed out, every label sat on one 9 px floor, so 6 pt and
 * 14 pt looked the same. The floor now grows with the pick.
 */
describe("A Dimension label's size on screen", () => {
  const onScreen = (pt: number, zoom: number) => dimensionLabelSize(pt, zoom) * zoom;

  it("reads apart for each Text size at the zoom a Sheet opens at", () => {
    const sizes = [6, 8, 10, 12, 14].map((pt) => onScreen(pt, 0.31));
    for (let i = 1; i < sizes.length; i += 1) expect(sizes[i]!).toBeGreaterThan(sizes[i - 1]!);
    expect(sizes[1]).toBeCloseTo(9, 5);
    expect(sizes[0]).toBeGreaterThanOrEqual(7);
  });

  it("is paper-true once that reads", () => {
    expect(dimensionLabelSize(14, 2)).toBeCloseTo((14 / 72) * PX_PER_IN, 5);
    expect(dimensionLabelSize(8, 1)).toBeCloseTo((8 / 72) * PX_PER_IN, 5);
  });
});
