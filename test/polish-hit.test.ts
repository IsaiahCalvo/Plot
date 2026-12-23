import { describe, expect, it } from "vitest";
import { defaultStroke, shapeBox, type Shape } from "../src/document/shapes.ts";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import { armPx, KIT_FRAME_PAD_IN } from "../src/sheet/handle-kit.ts";
import {
  adaptiveHandleSpec,
  boxHandles,
  HANDLE_GAP_PX,
  ROTATE_ARM_PX,
  ROTATE_GRAB_R_PX,
  rotateGrabUnits,
} from "../src/sheet/handles.ts";
import {
  grabForPress,
  HIT_FLOOR_PX,
  interiorShapeUnderPointer,
  pickToleranceScreenPx,
  topShapeUnderPointer,
} from "../src/sheet/hit.ts";

/**
 * The three rough edges the integrator left, held down at Fit sheet (25%),
 * actual size (100%) and 400%. Every number here is a screen-pixel number, which
 * is the point: paper units shrink with the camera and hands do not.
 */
const ZOOMS = [0.25, 1, 4];

function rect(xIn: number, yIn: number, widthIn: number, heightIn: number, id = "r1"): Shape {
  return {
    id,
    layerId: "shapes",
    geom: { kind: "rectangle", a: { xIn, yIn }, b: { xIn: xIn + widthIn, yIn: yIn + heightIn } },
    stroke: defaultStroke(),
  };
}

function ellipse(cx: number, cy: number, r: number, id = "c1"): Shape {
  return { id, layerId: "shapes", geom: { kind: "circle", cx, cy, r, construction: "radius" }, stroke: defaultStroke() };
}

function line(ax: number, ay: number, bx: number, by: number, id = "l1"): Shape {
  return {
    id,
    layerId: "shapes",
    geom: { kind: "line", a: { xIn: ax, yIn: ay }, b: { xIn: bx, yIn: by }, mid: null },
    stroke: defaultStroke(),
  };
}

/** A user-unit length back in screen pixels at this zoom. */
const screenPx = (units: number, zoom: number): number => units * zoom;

describe("the rotate handle stands off the body in screen pixels", () => {
  it("sets the stem by Survey's rule: 36 page units below the body, never short of the bottom grabber", () => {
    const shape = rect(1, 1, 4, 3);
    const box = shapeBox(shape);
    for (const zoom of ZOOMS) {
      const rotate = boxHandles({ box, zoom }).find((handle) => handle.id === "mtr");
      expect(rotate).toBeDefined();
      // It is measured from Survey's frame, 2 points below the box.
      const off = (rotate!.yIn - (box.yIn + box.heightIn + KIT_FRAME_PAD_IN)) * PX_PER_IN;
      expect(screenPx(off, zoom)).toBeCloseTo(armPx(adaptiveHandleSpec({ box, zoom }), zoom), 6);
      // Survey: 36 page units at 72 to the inch, so 48 px at Plot's 100% and four times that at 400%.
      expect(screenPx(off, zoom)).toBeGreaterThanOrEqual(Math.min(36, 36 * zoom * (96 / 72)) - 1e-9);
    }
  });

  it("gives the dot a grab radius with a screen-pixel floor that stops short of the body", () => {
    for (const zoom of ZOOMS) {
      const grabPx = screenPx(rotateGrabUnits(zoom), zoom);
      expect(grabPx).toBeGreaterThanOrEqual(ROTATE_GRAB_R_PX);
      expect(grabPx).toBeLessThanOrEqual(ROTATE_ARM_PX - HANDLE_GAP_PX);
    }
  });

  it("hands a press inside the body to the move, and one on the dot to the turn", () => {
    const shape = rect(1, 1, 4, 3);
    const box = shapeBox(shape);
    for (const zoom of ZOOMS) {
      const rotate = boxHandles({ box, zoom }).find((handle) => handle.id === "mtr")!;
      const topCenter = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + 0.01 };
      expect(grabForPress({ handle: "mtr", box, point: topCenter })).toBe("move");
      expect(grabForPress({ handle: "mtr", box, point: { xIn: rotate.xIn, yIn: rotate.yIn } })).toBe("handle");
    }
  });

  it("leaves every other handle its press, because corners straddle the edge", () => {
    const shape = rect(1, 1, 4, 3);
    const box = shapeBox(shape);
    const inside = { xIn: box.xIn + 0.01, yIn: box.yIn + 0.01 };
    expect(grabForPress({ handle: "tl", box, point: inside })).toBe("handle");
    expect(grabForPress({ handle: "mt", box, point: inside })).toBe("handle");
    expect(grabForPress({ handle: null, box, point: inside })).toBe("move");
  });
});

