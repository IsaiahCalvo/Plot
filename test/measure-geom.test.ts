// Measure's Angle, Area total and Quick modes (AutoCAD MEASUREGEOM; math ported from CADCraft).
import { describe, expect, it } from "vitest";
import { angleAtVertex, angleBetweenLines, areaTotalIn2, lineCrossing, nearestSides, planCrossings, ringCrossings, segmentCrossings } from "../src/document/measure-geom.ts";
import { indexPlanVectors } from "../src/document/underlay-vectors.ts";
import type { Underlay } from "../src/document/underlay.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const square = (x: number, y: number, s: number) => [P(x, y), P(x + s, y), P(x + s, y + s), P(x, y + s)];

describe("angle at a corner", () => {
  it("reads 0 to 180 degrees whichever way round the points go", () => {
    expect(angleAtVertex(P(0, 0), P(1, 0), P(0, 1))).toBeCloseTo(90);
    expect(angleAtVertex(P(0, 0), P(0, 1), P(1, 0))).toBeCloseTo(90);
    expect(angleAtVertex(P(1, 1), P(2, 1), P(0, 1))).toBeCloseTo(180);
    expect(angleAtVertex(P(0, 0), P(1, 0), P(Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6)))).toBeCloseTo(30);
    expect(angleAtVertex(P(0, 0), P(1, 0), P(-1, -1))).toBeCloseTo(135);
  });
});

describe("angle between two lines", () => {
  it("finds where the lines meet, even past their ends", () => {
    expect(lineCrossing({ a: P(0, 0), b: P(1, 0) }, { a: P(3, 1), b: P(3, 2) })).toEqual(P(3, 0));
    expect(lineCrossing({ a: P(0, 0), b: P(1, 0) }, { a: P(0, 1), b: P(5, 1) })).toBeNull();
  });

  it("measures on the side he clicked", () => {
    const wall = { a: P(0, 0), b: P(10, 0) };
    const slant = { a: P(2, 0), b: P(2 + 10 * Math.cos(Math.PI / 4), 10 * Math.sin(Math.PI / 4)) };
    const near = angleBetweenLines(wall, P(8, 0), slant, P(5, 3))!;
    expect(near.vertex.xIn).toBeCloseTo(2);
    expect(near.deg).toBeCloseTo(45);
    // Click the wall on the other side of the corner: the outside angle.
    expect(angleBetweenLines(wall, P(0.5, 0), slant, P(5, 3))!.deg).toBeCloseTo(135);
  });

  it("gives null for parallel lines and falls back to the far end for a click on the corner", () => {
    expect(angleBetweenLines({ a: P(0, 0), b: P(1, 0) }, P(0, 0), { a: P(0, 2), b: P(1, 2) }, P(0, 2))).toBeNull();
    const got = angleBetweenLines({ a: P(0, 0), b: P(4, 0) }, P(0, 0), { a: P(0, 0), b: P(0, 3) }, P(0, 2))!;
    expect(got.a).toEqual(P(4, 0));
    expect(got.deg).toBeCloseTo(90);
  });
});

describe("area running total", () => {
  it("adds and takes away pieces, and can go below zero", () => {
    expect(areaTotalIn2([])).toBe(0);
    const run = [{ points: square(0, 0, 4), sign: 1 as const }, { points: square(1, 1, 1), sign: -1 as const }, { points: square(10, 0, 2), sign: 1 as const }];
    expect(areaTotalIn2(run)).toBeCloseTo(16 - 1 + 4);
    expect(areaTotalIn2([{ points: square(0, 0, 3), sign: -1 }])).toBeCloseTo(-9);
  });
});

describe("quick: nearest line on each side", () => {
  const room = [
    { a: P(1, 1), b: P(9, 1) },
    { a: P(9, 1), b: P(9, 6) },
    { a: P(9, 6), b: P(1, 6) },
    { a: P(1, 6), b: P(1, 1) },
    { a: P(4, 1), b: P(4, 6) }, // a partition
  ];
  const bounds = { x0: 0, y0: 0, x1: 20, y1: 20 };

  it("reads the gaps left, right, up and down to the nearest lines", () => {
    const sides = nearestSides(P(6, 3), segmentCrossings(room, P(6, 3)), bounds);
    expect(sides).toEqual({ left: P(4, 3), right: P(9, 3), up: P(6, 1), down: P(6, 6) });
  });

  it("skips a line right under the pointer and leaves a side with nothing empty", () => {
    const on = nearestSides(P(4, 3), segmentCrossings(room, P(4, 3)), bounds);
    expect(on.left).toEqual(P(1, 3));
    expect(on.right).toEqual(P(9, 3));
    const outside = nearestSides(P(12, 3), segmentCrossings(room, P(12, 3)), bounds);
    expect(outside.right).toBeNull();
    expect(outside.up).toBeNull();
    expect(outside.left).toEqual(P(9, 3));
  });

  it("stops at the Viewport's edge", () => {
    expect(nearestSides(P(6, 3), segmentCrossings(room, P(6, 3)), { x0: 0, y0: 0, x1: 8, y1: 20 }).right).toBeNull();
  });

  it("reads circles and only the drawn part of an arc", () => {
    const cross = ringCrossings([{ cx: 0, cy: 0, r: 2 }], P(0, 0));
    expect(cross.xs.sort((a, b) => a - b)).toEqual([-2, 2]);
    // A quarter arc from +x round to +y (down the page): only its right and lower ends cross.
    const arc = ringCrossings([{ cx: 0, cy: 0, r: 2, startRad: 0, endRad: Math.PI / 2 }], P(0, 0));
    expect(arc.xs).toEqual([2]);
    expect(arc.ys).toEqual([2]);
  });

  it("reads the floor plan's own lines through its placement and crop", () => {
    // A 100 x 50 point page placed 20 in wide at (1, 2): 0.2 in a point. Two upright walls and one level one.
    const vec = indexPlanVectors([20, 0, 20, 50, 70, 0, 70, 50, 0, 40, 100, 40], [1, 1, 1], [], { width: 100, height: 50 });
    const underlay = {
      source: { kind: "pdf", fileName: "a.pdf", mimeType: "application/pdf", bytesBase64: "x", page: 1, pageCount: 1, width: 100, height: 50, unit: "pdfUser" },
      placement: { xIn: 1, yIn: 2, widthIn: 20, heightIn: 10 },
    } as unknown as Underlay;
    const p = P(10, 4); // page (45, 10)
    const sides = nearestSides(p, planCrossings(vec, underlay, p), bounds);
    expect(sides.left!.xIn).toBeCloseTo(5);
    expect(sides.right!.xIn).toBeCloseTo(15);
    expect(sides.down!.yIn).toBeCloseTo(10);
    expect(sides.up).toBeNull();
    // Crop the page to its left half: the right wall is cut off.
    const cropped = { ...underlay, clip: { x0: 0, y0: 0, x1: 50, y1: 50 } } as Underlay;
    expect(nearestSides(p, planCrossings(vec, cropped, p), bounds).right).toBeNull();
  });
});
