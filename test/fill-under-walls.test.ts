import { describe, expect, it } from "vitest";
import { shapesUnderWalls } from "../src/document/fill-paint.ts";
import type { Shape } from "../src/document/shapes.ts";
import { renderShapeLayerHtml } from "../src/sheet/draw-ui.ts";
import { allSheets } from "../src/document/sheet.ts";
import { applyAction } from "../src/document/model.ts";
import { readFileSync } from "node:fs";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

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

  it("is drawn before the walls on the desk, as it prints", () => {
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const sheetId = "B1";
    const sheetOf = (document: typeof school) => allSheets(document).find((sheet) => sheet.id === sheetId)!;
    const lastId = (document: typeof school) => sheetOf(document).shapes.at(-1)!.id;
    let doc = applyAction({ document: school, action: { type: "drawWall", sheetId, a: { xIn: 5, yIn: 20 }, b: { xIn: 6, yIn: 20 } } });
    const wallId = lastId(doc);
    const box = (x: number) => [{ xIn: x, yIn: 19 }, { xIn: x + 3, yIn: 19 }, { xIn: x + 3, yIn: 21 }, { xIn: x, yIn: 21 }];
    doc = applyAction({ document: doc, action: { type: "drawPolygon", sheetId, points: box(4) } });
    const over = lastId(doc);
    doc = applyAction({ document: doc, action: { type: "drawPolygon", sheetId, points: box(12) } });
    const clear = lastId(doc);
    doc = applyAction({ document: doc, action: { type: "setShapeFill", sheetId, shapeIds: [over, clear], fill: "gray" } });
    expect([...shapesUnderWalls(sheetOf(doc).shapes)]).toEqual([over]);
    const html = renderShapeLayerHtml({ sheet: sheetOf(doc), selection: doc.selection, devices: doc.devices, pxPerIn: 96 });
    const at = (id: string) => html.indexOf(`data-shape-id="${id}"`);
    expect(at(over)).toBeGreaterThan(-1);
    expect(at(over)).toBeLessThan(at(wallId));
    expect(at(clear)).toBeGreaterThan(at(over));
    void wallId;
  });
});

describe("snap and edges nobody can see", () => {
  it("does not pull to a borderless Text's box or a Wipeout, and still pulls to a bordered box", async () => {
    const { unseenEdges } = await import("../src/document/snap.ts");
    const text = (background?: string) => ({ id: "t", layerId: "shapes", stroke, geom: { kind: "text", origin: { xIn: 1, yIn: 1 }, widthIn: 1, heightIn: 0.2, text: "GYM", ...(background ? { background } : {}) } }) as unknown as Shape;
    expect(unseenEdges(text())).toBe(true);
    expect(unseenEdges(text("white"))).toBe(true);
    expect(unseenEdges(text("border"))).toBe(false);
    expect(unseenEdges({ ...square("w", 0), wipeout: true } as Shape)).toBe(true);
    expect(unseenEdges({ ...square("bar", 0, { kind: "solid", color: "#000000" } as Shape["fill"]), wipeout: true } as Shape)).toBe(false);
    expect(unseenEdges(square("line", 0))).toBe(false);
  });
});
