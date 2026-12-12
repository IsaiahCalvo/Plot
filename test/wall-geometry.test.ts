import { describe, expect, it } from "vitest";
import { wallOutline, wallPieces, type WallInput } from "../src/document/wall-geometry.ts";
import type { Opening, WallGeom } from "../src/document/walls.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function wall(id: string, a: [number, number], b: [number, number], openings: Opening[] = [], thicknessIn = 0.2): WallInput {
  const geom: WallGeom = { kind: "wall", a: P(...a), b: P(...b), thicknessIn, fill: "solid", openings };
  return { id, geom };
}

function door(offsetIn: number, widthIn = 1): Opening {
  return { id: `o${offsetIn}`, kind: "door", layerId: "layer-openings", offsetIn, widthIn, hinge: "start", side: 1 };
}

export function area(ring: readonly { xIn: number; yIn: number }[]): number {
  let sum = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    sum += p.xIn * q.yIn - q.xIn * p.yIn;
  });
  return Math.abs(sum / 2);
}

describe("wall joins", () => {
  it("mitres an L corner into one clean outline with six corners", () => {
    const out = wallOutline([wall("w1", [0, 0], [10, 0]), wall("w2", [10, 0], [10, 6])]);
    expect(out.bodies).toHaveLength(1);
    expect(out.bodies[0]!.rings).toHaveLength(1);
    const ring = out.bodies[0]!.rings[0]!;
    expect(ring).toHaveLength(6);
    // Outer corner at (10.1, -0.1), inner at (9.9, 0.1).
    expect(ring.some((p) => Math.abs(p.xIn - 10.1) < 1e-6 && Math.abs(p.yIn + 0.1) < 1e-6)).toBe(true);
    expect(ring.some((p) => Math.abs(p.xIn - 9.9) < 1e-6 && Math.abs(p.yIn - 0.1) < 1e-6)).toBe(true);
  });

  it("joins a T with no overlap: eight corners, area of both walls less the shared square", () => {
    const out = wallOutline([wall("w1", [0, 0], [10, 0]), wall("w2", [5, 0], [5, 5])]);
    expect(out.bodies).toHaveLength(1);
    const ring = out.bodies[0]!.rings[0]!;
    expect(ring).toHaveLength(8);
    expect(area(ring)).toBeCloseTo(10 * 0.2 + (5 - 0.1) * 0.2, 6);
  });

  it("closes a room: a square ring with the room as its hole", () => {
    const out = wallOutline([
      wall("n", [0, 0], [8, 0]),
      wall("e", [8, 0], [8, 6]),
      wall("s", [8, 6], [0, 6]),
      wall("w", [0, 6], [0, 0]),
    ]);
    expect(out.bodies).toHaveLength(1);
    expect(out.bodies[0]!.rings).toHaveLength(2);
    expect(out.rooms).toHaveLength(1);
    expect(area(out.rooms[0]!)).toBeCloseTo(7.8 * 5.8, 6);
  });

  it("cuts a door out of the wall so its faces break around the hole", () => {
    const out = wallOutline([
      wall("n", [0, 0], [8, 0], [door(4, 1)]),
      wall("e", [8, 0], [8, 6]),
      wall("s", [8, 6], [0, 6]),
      wall("w", [0, 6], [0, 0]),
    ]);
    expect(out.bodies).toHaveLength(1);
    // The hole opens the loop, so the body is one ring with no inside ring.
    expect(out.bodies[0]!.rings).toHaveLength(1);
    // The room is still found from the uncut walls.
    expect(out.rooms).toHaveLength(1);
    expect(area(out.bodies[0]!.rings[0]!)).toBeCloseTo(8.2 * 6.2 - 7.8 * 5.8 - 1 * 0.2, 4);
  });

  it("joins a plus-shaped cross cleanly around a hub", () => {
    const out = wallOutline([
      wall("a", [5, 5], [10, 5]),
      wall("b", [5, 5], [5, 10]),
      wall("c", [5, 5], [0, 5]),
      wall("d", [5, 5], [5, 0]),
    ]);
    expect(out.bodies).toHaveLength(1);
    expect(out.bodies[0]!.rings[0]).toHaveLength(12);
    expect(area(out.bodies[0]!.rings[0]!)).toBeCloseTo(10 * 0.2 * 2 - 0.04, 6);
  });

  it("mitres a 45 degree corner without a notch", () => {
    const out = wallOutline([wall("a", [0, 0], [4, 0]), wall("b", [4, 0], [8, 4])]);
    expect(out.bodies).toHaveLength(1);
    expect(out.bodies[0]!.rings[0]).toHaveLength(6);
  });

  it("leaves a free end square", () => {
    const { pieces } = wallPieces([wall("w1", [0, 0], [4, 0])]);
    expect(area(pieces.get("w1")!)).toBeCloseTo(0.8, 6);
  });

  it("leaves two walls that do not touch as two bodies, and an empty sheet as none", () => {
    expect(wallOutline([wall("a", [0, 0], [2, 0]), wall("b", [0, 3], [2, 3])]).bodies).toHaveLength(2);
    expect(wallOutline([]).bodies).toHaveLength(0);
  });
});
