import { describe, expect, it } from "vitest";
import { applyAction, createProject, erasedWhole, findSheet } from "../src/document/index.ts";
import { leavesPicked } from "../src/sheet/draft-look.ts";
import { calloutBoxAt, finishSpots, isDragOutTool } from "../src/sheet/draw-ui.ts";
import { TOOL_LETTERS, toolKeyHint } from "../src/shell/tool-labels.ts";

function sheetWith() {
  let document = applyAction({ document: createProject({ name: "Erase Site" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 8 }, b: { xIn: 10, yIn: 8 } } });
  document = applyAction({ document, action: { type: "drawPen", sheetId: "B1", points: Array.from({ length: 41 }, (_, i) => ({ xIn: 2 + i * 0.2, yIn: 4 })) } });
  return document;
}
const shapes = (document: ReturnType<typeof sheetWith>) => findSheet(document, "B1")!.shapes;

type DrawSession = NonNullable<Parameters<typeof finishSpots>[0]>;

describe("KAL-989: Plot's eraser works as Survey's", () => {
  it("cuts Pen ink where the drag passed, at the eraser's edge", () => {
    const next = applyAction({ document: sheetWith(), action: { type: "partialErase", sheetId: "B1", path: [{ xIn: 6, yIn: 3.5 }, { xIn: 6, yIn: 4.5 }] } });
    const pens = shapes(next).filter((shape) => shape.geom.kind === "pen");
    expect(pens).toHaveLength(2);
    const xs = pens.map((shape) => (shape.geom.kind === "pen" ? shape.geom.points.map((point) => point.xIn) : []));
    // Survey's eraser is 20 pt across: 10/72 in each side of the drag.
    expect(Math.max(...xs[0]!)).toBeCloseTo(6 - 10 / 72, 1);
    expect(Math.min(...xs[1]!)).toBeCloseTo(6 + 10 / 72, 1);
    expect(shapes(next).some((shape) => shape.geom.kind === "line")).toBe(true);
  });

  it("takes any other mark whole with Full, and lights the same marks during the drag", () => {
    const document = sheetWith();
    const path = [{ xIn: 6, yIn: 7.5 }, { xIn: 6, yIn: 8.5 }];
    const line = shapes(document).find((shape) => shape.geom.kind === "line")!;
    expect(erasedWhole(findSheet(document, "B1")!, path, true)).toEqual([line.id]);
    expect(shapes(applyAction({ document, action: { type: "partialErase", sheetId: "B1", path, whole: true } })).map((shape) => shape.geom.kind)).toEqual(["pen"]);
  });

  it("changes nothing when the drag meets no mark", () => {
    const document = sheetWith();
    const next = applyAction({ document, action: { type: "partialErase", sheetId: "B1", path: [{ xIn: 12, yIn: 2 }] } });
    expect(shapes(next)).toBe(shapes(document));
  });
});

describe("KAL-989: drawing as in Survey", () => {
  it("leaves a new shape or a Text box picked, but not ink", () => {
    expect(["rectangle", "line", "polygon", "callout", "text"].every(leavesPicked)).toBe(true);
    expect(["pen", "highlighter", "freehand"].some(leavesPicked)).toBe(false);
  });

  it("shows a finish tick on a Polygon's two ends and a Polyline's last point", () => {
    const at = [{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 1 }, { xIn: 2, yIn: 2 }];
    const live = (tool: string, points: typeof at): DrawSession => ({ tool, points }) as unknown as DrawSession;
    expect(finishSpots(live("polygon", at))).toEqual([at[0], at[2]]);
    expect(finishSpots(live("polygon", at.slice(0, 2)))).toEqual([]);
    expect(finishSpots(live("polyline", at))).toEqual([at[2]]);
    expect(finishSpots(live("line", at.slice(0, 1)))).toEqual([]);
  });

  it("takes a tool with Survey's letters", () => {
    expect(TOOL_LETTERS).toEqual({ v: "select", m: "pan", p: "pen", h: "highlighter", e: "erase", r: "rectangle", o: "circle", g: "polygon", k: "polyline", l: "line", a: "arrow", t: "text", q: "callout" });
    expect(toolKeyHint("rectangle")).toBe("R");
    expect(toolKeyHint("wall")).toBe("W ↵");
  });
});

describe("KAL-989: one drag makes a Callout, as in Survey", () => {
  it("puts the box's top left corner where the drag ends", () => {
    expect(isDragOutTool("callout")).toBe(true);
    const { a, b } = calloutBoxAt({ xIn: 2, yIn: 2 }, { xIn: 5, yIn: 4 });
    expect(a).toEqual({ xIn: 5, yIn: 4 });
    expect(b.xIn - a.xIn).toBeCloseTo(120 / 72);
    expect(b.yIn - a.yIn).toBeCloseTo(32 / 72);
  });

  it("never lets the box cover the arrow point", () => {
    for (const to of [{ xIn: 2.05, yIn: 2 }, { xIn: 1.5, yIn: 1.8 }, { xIn: 0.6, yIn: 1.9 }, { xIn: 1.9, yIn: 1.6 }]) {
      const { a, b } = calloutBoxAt({ xIn: 2, yIn: 2 }, to);
      expect(a.xIn < 2 && b.xIn > 2 && a.yIn < 2 && b.yIn > 2).toBe(false);
    }
  });
});
