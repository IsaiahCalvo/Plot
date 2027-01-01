import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { geomBox, rotateShapeAbout } from "../src/document/shapes.ts";
import { snapTurn, TURN_MAGNET_DEG } from "../src/sheet/handle-kit.ts";

/**
 * Direct handling beside Survey, round three (2026-11-10): turns, picks of
 * several things, and what a text box does when its pick turns.
 */
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

describe("a turn follows Survey's rule (snapGuides.js snapRotationDegrees)", () => {
  it("lands on whole degrees and settles on a right angle within 4", () => {
    expect(TURN_MAGNET_DEG).toBe(4);
    expect(snapTurn(3.8, 0, {})).toBe(0);
    expect(snapTurn(4.6, 0, {})).toBe(5);
    expect(snapTurn(86.5, 0, {})).toBe(90);
    expect(snapTurn(95, 0, {})).toBe(95);
  });
  it("Shift steps 15 and Alt is free", () => {
    expect(snapTurn(23, 0, { shift: true })).toBe(30);
    expect(snapTurn(3.4, 0, { free: true })).toBe(3.4);
  });
});

describe("a text box in a pick that turns", () => {
  let doc = applyAction({ document: createProject({ name: "Turn" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawText", sheetId: "B1", origin: P(10, 4), widthIn: 2, heightIn: 1, text: "Words" } as PlotAction });
  const text = findSheet(doc, "B1")!.shapes[0]!;
  const middle = (shape: typeof text) => {
    const box = geomBox(shape.geom);
    return P(box.xIn + box.widthIn / 2, box.yIn + box.heightIn / 2);
  };
  it("rides round the pin with the rest, its words still level", () => {
    const turned = rotateShapeAbout(text, 90, P(6, 4.5));
    expect(middle(turned).xIn).toBeCloseTo(6);
    expect(middle(turned).yIn).toBeCloseTo(9.5);
    expect(geomBox(turned.geom).widthIn).toBeCloseTo(geomBox(text.geom).widthIn);
    expect(geomBox(turned.geom).heightIn).toBeCloseTo(geomBox(text.geom).heightIn);
  });
  it("stays put when turned about its own middle", () => {
    expect(rotateShapeAbout(text, 30)).toBe(text);
  });
});