describe("pick tolerance is a screen-pixel floor", () => {
  it("never drops below the spec's 14 screen pixels, at any zoom", () => {
    const weight = defaultStroke().weightIn;
    for (const zoom of ZOOMS) {
      expect(pickToleranceScreenPx(zoom, weight) * 2).toBeGreaterThanOrEqual(HIT_FLOOR_PX - 1e-9);
    }
  });

  it("is the floor exactly when he is zoomed out, so a hairline stays grabbable", () => {
    const weight = defaultStroke().weightIn;
    expect(pickToleranceScreenPx(0.25, weight) * 2).toBeCloseTo(HIT_FLOOR_PX, 6);
  });

  it("picks a line, a rect edge and an ellipse edge from the same distance on screen", () => {
    const shapes = [line(1, 1, 5, 1), rect(1, 3, 4, 2, "r2"), ellipse(3, 8, 1, "c2")];
    for (const zoom of ZOOMS) {
      const near = (units: number): number => units / (PX_PER_IN * zoom);
      // Six screen px off each outline: inside the 7 px half-stroke at every zoom.
      expect(topShapeUnderPointer({ shapes, point: { xIn: 3, yIn: 1 + near(6) }, zoom })?.id).toBe("l1");
      expect(topShapeUnderPointer({ shapes, point: { xIn: 3, yIn: 3 - near(6) }, zoom })?.id).toBe("r2");
      expect(topShapeUnderPointer({ shapes, point: { xIn: 3, yIn: 7 - near(6) }, zoom })?.id).toBe("c2");
    }
  });
});

describe("the middle of a hollow Shape", () => {
  it("picks the Shape when nothing else is within tolerance, at every zoom", () => {
    const shapes = [rect(1, 1, 4, 3, "r3"), ellipse(3, 8, 1.5, "c3")];
    for (const zoom of ZOOMS) {
      expect(interiorShapeUnderPointer({ shapes, point: { xIn: 3, yIn: 2.5 }, zoom })?.id).toBe("r3");
      expect(interiorShapeUnderPointer({ shapes, point: { xIn: 3, yIn: 8 }, zoom })?.id).toBe("c3");
    }
  });

  it("stands down when a stroke is within tolerance, so overlaps still work", () => {
    // A small rect drawn inside a big one. A press on the small rect's edge is a
    // stroke pick; the big rect's interior does not get to answer instead.
    const shapes = [rect(0, 0, 10, 10, "outer"), rect(4, 4, 2, 2, "inner")];
    for (const zoom of ZOOMS) {
      expect(topShapeUnderPointer({ shapes, point: { xIn: 4, yIn: 5 }, zoom })?.id).toBe("inner");
      expect(interiorShapeUnderPointer({ shapes, point: { xIn: 4, yIn: 5 }, zoom })).toBeNull();
      // Well clear of both strokes, the topmost interior holding the press wins.
      expect(interiorShapeUnderPointer({ shapes, point: { xIn: 5, yIn: 5 }, zoom })?.id).toBe("inner");
      expect(interiorShapeUnderPointer({ shapes, point: { xIn: 1.5, yIn: 8.5 }, zoom })?.id).toBe("outer");
    }
  });

  it("says nothing for an open Shape: a line has no inside", () => {
    const shapes = [line(1, 1, 9, 9, "diag")];
    for (const zoom of ZOOMS) {
      expect(interiorShapeUnderPointer({ shapes, point: { xIn: 8, yIn: 2 }, zoom })).toBeNull();
    }
  });
});
