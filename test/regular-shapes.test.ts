import { describe, expect, it } from "vitest";
import { rectangleTurnOf, turnedRectangleCorners } from "../src/document/draw.ts";
import { heightPoint, parseSides, regularPolygonPoints, signedHeight, threePointRectangle } from "../src/document/regular-shapes.ts";
import type { Point } from "../src/document/geom.ts";

const p = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const near = (a: Point, b: Point): void => {
  expect(a.xIn).toBeCloseTo(b.xIn, 9);
  expect(a.yIn).toBeCloseTo(b.yIn, 9);
};
const sameSet = (a: readonly Point[], b: readonly Point[]): void => {
  expect(a.length).toBe(b.length);
  for (const point of a) expect(b.some((other) => Math.hypot(other.xIn - point.xIn, other.yIn - point.yIn) < 1e-9)).toBe(true);
};

describe("threePointRectangle", () => {
  it("draws an upright box from a level side and a height below it", () => {
    const r = threePointRectangle(p(1, 1), p(4, 1), p(2.5, 3));
    expect(r.corners).toEqual([p(1, 1), p(4, 1), p(4, 3), p(1, 3)]);
    expect(r.length).toBe(3);
    expect(r.height).toBe(2);
    expect(r.sideDeg).toBe(0);
  });

  it("takes the height on either side of the first side", () => {
    const below = threePointRectangle(p(0, 0), p(2, 0), p(1, 1));
    const above = threePointRectangle(p(0, 0), p(2, 0), p(1, -1));
    near(below.corners[2], p(2, 1));
    near(above.corners[2], p(2, -1));
    expect(above.height).toBe(1);
  });

  it("only the square distance counts, not where along the side the third click lands", () => {
    const r = threePointRectangle(p(0, 0), p(2, 0), p(9, 0.5));
    near(r.corners[2], p(2, 0.5));
    near(r.corners[3], p(0, 0.5));
  });

  it("turns with the first side, and the turned rectangle Plot stores has the same corners", () => {
    const deg = 30;
    const rad = (deg * Math.PI) / 180;
    const p2 = p(1 + 3 * Math.cos(rad), 1 + 3 * Math.sin(rad));
    const r = threePointRectangle(p(1, 1), p2, p(0, 4));
    expect(r.sideDeg).toBeCloseTo(30, 9);
    expect(r.length).toBeCloseTo(3, 9);
    const turn = rectangleTurnOf(r.sideDeg);
    expect(turn).toBeCloseTo(30, 9);
    sameSet(turnedRectangleCorners(r.a, r.b, turn), r.corners);
  });

  it("a side drawn up the page folds to the same stored turn and still round-trips", () => {
    const r = threePointRectangle(p(2, 2), p(1, 0), p(4, 1));
    const turn = rectangleTurnOf(r.sideDeg);
    expect(turn).toBeGreaterThan(0);
    expect(turn).toBeLessThan(90);
    sameSet(turnedRectangleCorners(r.a, r.b, turn), r.corners);
  });

  it("a square side stores no turn: a plain Rectangle across its opposite corners", () => {
    const r = threePointRectangle(p(0, 0), p(0, 2), p(-1, 1));
    expect(rectangleTurnOf(r.sideDeg)).toBe(0);
    near(r.b, p(-1, 2));
  });
});

describe("heightPoint and signedHeight", () => {
  it("puts a typed height square off the side's end, toward the pointer", () => {
    near(heightPoint(p(0, 0), p(2, 0), p(1, 5), 1.5), p(2, 1.5));
    near(heightPoint(p(0, 0), p(2, 0), p(1, -5), 1.5), p(2, -1.5));
    near(heightPoint(p(0, 0), p(2, 0), null, 1.5), p(2, 1.5));
  });

  it("measures square to the side", () => {
    expect(signedHeight(p(0, 0), p(4, 0), p(3, 2))).toBe(2);
    expect(signedHeight(p(0, 0), p(4, 0), p(3, -2))).toBe(-2);
    expect(signedHeight(p(0, 0), p(0, 0), p(3, -2))).toBe(0);
  });
});

describe("regularPolygonPoints", () => {
  it("inscribed: a hexagon with a corner on the radius point, every corner on the circle", () => {
    const pts = regularPolygonPoints(p(5, 5), p(7, 5), 6, "inscribed");
    expect(pts).toHaveLength(6);
    near(pts[0]!, p(7, 5));
    for (const pt of pts) expect(Math.hypot(pt.xIn - 5, pt.yIn - 5)).toBeCloseTo(2, 9);
    near(pts[3]!, p(3, 5));
  });

  it("circumscribed: the radius point is the middle of a side, and the circle touches every side", () => {
    const pts = regularPolygonPoints(p(0, 0), p(0, -1), 6, "circumscribed");
    const mid = { xIn: (pts[5]!.xIn + pts[0]!.xIn) / 2, yIn: (pts[5]!.yIn + pts[0]!.yIn) / 2 };
    near(mid, p(0, -1));
    for (let i = 0; i < 6; i += 1) {
      const a = pts[i]!;
      const b = pts[(i + 1) % 6]!;
      expect(Math.hypot((a.xIn + b.xIn) / 2, (a.yIn + b.yIn) / 2)).toBeCloseTo(1, 9);
      expect(Math.hypot(a.xIn, a.yIn)).toBeCloseTo(1 / Math.cos(Math.PI / 6), 9);
    }
  });

  it("a triangle has three equal sides", () => {
    const pts = regularPolygonPoints(p(0, 0), p(1, 0), 3, "inscribed");
    const sides = pts.map((a, i) => Math.hypot(pts[(i + 1) % 3]!.xIn - a.xIn, pts[(i + 1) % 3]!.yIn - a.yIn));
    for (const side of sides) expect(side).toBeCloseTo(Math.sqrt(3), 9);
  });

  it("keeps the side count from 3 to 64", () => {
    expect(regularPolygonPoints(p(0, 0), p(1, 0), 2, "inscribed")).toHaveLength(3);
    expect(regularPolygonPoints(p(0, 0), p(1, 0), 99, "inscribed")).toHaveLength(64);
    expect(regularPolygonPoints(p(0, 0), p(1, 0), 8, "circumscribed")).toHaveLength(8);
  });
});

describe("parseSides", () => {
  it("takes whole numbers from 3 to 64 only", () => {
    expect(parseSides("6")).toBe(6);
    expect(parseSides(" 64 ")).toBe(64);
    expect(parseSides("3")).toBe(3);
    expect(parseSides("2")).toBeNull();
    expect(parseSides("65")).toBeNull();
    expect(parseSides("5.5")).toBeNull();
    expect(parseSides("")).toBeNull();
    expect(parseSides("six")).toBeNull();
  });
});
