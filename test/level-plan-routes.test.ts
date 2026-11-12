import { describe, expect, it } from "vitest";
import { levelTurnOf, squaredRun } from "../src/document/level-plan.ts";
import { turnPoint, type Point } from "../src/document/shapes.ts";

/** Hub, St Leos B02 to B06 levelled with rotate-plan --by (2026-11-12): routes square to the Sheet came out slanted. */

const run = (...pairs: [number, number][]): Point[] => pairs.map(([xIn, yIn]) => ({ xIn, yIn }));
const turned = (points: Point[], deg: number): Point[] => points.map((point) => turnPoint(point, deg, { xIn: 12, yIn: 9 }));
const square = (points: readonly Point[]): boolean => points.every((p, i) => i === 0 || Math.abs(p.xIn - points[i - 1]!.xIn) < 1e-9 || Math.abs(p.yIn - points[i - 1]!.yIn) < 1e-9);

describe("a levelling turn squares the routes again", () => {
  it("keeps both ends where the turn put them and every leg square, each going the way it went", () => {
    const before = run([3.94, 5.39], [6.61, 5.39], [6.61, 15.2], [7.2, 15.2]);
    const after = turned(before, 4.46);
    const out = squaredRun(before, after);
    expect(out[0]).toEqual(after[0]);
    expect(out[3]).toEqual(after[3]);
    expect(square(out)).toBe(true);
    expect(out[3]!.xIn).toBeGreaterThan(out[2]!.xIn);
    expect(out[2]!.yIn).toBeGreaterThan(out[1]!.yIn);
  });

  it("a short first leg beside a long one keeps its way", () => {
    const before = run([19.92, 9.38], [19.92, 9.83], [9.57, 9.83], [9.57, 12.16]);
    const out = squaredRun(before, turned(before, 6.15));
    expect(square(out)).toBe(true);
    expect(out[1]!.yIn - out[0]!.yIn).toBeGreaterThanOrEqual(0.2 - 1e-9);
  });

  it("leaves a slanted run, and one straight leg, as turned", () => {
    const slant = run([1, 1], [4, 2], [4, 6]);
    expect(squaredRun(slant, turned(slant, 5))).toEqual(turned(slant, 5));
    const one = run([1, 1], [9, 1]);
    expect(squaredRun(one, turned(one, 5))).toEqual(turned(one, 5));
  });

  it("the turn is a clean hundredth", () => {
    expect(levelTurnOf(4.28)).toBe(4.28);
    expect(levelTurnOf(6.15)).toBe(6.15);
    expect(levelTurnOf(-186.2)).toBe(173.8);
  });
});
