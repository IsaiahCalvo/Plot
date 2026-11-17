// Measure's modes as he clicks them: Angle by corner or by two lines, an Area total with a piece
// taken away, and Backspace and Esc. Nothing here changes the document.
import { beforeEach, describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { annotate, annotateInProgress, annotateModes, resetAnnotate } from "../src/sheet/annotate-state.ts";
import { measureReadout } from "../src/sheet/annotate-overlay.ts";
import { finishMeasure, keepMeasureAction, measureClick, undoMeasurePoint } from "../src/sheet/measure-ui.ts";

type P = { xIn: number; yIn: number };
const plan = newProjectDocument({ name: "Measure" }).sections.find((section) => section.letter === "B")!.sheets[0]!;
const stroke = { weightIn: 0.015, dash: [], color: "#000000" };
const line = (id: string, a: P, b: P) => ({ id, layerId: "layer-markup", stroke, geom: { kind: "line", a, b } });
const rect = (id: string, a: P, b: P) => ({ id, layerId: "layer-markup", stroke, geom: { kind: "rectangle", a, b } });
const sheet = {
  ...plan,
  viewport: { ...plan.viewport, underlay: null },
  shapes: [
    line("wall", { xIn: 2, yIn: 2 }, { xIn: 10, yIn: 2 }),
    line("slant", { xIn: 3, yIn: 3 }, { xIn: 6, yIn: 6 }),
    rect("room", { xIn: 12, yIn: 2 }, { xIn: 16, yIn: 6 }),
    rect("closet", { xIn: 13, yIn: 3 }, { xIn: 14, yIn: 4 }),
  ],
} as unknown as Sheet;
const pick = { snap: null, apertureIn: 0.1 };

beforeEach(() => {
  resetAnnotate(sheet.id);
  annotateModes.areaSign = "add";
});

describe("Measure's Angle mode", () => {
  beforeEach(() => {
    annotateModes.measure = "angle";
  });

  it("takes a corner and two points", () => {
    measureClick(sheet, { xIn: 20, yIn: 8 }, 0.05, pick);
    measureClick(sheet, { xIn: 22, yIn: 8 }, 0.05, pick);
    annotate.cursor = { xIn: 20, yIn: 6 };
    expect(measureReadout(sheet)?.text).toBe("90°");
    measureClick(sheet, { xIn: 22, yIn: 6 }, 0.05, pick);
    expect(annotate.done?.kind).toBe("angle");
    expect(measureReadout(sheet)?.text).toBe("45°");
    expect(keepMeasureAction(sheet)).toMatchObject({ type: "drawText", text: "45°" });
  });

  it("takes two lines and measures where they would meet", () => {
    measureClick(sheet, { xIn: 8, yIn: 2.02 }, 0.05, pick);
    expect(annotate.line?.seg.b).toEqual({ xIn: 10, yIn: 2 });
    measureClick(sheet, { xIn: 5, yIn: 5.01 }, 0.05, pick);
    expect(annotate.done?.points[0]).toEqual({ xIn: 2, yIn: 2 });
    expect(measureReadout(sheet)?.text).toBe("45°");
  });

  it("says so for parallel lines or a miss, and Backspace lets go of the first line", () => {
    measureClick(sheet, { xIn: 8, yIn: 2 }, 0.05, pick);
    measureClick(sheet, { xIn: 30, yIn: 30 }, 0.05, pick);
    expect(annotate.note).toMatch(/Click a line/);
    measureClick(sheet, { xIn: 9, yIn: 2 }, 0.05, pick);
    expect(annotate.note).toMatch(/parallel/);
    expect(undoMeasurePoint()).toBe(true);
    expect(annotate.line).toBeNull();
  });
});

describe("Measure's Area total", () => {
  beforeEach(() => {
    annotateModes.measure = "area";
  });

  it("adds a room, takes a closet away and keeps the total", () => {
    measureClick(sheet, { xIn: 15, yIn: 5 }, 0.05, pick);
    expect(measureReadout(sheet)?.text).toBe("16.00 sq in");
    annotateModes.areaSign = "subtract";
    // The closet sits on top, so a click inside it takes the closet.
    measureClick(sheet, { xIn: 13.5, yIn: 3.5 }, 0.05, pick);
    expect(annotate.pieces.map((p) => p.sign)).toEqual([1, -1]);
    expect(measureReadout(sheet)?.text).toBe("Total 15.00 sq in · last −1.00 sq in");
    expect(keepMeasureAction(sheet)).toMatchObject({ text: "Area 15.00 sq in" });
  });

  it("adds an outline he sets point by point, and Backspace takes the last piece off", () => {
    measureClick(sheet, { xIn: 15, yIn: 5 }, 0.05, pick);
    for (const p of [{ xIn: 20, yIn: 10 }, { xIn: 22, yIn: 10 }, { xIn: 22, yIn: 12 }, { xIn: 20, yIn: 12 }]) measureClick(sheet, p, 0.05, pick);
    annotate.cursor = { xIn: 20, yIn: 12 };
    expect(measureReadout(sheet)?.text).toBe("Total 16.00 sq in · this +4.00 sq in");
    expect(finishMeasure()).toBe(true);
    expect(measureReadout(sheet)?.text).toBe("Total 20.00 sq in · last +4.00 sq in");
    expect(undoMeasurePoint()).toBe(true);
    expect(annotate.pieces).toHaveLength(1);
    expect(measureReadout(sheet)?.text).toBe("16.00 sq in");
  });

  it("Esc and a mode switch clear the run", () => {
    measureClick(sheet, { xIn: 15, yIn: 5 }, 0.05, pick);
    expect(annotateInProgress()).toBe(true);
    resetAnnotate(sheet.id);
    expect(annotate.pieces).toEqual([]);
  });
});

describe("Measure's Quick mode", () => {
  it("reads width and height round the pointer, and a click does nothing", () => {
    annotateModes.measure = "quick";
    // Under the closet: the room's walls across, the closet's bottom above.
    annotate.cursor = { xIn: 13.5, yIn: 5 };
    expect(measureReadout(sheet)?.text).toBe('Width 4.00" · Height 2.00"');
    measureClick(sheet, { xIn: 15, yIn: 5 }, 0.05, pick);
    expect(annotateInProgress()).toBe(false);
  });
});
