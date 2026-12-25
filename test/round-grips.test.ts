import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { Point } from "../src/document/geom.ts";
import { quietRoundVertices } from "../src/document/round-grips.ts";
import { shapeBox } from "../src/document/shapes.ts";
import { handlesForShape } from "../src/sheet/handles.ts";

const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });

function rounded(points: Point[], radiusIn: number) {
  const actions: PlotAction[] = [
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawPolyline", sheetId: "B1", points },
  ];
  let document = createProject({ name: "Round Grips" });
  for (const action of actions) document = applyAction({ document, action });
  const id = findSheet(document, "B1")!.shapes[0]!.id;
  document = applyAction({ document, action: { type: "filletPolyline", sheetId: "B1", shapeId: id, radiusIn } });
  return findSheet(document, "B1")!.shapes[0]!;
}

describe("A rounded Polyline corner shows AutoCAD's arc grips, not one per step", () => {
  it("keeps the two ends of each round and its middle, and every sharp corner", () => {
    const shape = rounded([P(1, 6), P(3, 3), P(5, 6), P(7, 3), P(9, 6)], 0.6);
    if (shape.geom.kind !== "polyline") throw new Error("not a Polyline");
    const n = shape.geom.points.length;
    expect(n).toBeGreaterThan(20);
    const quiet = quietRoundVertices(shape.geom.points, false);
    // Three rounds, each now three grips; the two ends of the run stay.
    expect(n - quiet.size).toBe(2 + 3 * 3);
    expect(quiet.has(0)).toBe(false);
    expect(quiet.has(n - 1)).toBe(false);
    const handles = handlesForShape({ shape, box: shapeBox(shape), zoom: 1 });
    expect(handles.filter((h) => h.shape === "vertex")).toHaveLength(11);
    // A ghost only on the straight sides: the four between the rounds and the ends.
    expect(handles.filter((h) => h.shape === "ghost")).toHaveLength(4);
  });

  it("leaves a sharp Polyline and a chamfered one with a grip on every corner", () => {
    const zig = [P(1, 6), P(3, 3), P(5, 6), P(7, 3)];
    expect(quietRoundVertices(zig, false).size).toBe(0);
    const cut = [P(1, 0), P(3, 0), P(4, 1), P(4, 3), P(3, 4), P(1, 4), P(0, 3), P(0, 1)];
    expect(quietRoundVertices(cut, true).size).toBe(0);
  });

  it("keeps a few gentle bends he placed himself", () => {
    const gentle = [P(0, 0), P(2, 0.1), P(4, 0.1), P(6, 0), P(8, 3)];
    expect(quietRoundVertices(gentle, false).size).toBe(0);
  });

  it("gives a ring of gentle bends its four quarter points", () => {
    const ring = Array.from({ length: 48 }, (_, i) => P(5 + 2 * Math.cos((i * Math.PI) / 24), 5 + 2 * Math.sin((i * Math.PI) / 24)));
    expect(48 - quietRoundVertices(ring, true).size).toBe(4);
  });
});
