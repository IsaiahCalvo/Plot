import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { allSheets } from "../src/document/sheet.ts";
import { typicalSheetOf } from "../src/document/detail-sheets.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";
import { FIT_SPECS, fittedStyle, titleFieldFit } from "../src/document/title-block-fit.ts";
import { widthIn } from "../src/document/print-title-block-css.ts";
import { renderFrontSheetSvg } from "../src/sheet/front-sheet-view.ts";
import { sampleSchool, sampleTwoStory } from "../scripts/demo/make-site-jobs.ts";

/**
 * Sheet setup and PDF export pass (2026-10-21): the screen shows what the
 * issued PDF prints. Each case was found by setting the two sample jobs'
 * pages beside their PDF pages.
 */

let school: PlotDocument;
let twoStory: PlotDocument;
beforeAll(() => {
  const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
  school = sampleSchool(plan, readFileSync("scripts/demo/demo-aerial.png"));
  twoStory = sampleTwoStory(plan, plan);
}, 60_000);

const sheet = (doc: PlotDocument, id: string) => allSheets(doc).find((one) => one.id === id)!;

describe("the screen matches the issued PDF", () => {
  it("draws every bubble on a floor plan the Sheet's one size, and no See bubble on a door contact or panel", () => {
    const html = renderDeviceLayerHtml({ document: school, sheetId: "B1", selectedDeviceId: null, pxPerIn: 96 });
    const sizes = new Set([...html.matchAll(/data-bubble-px="([\d.]+)"/g)].map((m) => m[1]));
    expect(html).not.toContain("See ");
    expect(sizes.size).toBe(1);
  });

  it("lists each Typical on the Legend at the detail Sheet the PDF prints it on", () => {
    // The main entry is a plain A1 door since 2026-11-03, so the two door Typicals (A1, the A2 intercom) share L01.
    expect(typicalSheetOf(school, school.typicals.find((t) => typicalCode(t) === "A2")?.id ?? "")).toBe("L01");
    const legend = renderFrontSheetSvg({ document: school, sheet: sheet(school, "A2") });
    const sheets = [...legend.matchAll(/>(L0\d)</g)].map((m) => m[1]);
    expect(sheets).toEqual(["L01", "L01"]);
  });

  it("fits a one-line title block field with room to spare, so the screen does not wrap what the PDF sets on one line", () => {
    const title = "Device Count and Bill of Materials";
    const { scale } = titleFieldFit("drawingTitle", title);
    const style = fittedStyle("drawingTitle", title);
    expect(scale).toBeLessThan(1);
    expect(widthIn(title, style)).toBeLessThan(FIT_SPECS.drawingTitle.widthIn * 0.99);
    const html = titleStripHtml({ sheet: sheet(twoStory, "G7"), document: twoStory });
    expect(html).toContain(`font-size:${style.sizePt}pt`);
  });
});
