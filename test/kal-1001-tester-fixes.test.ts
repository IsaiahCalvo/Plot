import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { erasedWhole } from "../src/document/draw.ts";
import { shapeBox } from "../src/document/shapes.ts";
import { pageScaleOf } from "../src/document/scale.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { shownPlacement } from "../src/document/underlay-clip.ts";
import { turnedPdfBytes } from "../src/document/turn-plan.ts";
import { commandPrompt } from "../src/sheet/draw-ui.ts";

/** What a second tester found when they used Plot's drawing page beside Survey's (KAL-1001, Dec 24). */
const job = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;

async function rotate(doc: PlotDocument, deg: 90 | -90): Promise<PlotDocument> {
  return applyAction({ document: doc, action: { type: "turnPlan", sheetId: "B1", deg, bytesBase64: await turnedPdfBytes(b1(doc).viewport.underlay!, deg), fit: true } });
}

function marked(): PlotDocument {
  return applyAction({ document: job(), action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 3 } } });
}

describe("Rotate on the desk keeps the plan and its marks on the page", () => {
  it("fits a wide plan turned upright, with the mark in the corner", async () => {
    const next = b1(await rotate(marked(), 90));
    const view = viewportBoxInches(next);
    const plan = shownPlacement(next.viewport.underlay!);
    const mark = shapeBox(next.shapes.at(-1)!);
    for (const box of [plan, mark]) {
      expect(box.xIn).toBeGreaterThanOrEqual(-0.02);
      expect(box.yIn).toBeGreaterThanOrEqual(-0.02);
      expect(box.xIn + box.widthIn).toBeLessThanOrEqual(view.w + 0.02);
      expect(box.yIn + box.heightIn).toBeLessThanOrEqual(view.h + 0.02);
    }
    expect(plan.heightIn).toBeGreaterThan(plan.widthIn);
  });

  it("keeps a plan at a standard scale at that scale, turned and turned back", async () => {
    const upright = await rotate(job(), 90);
    const start = await rotate(upright, -90);
    const was = b1(start).viewport.underlay!;
    expect(pageScaleOf(was)?.paperInPerWorldIn).toBeCloseTo(pageScaleOf(b1(upright).viewport.underlay!)!.paperInPerWorldIn, 9);
    const back = b1(await rotate(await rotate(start, 90), -90)).viewport.underlay!;
    expect(shownPlacement(back).widthIn).toBeCloseTo(shownPlacement(was).widthIn, 4);
    expect(pageScaleOf(back)?.label).toBe(pageScaleOf(was)?.label);
  });
});

describe("the Partial eraser", () => {
  it("leaves a shape alone, dragged over or lit, and Full takes it", () => {
    const doc = marked();
    const path = [{ xIn: 2, yIn: 0.8 }, { xIn: 2, yIn: 1.2 }];
    const shape = b1(doc).shapes.at(-1)!;
    expect(erasedWhole(b1(doc), path)).toEqual([]);
    expect(b1(applyAction({ document: doc, action: { type: "partialErase", sheetId: "B1", path } })).shapes).toBe(b1(doc).shapes);
    expect(erasedWhole(b1(doc), path, true)).toEqual([shape.id]);
  });
});

describe("the prompt over the tools", () => {
  it("says how an Ellipse is drawn before the mouse has moved", () => {
    expect(commandPrompt("circle", 0, "box")).toBe("Drag its box, or click the first corner");
    expect(commandPrompt("circle", 0, "radius")).toBe("Set the center");
  });
});
