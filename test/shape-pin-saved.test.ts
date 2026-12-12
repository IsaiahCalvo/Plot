import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { defaultStroke, mirrorShapeAbout, parseShape, resizeInFrame, rotateShapeAbout, shapeFrame, shapePinPoint, withShapePin, type Shape } from "../src/document/shapes.ts";
import { pinPosEdit } from "../src/sheet/pin-pos.ts";

/**
 * Visio keeps a shape's pin (LocPinX, LocPinY) in the shape, so it is still
 * there after a save, and it rides along as the shape moves, grows and turns.
 */
const rect: Shape = { id: "r", layerId: "shapes", stroke: defaultStroke(), geom: { kind: "rectangle", a: { xIn: 0, yIn: 0 }, b: { xIn: 4, yIn: 2 } } };
const near = (a: number, b: number, d = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(d);

function withRect() {
  let document = applyAction({ document: createProject({ name: "Pins" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 5, yIn: 3 } } });
  return { document, id: findSheet(document, "B1")!.shapes[0]!.id };
}

describe("a Shape's pin is saved on it", () => {
  it("setShapePin writes it, a save keeps it, and the middle drops it", () => {
    let { document, id } = withRect();
    document = applyAction({ document, action: { type: "setShapePin", sheetId: "B1", shapeId: id, pin: { fx: 0, fy: 1 } } });
    expect(findSheet(document, "B1")!.shapes[0]!.pin).toEqual({ fx: 0, fy: 1 });
    const again = parsePlot(serializePlot(document));
    expect(findSheet(again, "B1")!.shapes[0]!.pin).toEqual({ fx: 0, fy: 1 });
    document = applyAction({ document, action: { type: "setShapePin", sheetId: "B1", shapeId: id, pin: null } });
    expect(findSheet(document, "B1")!.shapes[0]!.pin).toBeUndefined();
  });

  it("the same pin twice changes nothing", () => {
    let { document, id } = withRect();
    document = applyAction({ document, action: { type: "setShapePin", sheetId: "B1", shapeId: id, pin: { fx: 0.2, fy: 0.3 } } });
    expect(applyAction({ document, action: { type: "setShapePin", sheetId: "B1", shapeId: id, pin: { fx: 0.2, fy: 0.3 } } })).toBe(document);
  });

  it("a turn about the pin leaves the pin on its spot, and the shares hold", () => {
    const pinned = withShapePin(rect, { fx: 0, fy: 0 });
    const at = shapePinPoint(pinned);
    const turned = rotateShapeAbout(pinned, 30, at);
    near(shapePinPoint(turned).xIn, at.xIn);
    near(shapePinPoint(turned).yIn, at.yIn);
    near(turned.pin!.fx, 0);
    near(turned.pin!.fy, 0);
  });

  it("a turn about the middle carries the pin round with the Shape", () => {
    const pinned = withShapePin(rect, { fx: 1, fy: 0.5 });
    const before = shapePinPoint(pinned);
    const turned = rotateShapeAbout(pinned, 90, { xIn: 2, yIn: 1 });
    const after = shapePinPoint(turned);
    near(after.xIn, 2 - (before.yIn - 1));
    near(after.yIn, 1 + (before.xIn - 2));
  });

  it("a resize keeps the pin as the same share of the box", () => {
    const pinned = rotateShapeAbout(withShapePin(rect, { fx: 0.25, fy: 0.75 }), 30);
    const frame = shapeFrame(pinned);
    const grown = resizeInFrame(pinned, { ...frame.box, widthIn: frame.box.widthIn * 2 });
    near(grown.pin!.fx, 0.25, 1e-4);
    near(grown.pin!.fy, 0.75, 1e-4);
  });

  it("a mirror moves the pin to its mirrored spot", () => {
    const pinned = withShapePin(rect, { fx: 0, fy: 0.5 });
    const before = shapePinPoint(pinned);
    const flipped = mirrorShapeAbout(pinned, { xIn: 10, yIn: 0 }, { xIn: 10, yIn: 5 });
    near(shapePinPoint(flipped).xIn, 20 - before.xIn);
    near(shapePinPoint(flipped).yIn, before.yIn);
  });

  it("a file pin out of range is held, a damaged one is dropped", () => {
    expect(parseShape({ ...rect, pin: { fx: 9, fy: 0.5 } }).pin).toEqual({ fx: 2.5, fy: 0.5 });
    expect(parseShape({ ...rect, pin: { fx: "a" } }).pin).toBeUndefined();
  });

  it("Pin Pos on a Shape is one undoable action", () => {
    const { document, id } = withRect();
    const action = pinPosEdit({ document, sheetId: "B1", sheetShapes: findSheet(document, "B1")!.shapes, field: { value: "Top-Left", shapeId: id } });
    expect(action).toMatchObject({ type: "setShapePin", sheetId: "B1", shapeId: id });
  });
});

describe("a turned Rectangle starts on its box", () => {
  it("knows a turned Rectangle from a turned four-sided Polyline", async () => {
    const { isTurnedRectangle } = await import("../src/document/shapes.ts");
    const turned = rotateShapeAbout(rect, 30);
    expect(isTurnedRectangle(turned)).toBe(true);
    expect(isTurnedRectangle(rect)).toBe(false);
    const skew: Shape = { ...turned, geom: { kind: "polyline", closed: true, points: [{ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }, { xIn: 5, yIn: 2 }, { xIn: 0, yIn: 2 }] } };
    expect(isTurnedRectangle(skew)).toBe(false);
  });

  it("shows the box by default, and a double-click swaps to the corners and back", async () => {
    const grips = await import("../src/sheet/grip-state.ts");
    grips.syncGripState([]);
    expect(grips.isBoxMode("copy", true)).toBe(true);
    expect(grips.toggleBoxMode("copy", true)).toBe(false);
    expect(grips.isBoxMode("copy", true)).toBe(false);
    expect(grips.toggleBoxMode("copy", true)).toBe(true);
    grips.holdBoxMode("plain");
    expect(grips.isBoxMode("plain")).toBe(true);
    grips.syncGripState(["other"]);
    expect(grips.isBoxMode("plain")).toBe(false);
  });
});
