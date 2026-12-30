import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type Sheet } from "../src/document/index.ts";
import { turnedRectangleCorners } from "../src/document/draw.ts";
import type { Point } from "../src/document/geom.ts";
import { defaultStroke, type Box } from "../src/document/shapes.ts";
import type { SquareGate } from "../src/vendor/survey-feel/squareSnap.js";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import { addDrawPoint, currentDrawSession, ensureDrawSession, resetDrawSession, resolveDrawPoint, setSnapping, type DrawTool } from "../src/sheet/draw-ui.ts";
import { settleDrawnSquare, settleResizedBox, squareLineOf, squarePress } from "../src/sheet/square-snap.ts";

// At zoom 1 one screen px is 1 / PX_PER_IN inches.
const px = (value: number): number => value / PX_PER_IN;
const P = (x: number, y: number): Point => ({ xIn: px(x), yIn: px(y) });
const mouse = { coarse: false, free: false };

const sheet = (): Sheet => findSheet(applyAction({ document: createProject({ name: "Square" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } }), "B1")!;

/** The far corner a box drag from (100, 100) resolves to, in px. */
function drag(tool: DrawTool, w: number, h: number, extra: { shift?: boolean; press?: typeof mouse } = {}): { w: number; h: number; line: boolean } {
  resetDrawSession();
  ensureDrawSession({ sheetId: "B1", tool, circle: "box", arc: "3point", stroke: defaultStroke() });
  addDrawPoint(P(100, 100));
  const { point } = resolveDrawPoint({ cursor: P(100 + w, 100 + h), sheet: sheet(), devices: [], zoom: 1, shift: extra.shift ?? false, press: extra.press ?? mouse });
  return { w: point.xIn * PX_PER_IN - 100, h: point.yIn * PX_PER_IN - 100, line: Boolean(currentDrawSession()?.square) };
}

describe("Drawing settles on a square or circle (KAL-1061)", () => {
  beforeEach(() => setSnapping(true));
  afterEach(() => {
    resetDrawSession();
    setSnapping(true);
  });

  for (const tool of ["rectangle", "circle", "cloud"] as const) {
    it(`a ${tool} close to even sides takes the longer one, and one further off does not`, () => {
      const near = drag(tool, 200, -194);
      expect(near.w).toBeCloseTo(200);
      expect(near.h).toBeCloseTo(-200);
      expect(near.line).toBe(true);
      const far = drag(tool, 200, 180);
      expect(far.h).toBeCloseTo(180);
      expect(far.line).toBe(false);
    });
  }

  it("Alt and Snap off draw freely, and Shift still holds a hard square", () => {
    expect(drag("rectangle", 200, 194, { press: { coarse: false, free: true } }).h).toBeCloseTo(194);
    setSnapping(false);
    expect(drag("rectangle", 200, 194).h).toBeCloseTo(194);
    setSnapping(true);
    const hard = drag("cloud", 200, 90, { shift: true });
    expect(hard.h).toBeCloseTo(200);
    expect(hard.line).toBe(false);
  });

  it("a pen or a finger reaches further than a mouse", () => {
    expect(drag("rectangle", 200, 186).line).toBe(false);
    expect(drag("rectangle", 200, 186, { press: { coarse: true, free: false } }).line).toBe(true);
    expect(squarePress({ pointerType: "pen", altKey: false }).coarse).toBe(true);
    expect(squarePress({ pointerType: "mouse", altKey: true })).toEqual({ coarse: false, free: true });
  });

  it("other box tools are left alone", () => {
    expect(drag("text", 200, 194).h).toBeCloseTo(194);
  });

  it("a Rectangle square to a turned building settles along its own sides", () => {
    const from = P(400, 400);
    const turned = turnedRectangleCorners(from, from, 30);
    expect(turned[0]).toEqual(from);
    const rad = Math.PI / 6;
    const at = (u: number, v: number): Point => P(400 + u * Math.cos(rad) - v * Math.sin(rad), 400 + u * Math.sin(rad) + v * Math.cos(rad));
    const settled = settleDrawnSquare(from, at(200, 193), 30, 1, false);
    expect(settled.point.xIn).toBeCloseTo(at(200, 200).xIn);
    expect(settled.point.yIn).toBeCloseTo(at(200, 200).yIn);
  });
});

describe("Resizing settles on a square or circle (KAL-1061)", () => {
  const box = (x: number, y: number, w: number, h: number): Box => ({ xIn: px(x), yIn: px(y), widthIn: px(w), heightIn: px(h) });
  const settle = (next: Box, extra: Partial<Parameters<typeof settleResizedBox>[0]> = {}) =>
    settleResizedBox({ handle: "br", start: box(100, 100, 200, 120), next, anchor: P(100, 100), gate: null, zoom: 1, coarse: false, heldX: false, heldY: false, ...extra });

  it("a corner takes the longer side and holds the far corner still", () => {
    const right = settle(box(100, 100, 200, 194));
    expect(right.box.heightIn * PX_PER_IN).toBeCloseTo(200);
    expect(right.corner).toBe("br");
    // Pulled through to the other side, it grows up and left.
    const flipped = settle(box(-90, -94, 190, 194));
    expect((flipped.box.xIn + flipped.box.widthIn) * PX_PER_IN).toBeCloseTo(100);
    expect(flipped.box.xIn * PX_PER_IN).toBeCloseTo(-94);
    expect(flipped.corner).toBe("tl");
  });

  it("a side that lines up with another mark stays there", () => {
    const held = settle(box(100, 100, 200, 194), { heldX: true, heldY: true });
    expect(held.corner).toBeNull();
    expect(held.box.heightIn * PX_PER_IN).toBeCloseTo(194);
  });

  it("a shape left a little off square stays so until it is pulled away", () => {
    let gate: SquareGate | null = null;
    const start = box(100, 100, 200, 194);
    const step = (w: number, h: number) => {
      const result = settle(box(100, 100, w, h), { start, gate });
      gate = result.gate;
      return result.corner;
    };
    expect(step(203, 197)).toBeNull();
    expect(step(200, 240)).toBeNull();
    expect(step(200, 196)).toBe("br");
  });

  it("the line runs corner to corner, turned with the shape", () => {
    const line = squareLineOf(box(100, 100, 200, 200), 90, "br");
    expect(line.a.xIn * PX_PER_IN).toBeCloseTo(300);
    expect(line.a.yIn * PX_PER_IN).toBeCloseTo(100);
  });
});
