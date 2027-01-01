import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { parseShape } from "../src/document/shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";

function withArrow() {
  let document = applyAction({
    document: createProject({ name: "Heads" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
  document = applyAction({ document, action: { type: "drawArrow", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 5, yIn: 1 } } });
  return document;
}

describe("arrowhead styles", () => {
  it("stores an open and a circle head and keeps them through a save", () => {
    let document = withArrow();
    const id = findSheet(document, "B1")!.shapes[0]!.id;
    document = applyAction({
      document,
      action: { type: "setShapeStroke", sheetId: "B1", shapeId: id, heads: { start: true, startStyle: "openCircle", end: true, endStyle: "openTriangle" } },
    });
    const shape = findSheet(document, "B1")!.shapes[0]!;
    const again = parseShape(JSON.parse(JSON.stringify(shape)));
    expect(again.geom.kind === "arrow" ? again.geom.heads : null).toMatchObject({ startStyle: "openCircle", endStyle: "openTriangle" });
    const svg = svgForShape(again, 96, false);
    expect(svg).toContain("<circle");
    expect(svg).toMatch(/<polygon[^>]*fill="none"/);
  });

  it("reads an old arrow with no style as solid", () => {
    const shape = findSheet(withArrow(), "B1")!.shapes[0]!;
    expect(shape.geom.kind === "arrow" ? shape.geom.heads.endStyle : "x").toBeUndefined();
    expect(svgForShape(shape, 96, false)).not.toContain("<circle");
  });
});
