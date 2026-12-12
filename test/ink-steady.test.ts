import { describe, expect, it } from "vitest";
import { steadyInk } from "../src/document/ink-steady.ts";

const PX = 96;

describe("steadier Pen", () => {
  it("takes the hand's shake out of a straight stroke and drops the points that add nothing", () => {
    // A 2 in stroke sampled every pixel, shaking a pixel up and down.
    const shaky = Array.from({ length: 193 }, (_, i) => ({ xIn: i / PX, yIn: 1 + ((i % 2 ? 1 : -1) * 1) / PX }));
    const steady = steadyInk(shaky, PX);
    const worst = (pts: typeof shaky) => Math.max(...pts.map((pt) => Math.abs(pt.yIn - 1)));
    expect(worst(steady.slice(1, -1))).toBeLessThan(worst(shaky) / 2);
    expect(steady.length).toBeLessThan(shaky.length / 4);
  });

  it("keeps both ends where they were put", () => {
    const pts = [{ xIn: 0, yIn: 0 }, { xIn: 0.01, yIn: 0.004 }, { xIn: 0.02, yIn: -0.003 }, { xIn: 0.5, yIn: 0.2 }];
    const steady = steadyInk(pts, PX);
    expect(steady[0]).toEqual(pts[0]);
    expect(steady.at(-1)).toEqual(pts.at(-1));
  });

  it("keeps a real corner", () => {
    const corner = [
      ...Array.from({ length: 50 }, (_, i) => ({ xIn: i / 50, yIn: 0 })),
      ...Array.from({ length: 51 }, (_, i) => ({ xIn: 1, yIn: i / 50 })),
    ];
    const steady = steadyInk(corner, PX);
    const nearest = Math.min(...steady.map((pt) => Math.hypot(pt.xIn - 1, pt.yIn)));
    // Within a few screen pixels of the corner.
    expect(nearest).toBeLessThan(3 / PX);
  });

  it("leaves two points alone", () => {
    const pts = [{ xIn: 0, yIn: 0 }, { xIn: 1, yIn: 1 }];
    expect(steadyInk(pts, PX)).toEqual(pts);
  });
});
