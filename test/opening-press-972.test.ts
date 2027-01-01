import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { wallScene } from "../src/document/wall-scene.ts";
import { wallSceneAboveSvg, wallShapeParts } from "../src/sheet/wall-svg.ts";

/**
 * KAL-972: a window's press area was its Wall's thickness, about a pixel at Page fit, under a Wall
 * that takes 14. A press on the window's glass moved the whole Wall.
 */
describe("the press on a window", () => {
  it("is as wide as the Wall's, jamb to jamb", () => {
    let doc = applyAction({ document: createProject({ name: "Glass" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "drawWall", sheetId: "B1", a: { xIn: 2, yIn: 5 }, b: { xIn: 8, yIn: 5 }, thicknessIn: 0.04 } });
    const wall = findSheet(doc, "B1")!.shapes[0]!;
    doc = applyAction({ document: doc, action: { type: "editWalls", sheetId: "B1", edit: { op: "addOpening", shapeId: wall.id, kind: "window", offsetIn: 3, widthIn: 0.5 } } });
    const sheet = findSheet(doc, "B1")!;
    const svg = wallSceneAboveSvg(wallScene(sheet), sheet, 100, true);
    // 14 screen px at any zoom, as the Wall's own.
    expect(svg).toContain('d="M475 500 L525 500" style="stroke:transparent;stroke-width:max(14 * var(--screen-px, 1px), 12px)"');
    expect(wallShapeParts(wall, 100).extras).toMatch(/style="stroke-width:max\(14 \* var\(--screen-px, 1px\), /);
  });
});
