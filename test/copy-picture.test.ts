import { describe, expect, it } from "vitest";
import { pictureSize, shownPart } from "../src/sheet/copy-picture.ts";

/** Copy picture: the part of the Page the desk shows, drawn sharp but not huge. */

describe("copy a picture of the view", () => {
  it("cuts the paper to the desk, as fractions of the Page", () => {
    const paper = { left: -200, top: 100, right: 1800, bottom: 1433 };
    const desk = { left: 0, top: 0, right: 1000, bottom: 900 };
    const part = shownPart(paper, desk)!;
    expect(part.x0).toBeCloseTo(0.1, 6);
    expect(part.x1).toBeCloseTo(0.6, 6);
    expect(part.y0).toBeCloseTo(0, 6);
    expect(part.y1).toBeCloseTo(800 / 1333, 6);
    expect(shownPart({ left: 0, top: 0, right: 500, bottom: 300 }, { left: 0, top: 0, right: 1000, bottom: 900 })).toEqual({ x0: 0, y0: 0, x1: 1, y1: 1 });
    expect(shownPart(paper, { left: 2000, top: 0, right: 2400, bottom: 900 })).toBeNull();
  });

  it("draws at 200 pixels to the inch, and keeps a whole 36 x 24 Page under 6000 pixels wide", () => {
    const half = pictureSize({ x0: 0, y0: 0, x1: 0.5, y1: 0.5 }, 17 * 72, 11 * 72);
    expect(half.width).toBe(Math.round(8.5 * 200));
    expect(half.height).toBe(Math.round(5.5 * 200));
    const whole = pictureSize({ x0: 0, y0: 0, x1: 1, y1: 1 }, 36 * 72, 24 * 72);
    expect(whole.width).toBe(6000);
    expect(whole.height).toBe(4000);
  });
});
