import { beforeEach, describe, expect, it } from "vitest";
import {
  BOX_GATE_PX,
  bodyInsetIn,
  dragOutPassesGate,
  headSizeIn,
  insetEnd,
  LINE_GATE_PX,
  movedFarEnough,
  nudgeDelta,
  rotationDeg,
  screenPxToInches,
  softSnapAngleDeg,
  solidHeadPoints,
} from "../src/document/drawing-geometry.ts";
import { defaultStroke } from "../src/document/shapes.ts";
import {
  beginDragOut,
  cancelDragOut,
  commitDragOut,
  commitTypedSpan,
  currentDragOut,
  ensureDrawSession,
  resetDrawSession,
  updateDragOut,
} from "../src/sheet/draw-ui.ts";

function armed(tool: "line" | "rectangle") {
  return ensureDrawSession({
    sheetId: "B1",
    tool,
    circle: "radius",
    arc: "3point",
    stroke: defaultStroke(),
  });
}

/** A drag of `screenPx` at this zoom, expressed as the point it lands on. */
function dragTo(zoom: number, screenPx: number) {
  return { xIn: 2 + screenPxToInches(zoom, screenPx), yIn: 2 };
}

beforeEach(() => {
  resetDrawSession();
});

describe("the drag-out gesture", () => {
  it("opens a drag only for a two-point tool and remembers where it started", () => {
    armed("line");
    expect(beginDragOut({ pointerId: 7, point: { xIn: 2, yIn: 2 } })).toBe(true);
    expect(currentDragOut()).toEqual({
      pointerId: 7,
      start: { xIn: 2, yIn: 2 },
      current: { xIn: 2, yIn: 2 },
    });
  });

  it("ignores a move from a second finger", () => {
    armed("line");
    beginDragOut({ pointerId: 7, point: { xIn: 2, yIn: 2 } });
    expect(updateDragOut({ pointerId: 9, point: { xIn: 5, yIn: 5 } })).toBe(false);
    expect(currentDragOut()?.current).toEqual({ xIn: 2, yIn: 2 });
  });

  it("commits a line that passes the gate", () => {
    armed("line");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    const end = dragTo(1, LINE_GATE_PX + 4);
    updateDragOut({ pointerId: 1, point: end });
    const commit = commitDragOut({ pointerId: 1, point: end, zoom: 1 });
    expect(commit).toEqual({ type: "drawLine", a: { xIn: 2, yIn: 2 }, b: end, stroke: defaultStroke() });
  });

  it("keeps a click as the first point and stays armed, saying nothing", () => {
    const session = armed("line");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    const end = dragTo(1, LINE_GATE_PX - 1);
    const commit = commitDragOut({ pointerId: 1, point: end, zoom: 1 });
    expect(commit).toBeNull();
    expect(session.tool).toBe("line");
    expect(session.points).toEqual([{ xIn: 2, yIn: 2 }]);
  });

  it("draws a Line by click, click, as Rayon does", () => {
    armed("line");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    expect(commitDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 }, zoom: 1 })).toBeNull();
    beginDragOut({ pointerId: 2, point: { xIn: 5, yIn: 2 } });
    const commit = commitDragOut({ pointerId: 2, point: { xIn: 5, yIn: 2 }, zoom: 1 });
    expect(commit).toMatchObject({ type: "drawLine", a: { xIn: 2, yIn: 2 }, b: { xIn: 5, yIn: 2 } });
  });

  it("finishes a waiting Line from a typed distance", () => {
    armed("line");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    commitDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 }, zoom: 1 });
    const commit = commitTypedSpan(3, 0);
    expect(commit).toMatchObject({ type: "drawLine", a: { xIn: 2, yIn: 2 } });
    expect(commit && "b" in commit ? commit.b.xIn : 0).toBeCloseTo(5, 6);
  });

  it("throws the waiting point away on cancel", () => {
    const session = armed("line");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    commitDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 }, zoom: 1 });
    expect(cancelDragOut()).toBe(true);
    expect(session.points).toEqual([]);
  });

  it("scales the gate with zoom, so the hand feels the same at 4% and 800%", () => {
    for (const zoom of [0.04, 1, 8]) {
      expect(dragOutPassesGate({ tool: "line", zoom, start: { xIn: 2, yIn: 2 }, current: dragTo(zoom, 4) })).toBe(true);
      expect(dragOutPassesGate({ tool: "line", zoom, start: { xIn: 2, yIn: 2 }, current: dragTo(zoom, 2) })).toBe(false);
      expect(dragOutPassesGate({ tool: "rectangle", zoom, start: { xIn: 2, yIn: 2 }, current: dragTo(zoom, 3) })).toBe(
        true,
      );
      expect(dragOutPassesGate({ tool: "rectangle", zoom, start: { xIn: 2, yIn: 2 }, current: dragTo(zoom, 1) })).toBe(
        false,
      );
    }
  });

  it("gives a box its gate on either axis alone", () => {
    const zoom = 1;
    const tall = { xIn: 2, yIn: 2 + screenPxToInches(zoom, BOX_GATE_PX + 2) };
    expect(dragOutPassesGate({ tool: "rectangle", zoom, start: { xIn: 2, yIn: 2 }, current: tall })).toBe(true);
  });

  it("throws the gesture away on Esc and never commits it", () => {
    armed("rectangle");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    updateDragOut({ pointerId: 1, point: { xIn: 5, yIn: 4 } });
    expect(cancelDragOut()).toBe(true);
    expect(currentDragOut()).toBeNull();
    expect(commitDragOut({ pointerId: 1, point: { xIn: 5, yIn: 4 }, zoom: 1 })).toBeNull();
  });

  it("cannot commit the same drag twice", () => {
    armed("line");
    beginDragOut({ pointerId: 1, point: { xIn: 2, yIn: 2 } });
    const end = { xIn: 5, yIn: 2 };
    expect(commitDragOut({ pointerId: 1, point: end, zoom: 1 })).not.toBeNull();
    expect(commitDragOut({ pointerId: 1, point: end, zoom: 1 })).toBeNull();
  });

  it("reads a small move as a click and a larger one as a drag", () => {
    const from = { xIn: 2, yIn: 2 };
    expect(movedFarEnough(1, from, dragTo(1, 2))).toBe(false);
    expect(movedFarEnough(1, from, dragTo(1, 5))).toBe(true);
  });
});

