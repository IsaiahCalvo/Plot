import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canvasPt, LINE, PAGE_DRAWING_SCALE, PLAN, SHEET, sheetIn, SPACING, TYPE } from "../src/document/paper-tokens.ts";
import { createProject, type PlotDocument } from "../src/document/index.ts";
import { DEFAULT_PRINT_PAPER, halfSizeTransform, paperScaleFrom11x17, sheetCountOnPaper } from "../src/document/print-paper.ts";
import { formatDrawingScale, printedScaleOn, scaleLabelOnPaper, scaleOfLabel, standardScales } from "../src/document/scale.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { scheduleTypePt } from "../src/document/set-schedules/layout.ts";
import { STRIP_HEIGHT_IN, STRIP_RIGHT_IN } from "../src/sheet/title-block-layout.ts";
import { DEFAULT_TAG_PT } from "../src/document/device.ts";
import { setPaper } from "../src/document/print.ts";

type Leaf = { readonly value: unknown };
const tokens = JSON.parse(readFileSync(new URL("../docs/design/schneider-guide/tokens.json", import.meta.url), "utf8")) as Record<string, Record<string, Leaf & Record<string, Leaf>>>;
const value = (group: string, key: string): unknown => tokens[group]![key]!.value;

/** Where a sheet-inch x lands on the 11x17 sheet, in points. */
const onSheetX = (xIn: number): number => halfSizeTransform().tx + xIn * 72 * halfSizeTransform().scale;
const onSheetY = (yIn: number): number => halfSizeTransform().ty + yIn * 72 * halfSizeTransform().scale;

describe("11x17 is the layout size (Isaiah, 2026-10-04)", () => {
  it("keeps the token module equal to the measured Schneider guide", () => {
    for (const key of Object.keys(TYPE) as (keyof typeof TYPE)[]) {
      const leaf = value("type", key);
      const size = typeof leaf === "number" ? leaf : (leaf as { size: number }).size;
      expect(TYPE[key], key).toBeCloseTo(size, 2);
    }
    for (const key of Object.keys(LINE) as (keyof typeof LINE)[]) {
      const leaf = (tokens.line as Record<string, Leaf>)[key]!.value;
      expect(LINE[key], key).toBeCloseTo(typeof leaf === "number" ? leaf : (leaf as { weight: number }).weight, 2);
    }
    expect(SPACING.tableRow).toBe(value("spacing", "tableRow"));
    expect(SHEET.margin).toEqual(value("sheet", "margin"));
    const bubble = (tokens.pages as Record<string, Record<string, Leaf>>).floorPlan!.bubble!.value as { diameter: number; words: number };
    expect(PLAN.bubbleDiameter).toBe(bubble.diameter);
    expect(PLAN.bubbleWords).toBe(bubble.words);
  });

  it("converts 11x17 points to the canvas: one sheet inch is 33 pt, a type size grows by 24/11", () => {
    expect(sheetIn(33)).toBe(1);
    expect(canvasPt(11)).toBeCloseTo(24, 9);
    expect(PAGE_DRAWING_SCALE).toBeCloseTo(24 / 11, 9);
    expect(halfSizeTransform().scale).toBeCloseTo(11 / 24, 9);
  });

  it("sets the frame and the title block at Schneider's margins on 11x17", () => {
    const box = viewportBoxInches({ template: { paper: { name: "Arch D", widthIn: 36, heightIn: 24 } } } as unknown as Sheet);
    expect(onSheetX(box.x)).toBeCloseTo(54, 1);
    expect(onSheetY(box.y)).toBeCloseTo(18, 1);
    expect(onSheetY(box.y + box.h)).toBeCloseTo(774, 1);
    expect(onSheetX(36 - STRIP_RIGHT_IN)).toBeCloseTo(1204.4, 0);
    expect(onSheetX(36 - STRIP_RIGHT_IN - STRIP_HEIGHT_IN) - onSheetX(box.x + box.w)).toBeCloseTo(8.8, 1);
  });

  it("makes 11x17 the paper of a new Project; an old job with no pick stays on Arch D", () => {
    const fresh = createProject({ name: "New School" });
    expect(fresh.printPaper).toBe("ansiB");
    expect(setPaper(fresh)).toBe("half");
    const { printPaper: _gone, ...old } = fresh;
    expect(setPaper(old as PlotDocument)).toBe("arch-d");
    expect(DEFAULT_PRINT_PAPER).toBe("half");
    expect(sheetCountOnPaper(3, "half")).toBe("3 Sheets on 11x17");
    // Cape May, South Amboy (Nov 3): Arch D prints the 11x17 page exactly 2x.
    expect(paperScaleFrom11x17("arch-d")).toBe(2);
  });

  it("states a plan's scale for the paper it prints on, so it measures true on both", () => {
    const sixteenth = standardScales().find((s) => s.label === `1/16" = 1'-0"`)!;
    // 1/16 in to the foot on the printed 11x17 sheet.
    expect(printedScaleOn(sixteenth.paperInPerWorldIn, "half")).toBeCloseTo(1 / 16 / 12, 12);
    expect(formatDrawingScale(sixteenth.paperInPerWorldIn)).toBe(`1/16" = 1'-0"`);
    // The same page on Arch D prints exactly 2x, so 1/16" on 11x17 is 1/8" on Arch D.
    expect(printedScaleOn(sixteenth.paperInPerWorldIn, "arch-d")).toBeCloseTo((1 / 16 / 12) * 2, 12);
    expect(scaleLabelOnPaper(sixteenth.paperInPerWorldIn, "arch-d")).toBe(`1/8" = 1'-0"`);
    expect(scaleOfLabel(`1/16" = 1'-0"`)).toBeCloseTo(sixteenth.paperInPerWorldIn, 12);
    // Every standard 11x17 scale stays standard on Arch D: 3/64" becomes 3/32".
    const sixtyFourth = standardScales().find((s) => s.label === `3/64" = 1'-0"`)!;
    expect(scaleLabelOnPaper(sixtyFourth.paperInPerWorldIn, "arch-d")).toBe(`3/32" = 1'-0"`);
    // A plan an old job drew 1:1 at 1/8" on Arch D now prints 11/12 of that there (2x the 11x17 page), and its true scale on 11x17.
    expect(scaleLabelOnPaper(1 / 8 / 12, "arch-d")).toBe(`1" = 8'-8 3/4"`);
    expect(scaleLabelOnPaper(1 / 8 / 12, "half")).toBe(`1" = 17'-5 1/2"`);
  });

  it("prints schedules at Schneider's sizes: 8.24 pt to 13 columns, never under 6.74 pt", () => {
    expect(scheduleTypePt(8) * (11 / 24)).toBeCloseTo(8.24, 2);
    expect(scheduleTypePt(20) * (11 / 24)).toBeCloseTo(6.74, 2);
    expect(scheduleTypePt(20) * (11 / 24)).toBeGreaterThanOrEqual(TYPE.minimumOnSchedules);
  });

  it("gives a new job plan tags near Schneider's 6.3 pt on 11x17", () => {
    expect(DEFAULT_TAG_PT * (11 / 24)).toBeGreaterThan(6);
    expect(DEFAULT_TAG_PT * (11 / 24)).toBeLessThan(6.6);
  });
});
