import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { formatDrawingScale, formatPhysicalScale, scaleLabelOnPaper, scaleOfLabel } from "../src/document/scale.ts";
import { allSheets, titleBlockScaleLabel } from "../src/document/sheet.ts";
import type { PlotDocument } from "../src/document/model.ts";

/** The 11x17 scale words name a standard scale only within 0.2 %, as Arch D's do (ruling 2026-10-06). */

/** Canvas inches per real inch for a scale printed on 11x17 (the canvas prints at 11/24 there). */
const canvas = (printedInPerFoot: number): number => (printedInPerFoot / 12) * (24 / 11);

describe("11x17 scale words", () => {
  it("names a standard scale only when it matches within 0.2 %", () => {
    expect(scaleLabelOnPaper(canvas(1 / 16), "half")).toBe(`1/16" = 1'-0"`);
    expect(scaleLabelOnPaper(canvas((1 / 8) * 1.0015), "half")).toBe(`1/8" = 1'-0"`);
    // 2 % off 1/16" = 1'-0" used to print that name; a scale rule says 1" = 16'-4".
    expect(scaleLabelOnPaper(canvas(12 / (16 * 12 + 4)), "half")).toBe(`1" = 16'-4"`);
    expect(scaleLabelOnPaper(canvas((1 / 8) * 1.01), "half")).not.toBe(`1/8" = 1'-0"`);
    expect(formatDrawingScale(canvas((3 / 32) * 0.985))).toMatch(/^1" = 10'-/);
    // 1" = 21'-4" is 3/64" = 1'-0" exactly, so it keeps the name.
    expect(scaleLabelOnPaper(canvas(12 / 256), "half")).toBe(`3/64" = 1'-0"`);
  });

  it("prints the exact architectural scale off the standard ones, and reads it back", () => {
    const ratio = canvas(12 / (21 * 12 + 4));
    expect(scaleLabelOnPaper(ratio, "half")).toBe(`3/64" = 1'-0"`);
    const odd = canvas(12 / (21 * 12 + 9.875));
    const words = scaleLabelOnPaper(odd, "half");
    expect(words).toBe(`1" = 21'-9 7/8"`);
    expect(scaleOfLabel(words)! / odd).toBeCloseTo(1, 3);
    // Engineering names keep the same rule.
    expect(scaleLabelOnPaper(canvas(12 / 240), "half")).toBe(`1" = 20'-0"`);
    expect(scaleLabelOnPaper(canvas(12 / 245), "half")).toBe(`1" = 20'-5"`);
  });

  it("still reads an architect's own page loosely: it says what the page was drawn at", () => {
    expect(formatPhysicalScale((1 / 8 / 12) * 1.02)).toBe(`1/8" = 1'-0"`);
  });
});

describe("the sample and demo jobs still read sensibly", () => {
  let school: PlotDocument;
  let twoStory: PlotDocument;
  beforeAll(async () => {
    const { sampleSchool, sampleTwoStory } = await import("../scripts/demo/make-site-jobs.ts");
    const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
    school = sampleSchool(plan, readFileSync("scripts/demo/demo-aerial.png"));
    twoStory = sampleTwoStory(plan, plan);
  }, 240_000);

  it("keeps 3/64\" = 1'-0\" on 11x17 and 1\" = 9'-9 3/8\" on Arch D for every plan", () => {
    for (const doc of [school, twoStory]) {
      const plans = allSheets(doc).filter((sheet) => sheet.id.startsWith("B"));
      expect(plans.length).toBeGreaterThan(0);
      for (const sheet of plans) {
        expect(titleBlockScaleLabel(sheet, "half")).toBe(`3/64" = 1'-0"`);
        expect(titleBlockScaleLabel(sheet, "arch-d")).toBe(`1" = 9'-9 3/8"`);
      }
    }
  });
});
