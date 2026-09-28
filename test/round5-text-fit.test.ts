import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { parseShape } from "../src/document/shapes.ts";
import { SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_Y_IN, shapeTextHeightIn, wrapShapeText, SHAPE_TEXT_PAD_X_IN } from "../src/document/print-text.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function sheetWith(text: string, widthIn: number, heightIn: number): Doc {
  const d = applyAction({ document: createProject({ name: "Fit" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({ document: d, action: { type: "drawText", sheetId: "B1", origin: P(4, 4), widthIn, heightIn, text } });
}

function textGeom(d: Doc) {
  const geom = findSheet(d, "B1")!.shapes.at(-1)!.geom;
  if (geom.kind !== "text" && geom.kind !== "callout") throw new Error("no text");
  return geom;
}

const LONG = "Main entrance card reader and door contact, see note 4";

describe("Text boxes hold their words at paper size", () => {
  it("a box drawn too short for its words grows to fit them", () => {
    const geom = textGeom(sheetWith(LONG, 1.2, 0.2));
    const lines = wrapShapeText(LONG, 1.2 - SHAPE_TEXT_PAD_X_IN * 2).length;
    expect(lines).toBeGreaterThan(2);
    expect(geom.heightIn).toBeCloseTo(SHAPE_TEXT_PAD_Y_IN * 2 + lines * SHAPE_TEXT_LINE_IN, 3);
  });

  it("a box drawn taller than its words keeps its height", () => {
    expect(textGeom(sheetWith("Roof", 2, 1.5)).heightIn).toBe(1.5);
  });

  it("typing more words grows the box, one step", () => {
    let d = sheetWith("Roof", 1.2, 0.3);
    const id = findSheet(d, "B1")!.shapes.at(-1)!.id;
    d = applyAction({ document: d, action: { type: "editShapeText", sheetId: "B1", shapeId: id, text: LONG } });
    expect(textGeom(d).heightIn).toBeCloseTo(shapeTextHeightIn(LONG, 1.2), 4);
  });

  it("narrowing the box makes it taller rather than cutting words", () => {
    let d = sheetWith(LONG, 3, 0.3);
    const id = findSheet(d, "B1")!.shapes.at(-1)!.id;
    const before = textGeom(d).heightIn;
    d = applyAction({ document: d, action: { type: "resizeShape", sheetId: "B1", shapeId: id, box: { xIn: 4, yIn: 4, widthIn: 1, heightIn: before } } });
    expect(textGeom(d).heightIn).toBeGreaterThan(before);
    expect(textGeom(d).heightIn).toBeCloseTo(shapeTextHeightIn(LONG, textGeom(d).widthIn), 3);
  });

  it("an old file with a box too short for its words opens with the box grown", () => {
    const shape = parseShape({
      id: "t1",
      layerId: "shapes",
      stroke: { weightIn: 0.01, dash: [], color: "#16324f" },
      geom: { kind: "callout", tip: P(1, 1), origin: P(2, 2), widthIn: 1, heightIn: 0.1, text: LONG },
    });
    expect(shape.geom.kind === "callout" && shape.geom.heightIn).toBeCloseTo(shapeTextHeightIn(LONG, 1), 4);
  });
});
