import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import {
  defaultStroke,
  fitShapeToBox,
  geomBox,
  moveShapesOn,
  resizeShapeOn,
  rotateShapeAbout,
  rotateShapeOn,
  setShapeEnd,
  setShapeEndOn,
  shapeBox,
  translateShape,
  type Shape,
} from "../src/document/shapes.ts";

function line(a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): Shape {
  return { id: "s1", layerId: "shapes", geom: { kind: "line", a, b, mid: null }, stroke: defaultStroke() };
}

function rect(xIn: number, yIn: number, widthIn: number, heightIn: number): Shape {
  return {
    id: "r1",
    layerId: "shapes",
    geom: { kind: "rectangle", a: { xIn, yIn }, b: { xIn: xIn + widthIn, yIn: yIn + heightIn } },
    stroke: defaultStroke(),
  };
}

/** A Sheet with one Line on it, drawn the way a drag-out gesture would. */
function withLine(): PlotDocument {
  const created = applyAction({
    document: createProject({ name: "Woodland Library" }),
    action: { type: "createSheet", section: "B", buildingFloor: 1 },
  });
  return applyAction({
    document: created,
    action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
  });
}

function firstShape(document: PlotDocument): Shape {
  const sheet = findSheet(document, "B1");
  const shape = sheet?.shapes[0];
  if (!shape) {
    throw new Error("The fixture lost its Shape");
  }
  return shape;
}

describe("moving a Shape", () => {
  it("carries every point the same distance", () => {
    const moved = translateShape(line({ xIn: 1, yIn: 1 }, { xIn: 3, yIn: 5 }), 2, -1);
    expect(moved.geom).toMatchObject({ a: { xIn: 3, yIn: 0 }, b: { xIn: 5, yIn: 4 } });
  });

  it("carries a bend point along with the line", () => {
    const bent: Shape = {
      ...line({ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }),
      geom: { kind: "line", a: { xIn: 0, yIn: 0 }, b: { xIn: 4, yIn: 0 }, mid: { xIn: 2, yIn: 1 } },
    };
    const moved = translateShape(bent, 1, 1);
    expect(moved.geom).toMatchObject({ mid: { xIn: 3, yIn: 2 } });
  });

  it("moves several Shapes at once and leaves the rest alone", () => {
    const document = withLine();
    const sheet = findSheet(document, "B1")!;
    const nudged = moveShapesOn(sheet, [sheet.shapes[0]!.id], 1, 0);
    expect(geomBox(nudged.shapes[0]!.geom).xIn).toBeCloseTo(3, 6);
  });

  it("refuses to move a Shape that is not on the Sheet", () => {
    const sheet = findSheet(withLine(), "B1")!;
    expect(() => moveShapesOn(sheet, ["nope"], 1, 0)).toThrow(/not on this Page/);
    expect(() => moveShapesOn(sheet, [], 1, 0)).toThrow(/Pick an Annotation/);
  });
});

describe("resizing a Shape", () => {
  it("stretches a rectangle onto the box the handle drag asked for", () => {
    const fitted = fitShapeToBox(rect(2, 2, 4, 2), { xIn: 2, yIn: 2, widthIn: 8, heightIn: 4 });
    expect(geomBox(fitted.geom)).toEqual({ xIn: 2, yIn: 2, widthIn: 8, heightIn: 4 });
  });

  it("scales a circle's radius by the average of the two axes", () => {
    const circle: Shape = {
      id: "c1",
      layerId: "shapes",
      geom: { kind: "circle", cx: 4, cy: 4, r: 1, construction: "radius" },
      stroke: defaultStroke(),
    };
    const fitted = fitShapeToBox(circle, { xIn: 3, yIn: 3, widthIn: 4, heightIn: 2 });
    expect(fitted.geom).toMatchObject({ r: 1.5 });
  });

  it("scales an arrowhead with the Shape, so the head stays in proportion", () => {
    const arrow: Shape = {
      id: "a1",
      layerId: "shapes",
      geom: {
        kind: "arrow",
        a: { xIn: 0, yIn: 0 },
        b: { xIn: 2, yIn: 0 },
        mid: null,
        heads: { start: false, end: true, sizeIn: 0.2 },
      },
      stroke: defaultStroke(),
    };
    const fitted = fitShapeToBox(arrow, { xIn: 0, yIn: 0, widthIn: 4, heightIn: 0 });
    expect((fitted.geom as { heads: { sizeIn: number } }).heads.sizeIn).toBeGreaterThan(0.2);
  });

  it("resizes the Shape named on the Sheet and refuses an unknown id", () => {
    const sheet = findSheet(withLine(), "B1")!;
    const box = { xIn: 2, yIn: 2, widthIn: 8, heightIn: 1 };
    expect(geomBox(resizeShapeOn(sheet, sheet.shapes[0]!.id, box).shapes[0]!.geom).widthIn).toBeCloseTo(8, 6);
    expect(() => resizeShapeOn(sheet, "nope", box)).toThrow(/not on this Page/);
  });
});

