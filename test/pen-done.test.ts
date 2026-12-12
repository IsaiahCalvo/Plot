import { beforeEach, describe, expect, it } from "vitest";
import { defaultStroke } from "../src/document/shapes.ts";
import { currentDrawSession, ensureDrawSession, finishDraw, resetDrawSession } from "../src/sheet/draw-ui.ts";

function armed(tool: "pen" | "freehand") {
  return ensureDrawSession({ sheetId: "B1", tool, circle: "radius", arc: "3point", stroke: defaultStroke() });
}

beforeEach(() => {
  resetDrawSession();
});

describe("Done on a Pen or Freehand with no stroke", () => {
  it.each(["pen", "freehand"] as const)("%s has nothing to finish, so Done just leaves the tool", (tool) => {
    armed(tool);
    expect(finishDraw()).toBeNull();
    expect(currentDrawSession()).toBeNull();
  });

  it.each(["pen", "freehand"] as const)("%s with a single tap leaves no stray point for the next stroke", (tool) => {
    armed(tool).points.push({ xIn: 1, yIn: 1 });
    expect(finishDraw()).toBeNull();
    expect(armed(tool).points).toEqual([]);
  });

  it("a real stroke still commits", () => {
    armed("pen").points.push({ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 2 });
    expect(finishDraw()).toMatchObject({ type: "drawPen", points: [{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 2 }] });
  });
});
