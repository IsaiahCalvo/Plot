import { describe, expect, it } from "vitest";
import { openingMarks, openingPickRing, projectOnWall } from "../src/document/openings.ts";
import { clampOpening, setWallEnd, type Opening, type WallGeom } from "../src/document/walls.ts";

const wall: WallGeom = { kind: "wall", a: { xIn: 0, yIn: 0 }, b: { xIn: 10, yIn: 0 }, thicknessIn: 0.2, fill: "solid", openings: [] };

function opening(patch: Partial<Opening> = {}): Opening {
  return { id: "o", kind: "door", layerId: "layer-openings", offsetIn: 5, widthIn: 1, hinge: "start", side: 1, ...patch };
}

describe("opening symbols", () => {
  it("draws a single door as a leaf standing open from the hinge jamb and its quarter arc", () => {
    const marks = openingMarks(wall, opening());
    expect(marks).toHaveLength(2);
    const [leaf, arc] = marks;
    expect(leaf).toMatchObject({ kind: "line", heavy: true, a: { xIn: 4.5, yIn: 0.1 } });
    if (leaf?.kind !== "line" || arc?.kind !== "arc") throw new Error("bad marks");
    expect(leaf.b.xIn).toBeCloseTo(4.5, 9);
    expect(leaf.b.yIn).toBeCloseTo(1.1, 9);
    expect(arc.r).toBe(1);
    expect(arc.sweepRad).toBeCloseTo(Math.PI / 2, 9);
    expect({ x: arc.cx, y: arc.cy }).toEqual({ x: 4.5, y: 0.1 });
  });

  it("flips to the other face and the other jamb", () => {
    const [leaf] = openingMarks(wall, opening({ side: -1, hinge: "end" }));
    if (leaf?.kind !== "line") throw new Error("bad leaf");
    expect(leaf.a).toEqual({ xIn: 5.5, yIn: -0.1 });
    expect(leaf.b.yIn).toBeCloseTo(-1.1, 9);
  });

  it("draws a pair as two half leaves, a slider as two panels, a window as sill and glass lines", () => {
    expect(openingMarks(wall, opening({ kind: "double" })).filter((m) => m.kind === "arc").map((m) => (m.kind === "arc" ? m.r : 0))).toEqual([0.5, 0.5]);
    expect(openingMarks(wall, opening({ kind: "sliding" })).every((m) => m.kind === "panel")).toBe(true);
    const window = openingMarks(wall, opening({ kind: "window" }));
    expect(window.map((m) => (m.kind === "line" ? m.a.yIn : null))).toEqual([0.1, -0.1, 0]);
  });

  it("picks a door by its hole and its swing", () => {
    const ring = openingPickRing(wall, opening());
    const ys = ring.map((p) => p.yIn);
    expect(Math.min(...ys)).toBeCloseTo(-0.1, 9);
    expect(Math.max(...ys)).toBeCloseTo(1.1, 9);
  });

  it("keeps a hole on its wall and projects a pointer onto the wall", () => {
    expect(clampOpening(opening({ offsetIn: 0 }), 10).offsetIn).toBe(0.5);
    expect(clampOpening(opening({ widthIn: 30 }), 10)).toMatchObject({ widthIn: 10, offsetIn: 5 });
    expect(projectOnWall(wall, { xIn: 3, yIn: -2 })).toEqual({ s: 3, offset: 2, side: -1 });
  });

  it("leaves a door where it was on the plan when the wall start is dragged", () => {
    const moved = setWallEnd({ ...wall, openings: [opening()] }, "a", { xIn: 2, yIn: 0 });
    expect(moved.openings[0]!.offsetIn).toBe(3);
  });
});
