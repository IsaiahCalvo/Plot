import { describe, expect, it } from "vitest";
import { evenFloorSplit, RISER_FLOORS_MAX, riserFloorSplit } from "../src/document/riser/riser-pages.ts";

const floors = (n: number, h = 100) => Array.from({ length: n }, () => h);

describe("floors per riser Sheet", () => {
  it("keeps every floor on one Sheet up to the comfortable max when they fit", () => {
    expect(RISER_FLOORS_MAX).toBe(8);
    expect(riserFloorSplit(floors(1), 1000)).toEqual([1]);
    expect(riserFloorSplit(floors(7), 1000)).toEqual([7]);
    expect(riserFloorSplit(floors(8), 1000)).toEqual([8]);
  });

  it("splits 7 floors 4 and 3 when they do not fit, never 6 and 1", () => {
    expect(riserFloorSplit(floors(7), 650)).toEqual([4, 3]);
  });

  it("splits past the max as evenly as it can, the extra floor at the bottom", () => {
    expect(riserFloorSplit(floors(9), 10000)).toEqual([5, 4]);
    expect(riserFloorSplit(floors(17), 10000)).toEqual([6, 6, 5]);
    expect(riserFloorSplit(floors(16), 10000)).toEqual([8, 8]);
  });

  it("never leaves one floor alone when a building takes two or more Sheets", () => {
    for (let n = 2; n <= 40; n += 1) {
      for (const budget of [350, 450, 900, 5000]) {
        const sizes = riserFloorSplit(floors(n), budget);
        expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
        if (sizes.length > 1) expect(Math.min(...sizes)).toBeGreaterThan(1);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        expect(Math.max(...sizes)).toBeLessThanOrEqual(RISER_FLOORS_MAX);
      }
    }
  });

  it("takes more Sheets when a tall floor would not fit", () => {
    expect(riserFloorSplit([100, 100, 500, 100], 600)).toEqual([2, 2]);
    expect(riserFloorSplit([], 600)).toEqual([]);
  });

  it("cuts evenly", () => {
    expect(evenFloorSplit(10, 3)).toEqual([4, 3, 3]);
    expect(evenFloorSplit(3, 5)).toEqual([1, 1, 1]);
  });
});
