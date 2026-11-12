import { describe, expect, it } from "vitest";
import { shapesUnderWalls } from "../src/document/fill-paint.ts";
import type { Shape } from "../src/document/shapes.ts";

/** Broken-feel audit, Nov 12: Walls printed hollow under a traced building's gray. */

const stroke = { color: "#131313", weightIn: 0.02, dash: [] };
const square = (id: string, x: number, fill?: Shape["fill"]): Shape =>
  ({ id, layerId: "shapes", stroke, ...(fill ? { fill } : {}), geom: { kind: "polyline", closed: true, points: [{ xIn: x, yIn: 0 }, { xIn: x + 4, yIn: 0 }, { xIn: x + 4, yIn: 4 }, { xIn: x, yIn: 4 }] } }) as unknown as Shape;
const wall = { id: "w", layerId: "walls", stroke, geom: { kind: "wall", a: { xIn: 1, yIn: 2 }, b: { xIn: 3, yIn: 2 }, thicknessIn: 0.1, fill: "solid", openings: [] } } as unknown as Shape;

describe("a solid Fill over a Wall", () => {
  it("goes under the walls; one clear of every Wall, or with no Fill, keeps its place", () => {
    const gray = { kind: "solid", color: "#bbbbbb" } as Shape["fill"];
    const under = shapesUnderWalls([square("over", 0, gray), square("clear", 10, gray), square("bare", 0), wall]);
    expect([...under]).toEqual(["over"]);
  });

  it("is nothing on a Sheet with no Walls", () => {
    expect(shapesUnderWalls([square("over", 0, { kind: "solid", color: "#bbbbbb" } as Shape["fill"])]).size).toBe(0);
  });
});