describe("arrowheads", () => {
  it("holds a 0.18 in floor on a hairline and grows with the stroke", () => {
    const floorIn = screenPxToInches(1, 0.18 * 96);
    expect(floorIn).toBeCloseTo(0.18, 6);
    expect(headSizeIn({ weightIn: 0.005, zoom: 1, lengthIn: 4 })).toBeCloseTo(floorIn, 6);
    expect(headSizeIn({ weightIn: 0.2, zoom: 1, lengthIn: 4 })).toBeCloseTo(0.6, 6);
  });

  it("shrinks the head in inches as he zooms in, so it looks the same size", () => {
    const near = headSizeIn({ weightIn: 0.005, zoom: 8, lengthIn: 4 });
    const far = headSizeIn({ weightIn: 0.005, zoom: 0.25, lengthIn: 4 });
    expect(near).toBeLessThan(far);
  });

  it("holds a head to 3/8 of the line it sits on, and grows it with the line (KAL-1060)", () => {
    expect(headSizeIn({ weightIn: 0.25, zoom: 1, lengthIn: 0.1 })).toBeCloseTo(0.0375, 6);
    expect(headSizeIn({ weightIn: 0.25, zoom: 1, lengthIn: 1 })).toBeCloseTo(0.375, 6);
    expect(headSizeIn({ weightIn: 0.25, zoom: 1, lengthIn: 4 })).toBeCloseTo(0.75, 6);
  });

  it("straddles the endpoint two thirds ahead and one third behind", () => {
    const [base, tip, other] = solidHeadPoints({ at: { xIn: 3, yIn: 1 }, angleRad: 0, sizeIn: 0.3 });
    expect(tip.xIn).toBeCloseTo(3.2, 6);
    expect(base.xIn).toBeCloseTo(2.9, 6);
    expect(other.xIn).toBeCloseTo(2.9, 6);
    expect(base.yIn).toBeCloseTo(0.85, 6);
    expect(other.yIn).toBeCloseTo(1.15, 6);
  });

  it("insets the shaft further for a hollow head than a solid one", () => {
    expect(bodyInsetIn("none", 0.02, 0.3)).toBe(0);
    expect(bodyInsetIn("solid", 0.02, 0.3)).toBeCloseTo(0.1, 6);
    expect(bodyInsetIn("openTriangle", 0.02, 0.3)).toBeCloseTo(0.11, 6);
    expect(bodyInsetIn("openCircle", 0.02, 0.3)).toBeCloseTo(0.16, 6);
  });

  it("pulls the shaft back along its own direction and never past the far end", () => {
    expect(insetEnd({ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }, 1)).toEqual({ xIn: 3, yIn: 0 });
    expect(insetEnd({ xIn: 0, yIn: 0 }, { xIn: 4, yIn: 0 }, 9)).toEqual({ xIn: 0, yIn: 0 });
  });
});

describe("angles and nudges", () => {
  it("soft-engages a rotation within three degrees of a fifteen-degree step", () => {
    expect(softSnapAngleDeg(43)).toBe(45);
    expect(softSnapAngleDeg(46.5)).toBe(45);
    expect(softSnapAngleDeg(38)).toBe(38);
    expect(softSnapAngleDeg(-1)).toBe(0);
  });

  it("measures a rotate drag from the center of the box", () => {
    expect(rotationDeg({ xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 })).toBeCloseTo(0, 6);
    expect(rotationDeg({ xIn: 2, yIn: 2 }, { xIn: 2, yIn: 4 })).toBeCloseTo(90, 6);
  });

  it("nudges a sixteenth, a quarter with Shift, and a sixty-fourth with Ctrl", () => {
    expect(nudgeDelta("ArrowRight", {})).toEqual({ dxIn: 1 / 16, dyIn: 0 });
    expect(nudgeDelta("ArrowLeft", { shiftKey: true })).toEqual({ dxIn: -1 / 4, dyIn: 0 });
    expect(nudgeDelta("ArrowUp", { ctrlKey: true })).toEqual({ dxIn: 0, dyIn: -1 / 64 });
    expect(nudgeDelta("ArrowDown", {})).toEqual({ dxIn: 0, dyIn: 1 / 16 });
    expect(nudgeDelta("Enter", {})).toBeNull();
  });
});