describe("rotating a Shape", () => {
  it("turns a line a quarter turn about its own center", () => {
    const turned = rotateShapeAbout(line({ xIn: 2, yIn: 4 }, { xIn: 6, yIn: 4 }), 90);
    expect(turned.geom).toMatchObject({ a: { xIn: 4, yIn: 2 }, b: { xIn: 4, yIn: 6 } });
  });

  it("turns a rectangle into the closed polyline of its rotated corners", () => {
    const turned = rotateShapeAbout(rect(0, 0, 4, 2), 30);
    expect(turned.geom.kind).toBe("polyline");
    expect((turned.geom as { points: readonly unknown[]; closed: boolean }).points).toHaveLength(4);
    expect((turned.geom as { closed: boolean }).closed).toBe(true);
  });

  it("leaves a text box alone, because printed text stays upright", () => {
    const text: Shape = {
      id: "t1",
      layerId: "shapes",
      geom: { kind: "text", origin: { xIn: 1, yIn: 1 }, widthIn: 2, heightIn: 0.5, text: "IDF 2" },
      stroke: defaultStroke(),
    };
    expect(rotateShapeAbout(text, 45)).toBe(text);
  });

  it("comes back to where it started after four quarter turns", () => {
    let shape = line({ xIn: 2, yIn: 4 }, { xIn: 6, yIn: 4 });
    for (let turn = 0; turn < 4; turn += 1) {
      shape = rotateShapeAbout(shape, 90);
    }
    expect(geomBox(shape.geom).xIn).toBeCloseTo(2, 6);
    expect(geomBox(shape.geom).widthIn).toBeCloseTo(4, 6);
  });

  it("rotates the Shape named on the Sheet", () => {
    const sheet = findSheet(withLine(), "B1")!;
    const turned = rotateShapeOn(sheet, sheet.shapes[0]!.id, 90);
    expect(geomBox(turned.shapes[0]!.geom).heightIn).toBeCloseTo(4, 6);
  });
});

describe("dragging one end", () => {
  it("moves the end grabbed and leaves the other where it was", () => {
    const dragged = setShapeEnd(line({ xIn: 1, yIn: 1 }, { xIn: 5, yIn: 1 }), "b", { xIn: 5, yIn: 4 });
    expect(dragged.geom).toMatchObject({ a: { xIn: 1, yIn: 1 }, b: { xIn: 5, yIn: 4 } });
  });

  it("refuses a Shape with no ends to drag", () => {
    expect(() => setShapeEnd(rect(0, 0, 2, 2), "a", { xIn: 1, yIn: 1 })).toThrow(/Line or an Arrow/);
  });

  it("drags an end on the Sheet", () => {
    const sheet = findSheet(withLine(), "B1")!;
    const dragged = setShapeEndOn(sheet, sheet.shapes[0]!.id, "a", { xIn: 2, yIn: 5 });
    expect(dragged.shapes[0]!.geom).toMatchObject({ a: { xIn: 2, yIn: 5 } });
  });
});

describe("one gesture, one Ctrl+Z", () => {
  it("leaves a single step behind after a long drag of skipped frames", () => {
    const history = createHistory();
    let document = withLine();
    history.reset(document);
    const shapeId = firstShape(document).id;
    const before = document;

    for (let frame = 1; frame <= 40; frame += 1) {
      document = applyWithHistory({
        history,
        document,
        action: { type: "bendShape", sheetId: "B1", shapeId, mid: { xIn: 4, yIn: 2 + frame / 100 } },
        label: "Bend Shape",
        policy: "skip",
      });
    }
    expect(history.depth().past).toBe(0);
    expect(history.canUndo()).toBe(false);

    document = applyWithHistory({
      history,
      document,
      action: { type: "bendShape", sheetId: "B1", shapeId, mid: { xIn: 4, yIn: 2.4 } },
      label: "Bend Shape",
    });

    expect(history.depth().past).toBe(1);
    expect(history.undoLabel()).toBe("Bend Shape");
    const undone = history.undo();
    expect(undone?.document).toBe(before);
    expect(history.canUndo()).toBe(false);
    expect(history.redo()?.document).toBe(document);
  });

  it("keeps one step per gesture when he draws, bends, then bends again", () => {
    const history = createHistory();
    let document = withLine();
    history.reset(document);
    const shapeId = firstShape(document).id;
    for (const mid of [{ xIn: 4, yIn: 3 }, { xIn: 4, yIn: 1 }]) {
      document = applyWithHistory({
        history,
        document,
        action: { type: "bendShape", sheetId: "B1", shapeId, mid },
        label: "Bend Shape",
      });
    }
    expect(history.depth()).toEqual({ past: 2, future: 0 });
  });
});
