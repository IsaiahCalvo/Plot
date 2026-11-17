import { describe, expect, it } from "vitest";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import { cycleStackPick, itemOfKey, pickStack, shapesUnder } from "../src/sheet/stack-pick.ts";

const stroke = defaultStroke({ color: "#000000", weightIn: 0.02 });
const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const rect = (id: string, a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): Shape => ({ id, layerId: LAYER_SHAPES, stroke, geom: { kind: "rectangle", a, b } }) as Shape;
const line = (id: string, a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): Shape => ({ id, layerId: LAYER_SHAPES, stroke, geom: { kind: "line", a, b, mid: null } }) as Shape;

describe("pick cycling for overlapping Shapes", () => {
  // A big room, a desk inside it, and a line across both; drawn in that order, so the line is on top.
  const shapes = [rect("room", p(0, 0), p(10, 10)), rect("desk", p(2, 2), p(6, 6)), line("run", p(0, 4), p(10, 4))];

  it("lists every Shape under the point, strokes first, each top first", () => {
    // On the line and on the desk's left side; inside the room.
    expect(shapesUnder(shapes, p(2, 4), 1)).toEqual(["run", "desk", "room"]);
    // Inside both rectangles, on no stroke: the desk is drawn later, so it comes first.
    expect(shapesUnder(shapes, p(4, 5), 1)).toEqual(["desk", "room"]);
    // Off every Shape.
    expect(shapesUnder(shapes, p(20, 20), 1)).toEqual([]);
  });

  it("puts the Devices on top of the Shapes, once each", () => {
    expect(pickStack(["d1", "d2"], ["run", "desk"])).toEqual(["device:d1", "device:d2", "shape:run", "shape:desk"]);
    expect(itemOfKey("shape:a:b")).toEqual({ kind: "shape", id: "a:b" });
  });

  it("a second click on the same spot steps through the stack and wraps round", () => {
    const stack = pickStack(["d1"], shapesUnder(shapes, p(2, 4), 1));
    const at = { x: 100, y: 200, altKey: false, stack };
    expect(cycleStackPick({ ...at, current: "device:d1" })).toBeNull();
    expect(cycleStackPick({ ...at, current: "device:d1" })).toBe("shape:run");
    expect(cycleStackPick({ ...at, current: "shape:run" })).toBe("shape:desk");
    expect(cycleStackPick({ ...at, current: "shape:desk" })).toBe("shape:room");
    expect(cycleStackPick({ ...at, current: "shape:room" })).toBe("device:d1");
  });

  it("Alt and a click picks the next one at once; a pick outside the stack does not cycle", () => {
    const stack = pickStack([], shapesUnder(shapes, p(4, 5), 1));
    expect(cycleStackPick({ x: 500, y: 500, altKey: true, current: "shape:desk", stack })).toBe("shape:room");
    expect(cycleStackPick({ x: 500, y: 500, altKey: true, current: "shape:other", stack })).toBeNull();
  });
});
