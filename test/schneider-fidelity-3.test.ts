import { describe, expect, it } from "vitest";
import { supplyLayout } from "../src/document/panel-layout/draw-enclosure.ts";

/** Schneider fidelity, round 3 (docs/ui/build-v4/SCHNEIDER-FIDELITY.md, round 3). */

describe("H views keep the layout that draws largest", () => {
  // A Trove2M2 (21.5 x 27.25 in) with two supplies in their own boxes, in the zone H02 leaves.
  const enc = { w: 21.5, h: 27.25 };
  const boxes = [{ w: 12.36, h: 15.5 }, { w: 12.37, h: 15.5 }];
  const zone = { x: 0.4, y: 1.15, w: 23.7, h: 18.1 };

  it("stacks the supplies beside the enclosure when a row would leave a band at the bottom", () => {
    const row = Math.min(zone.w / (enc.w + 12.36 + 12.37 + 8), (zone.h - 0.6) / enc.h, 0.5);
    const lay = supplyLayout(enc, 1, 1, boxes, zone);
    expect(lay.kind).toBe("column");
    expect(lay.s).toBeGreaterThan(row * 1.1);
    // The column still fits the zone's height.
    expect(15.5 * 2 * lay.s + 4 * lay.s + 0.25).toBeLessThanOrEqual(zone.h - 0.6 + 1e-9);
  });

  it("puts them under the enclosure on a wide, tall zone where that draws larger", () => {
    const lay = supplyLayout(enc, 1, 1, boxes, { x: 0, y: 0, w: 14, h: 60 });
    expect(lay.kind).toBe("under");
  });

  it("keeps the row when there is nothing to move or the row already fills the view", () => {
    expect(supplyLayout(enc, 1, 1, [], zone).kind).toBe("row");
    expect(supplyLayout(enc, 1, 1, boxes, { x: 0, y: 0, w: 80, h: 18 }).kind).toBe("row");
  });
});
