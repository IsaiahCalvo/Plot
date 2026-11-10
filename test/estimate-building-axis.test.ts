// A cable with no drawn route is estimated square across the plan. "Square" is the building's, not the Sheet's:
// a plan drawn at an angle read long or short, and turning it upright changed the lengths (hub, look pass 12).
import { describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planAxisDeg, squareAcross } from "../src/document/set-schedules/route-estimate.ts";
import type { Sheet } from "../src/document/sheet.ts";

type P = { xIn: number; yIn: number };
const turn = (p: P, deg: number, about: P = { xIn: 10, yIn: 8 }): P => {
  const r = (deg * Math.PI) / 180;
  const dx = p.xIn - about.xIn, dy = p.yIn - about.yIn;
  return { xIn: about.xIn + dx * Math.cos(r) - dy * Math.sin(r), yIn: about.yIn + dx * Math.sin(r) + dy * Math.cos(r) };
};
const plan = newProjectDocument({ name: "Axis" }).sections.find((section) => section.letter === "B")!.sheets[0]!;
const wall = (a: P, b: P, at: number) => ({ id: `w${at}`, layerId: "layer-walls", stroke: { weightIn: 0.015, dash: [], color: "#000000" }, geom: { kind: "wall", a, b, thicknessIn: 0.07, fill: "solid", openings: [] } });
// A building 12 by 6 in on the Sheet with two cross walls, square to the page.
const upright: [P, P][] = [
  [{ xIn: 4, yIn: 5 }, { xIn: 16, yIn: 5 }], [{ xIn: 16, yIn: 5 }, { xIn: 16, yIn: 11 }], [{ xIn: 16, yIn: 11 }, { xIn: 4, yIn: 11 }], [{ xIn: 4, yIn: 11 }, { xIn: 4, yIn: 5 }],
  [{ xIn: 8, yIn: 5 }, { xIn: 8, yIn: 11 }], [{ xIn: 4, yIn: 8 }, { xIn: 16, yIn: 8 }],
];
const sheetAt = (deg: number): Sheet => ({ ...plan, shapes: upright.map(([a, b], at) => wall(turn(a, deg), turn(b, deg), at)) }) as unknown as Sheet;
const device: P = { xIn: 5, yIn: 6 };
const closet: P = { xIn: 15, yIn: 10 };

describe("an estimate squared to the building", () => {
  it("reads the building's angle from its Walls", () => {
    expect(planAxisDeg(sheetAt(0))).toBeCloseTo(0, 1);
    expect(planAxisDeg(sheetAt(6))).toBeCloseTo(6, 1);
    // A wall and the one square to it are one direction: 6 degrees the other way folds to 84.
    expect(planAxisDeg(sheetAt(-6))).toBeCloseTo(84, 1);
    expect(planAxisDeg(plan)).toBe(0);
  });

  it("gives the same length however the plan is turned on the Sheet", () => {
    const flat = squareAcross(device, closet, sheetAt(0));
    expect(flat).toBeCloseTo(14, 6);
    for (const deg of [-10.2, -6, 5.2, 32, 45, 60]) {
      expect(squareAcross(turn(device, deg), turn(closet, deg), sheetAt(deg))).toBeCloseTo(flat, 2);
    }
  });

  it("keeps the Sheet's own x and y on a plan with no walls and no traced axis", () => {
    expect(squareAcross(turn(device, 6), turn(closet, 6), plan)).toBeCloseTo(Math.abs(turn(device, 6).xIn - turn(closet, 6).xIn) + Math.abs(turn(device, 6).yIn - turn(closet, 6).yIn), 6);
  });
});
