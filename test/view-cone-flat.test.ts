import { describe, expect, it } from "vitest";
import { flatConeFills } from "../src/document/view-cone-flat.ts";

// Hub look pass 22, Clifton B02: five cones down one hall stacked into a dark patch.
const square = (x: number, y: number, side = 2) => [{ xIn: x, yIn: y }, { xIn: x + side, yIn: y }, { xIn: x + side, yIn: y + side }, { xIn: x, yIn: y + side }];
const area = (ring: readonly { xIn: number; yIn: number }[]) => Math.abs(ring.reduce((sum, pt, at) => sum + pt.xIn * ring[(at + 1) % ring.length]!.yIn - ring[(at + 1) % ring.length]!.xIn * pt.yIn, 0)) / 2;

describe("cone fills that do not stack", () => {
  it("joins the cones of one color and tone into one shape", () => {
    const fills = flatConeFills([
      { rings: [square(0, 0)], alpha: 0.1, color: "#1e6fd9" },
      { rings: [square(1, 1)], alpha: 0.1, color: "#1e6fd9" },
    ]);
    expect(fills).toHaveLength(1);
    expect(fills[0]!.rings).toHaveLength(1);
    // Two 2 x 2 squares that share a 1 x 1 corner cover 7, not 8.
    expect(area(fills[0]!.rings[0]!)).toBeCloseTo(7, 6);
  });

  it("keeps another color or tone apart, and a lone cone as it is", () => {
    const fills = flatConeFills([
      { rings: [square(0, 0)], alpha: 0.1, color: "#1e6fd9" },
      { rings: [square(1, 1)], alpha: 0.1, color: "#d91e1e" },
      { rings: [square(1, 1)], alpha: 0.2, color: "#1e6fd9" },
    ]);
    expect(fills).toHaveLength(3);
    expect(fills[0]!.rings[0]).toEqual(square(0, 0));
  });
});
