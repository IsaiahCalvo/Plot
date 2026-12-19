import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { viewportBoxInches, titleBlockScaleLabel, type Sheet } from "../src/document/sheet.ts";
import { scaleOfLabel } from "../src/document/scale.ts";
import { oldFrameBox } from "../src/document/old-frame.ts";
import { canvasTagPt, printedTagPt, printedTagRange } from "../src/document/tag-print.ts";
import { ENLARGED_CAPTION_IN } from "../src/document/enlarged-plans.ts";
import { LINE, sheetIn } from "../src/document/paper-tokens.ts";
import { titleBlockLinesSvg } from "../src/sheet/title-block-lines.ts";
import { detailItems } from "../src/document/detail-layout.ts";
import { detailColumnsOf, typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";

/** The 11x17 layout's follow-ups (2026-10-04, PLOT-11x17.md). */

let school: PlotDocument;
beforeAll(async () => {
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

const sheetOf = (doc: PlotDocument, id: string): Sheet => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === id)!;
type Rect = { xIn: number; yIn: number; widthIn: number; heightIn: number };
const overlaps = (a: Rect, b: Rect): boolean => a.xIn < b.xIn + b.widthIn && b.xIn < a.xIn + a.widthIn && a.yIn < b.yIn + b.heightIn && b.yIn < a.yIn + a.heightIn;

describe("the sample jobs are new 11x17 jobs", () => {
  it("prints on 11x17 with Schneider's tags, and its plans fit their frames at a true scale", () => {
    expect(school.printPaper).toBe("ansiB");
    expect(school.tagSizePt).toBe(13.5);
    expect(school.layout).toBe("11x17");
    for (const id of ["B1", "B2"]) {
      const sheet = sheetOf(school, id);
      const view = viewportBoxInches(sheet);
      const p = sheet.viewport.underlay!.placement;
      expect(p.xIn).toBeGreaterThanOrEqual(0);
      expect(p.yIn).toBeGreaterThanOrEqual(0);
      expect(p.xIn + p.widthIn).toBeLessThanOrEqual(view.w);
      expect(p.yIn + p.heightIn).toBeLessThanOrEqual(view.h);
      expect(sheet.oldFrame).toBeUndefined();
    }
    expect(titleBlockScaleLabel(sheetOf(school, "B1"), "half")).toBe(`3/64" = 1'-0"`);
    // Saved and opened again, nothing moves: it is on the layout already.
    const again = parsePlot(serializePlot(school));
    expect(sheetOf(again, "B1").viewport.underlay!.placement).toEqual(sheetOf(school, "B1").viewport.underlay!.placement);
  });
});

describe("a new view lands in clear paper", () => {
  it("keeps off the plan notes, which sit at the top right", () => {
    const b1 = sheetOf(school, "B1");
    expect(b1.notes).not.toBeNull();
    const after = applyAction({ document: school, action: { type: "enlargedPlan", sheetId: "B1", op: "add", id: "v-new", title: "MDF (120)", crop: { xIn: 26, yIn: 4, widthIn: 2, heightIn: 1.6 } } });
    const view = sheetOf(after, "B1").enlargedPlans!.find((plan) => plan.id === "v-new")!;
    const frame = { ...view, heightIn: view.heightIn + ENLARGED_CAPTION_IN };
    expect(overlaps(frame, b1.notes!)).toBe(false);
    const box = viewportBoxInches(b1);
    expect(view.xIn).toBeGreaterThanOrEqual(box.x);
    expect(view.yIn + frame.heightIn).toBeLessThanOrEqual(box.y + box.h);
    // A second one keeps off the first.
    const two = applyAction({ document: after, action: { type: "enlargedPlan", sheetId: "B1", op: "add", id: "v-two", title: "IDF 1 (110)", crop: { xIn: 12, yIn: 4, widthIn: 2, heightIn: 1.6 } } });
    const second = sheetOf(two, "B1").enlargedPlans!.find((plan) => plan.id === "v-two")!;
    expect(overlaps({ ...second, heightIn: second.heightIn + ENLARGED_CAPTION_IN }, frame)).toBe(false);
    expect(overlaps({ ...second, heightIn: second.heightIn + ENLARGED_CAPTION_IN }, b1.notes!)).toBe(false);
  });

  it("takes the spot the desk found when it gives one", () => {
    const after = applyAction({ document: school, action: { type: "enlargedPlan", sheetId: "B1", op: "add", id: "v-at", title: "MDF", crop: { xIn: 26, yIn: 4, widthIn: 2, heightIn: 1.6 }, at: { xIn: 3, yIn: 3 } } });
    const view = sheetOf(after, "B1").enlargedPlans!.find((plan) => plan.id === "v-at")!;
    expect(view.xIn).toBeCloseTo(3, 6);
    expect(view.yIn).toBeCloseTo(3, 6);
  });
});

describe("the Tags field shows the printed size", () => {
  it("reads 6.19 pt on 11x17 for 13.5 canvas points, and the canvas size on Arch D", () => {
    expect(printedTagPt({ printPaper: "ansiB" }, 13.5)).toBeCloseTo(6.1875, 4);
    expect(printedTagPt({}, 9)).toBeCloseTo(8.25, 6);
    expect(canvasTagPt({ printPaper: "ansiB" }, 6.2)).toBeCloseTo(13.527, 3);
    // The floor: 4.5 pt on 11x17, 1/8 in on Arch D.
    expect(printedTagRange({ printPaper: "ansiB" })).toEqual({ min: 4.5, max: 11 });
    expect(printedTagRange({})).toEqual({ min: 9, max: 22 });
  });
});

/** The Sample School as a job saved before the 11x17 layout: Arch D, 9 pt tags, no layout mark. */
function oldJob(change: (raw: Record<string, any>) => void): PlotDocument {
  const raw = JSON.parse(serializePlot(school)) as Record<string, any>;
  delete raw.layout;
  delete raw.printPaper;
  raw.tagSizePt = 9;
  change(raw);
  return parsePlot(JSON.stringify(raw));
}
const rawSheet = (raw: Record<string, any>, id: string): Record<string, any> => raw.sections.flatMap((s: { sheets: unknown[] }) => s.sheets).find((s: { id: string }) => s.id === id);

describe("an old job opens whole inside the frame, its scale as it was", () => {
  it("keeps the old frame on a Sheet whose plan filled it, so nothing is cut or shrunk", () => {
    const doc = oldJob((raw) => {
      rawSheet(raw, "B1").viewport.underlay.placement = { xIn: 0, yIn: 0.85, widthIn: 32.6, heightIn: 21.73 };
    });
    const b1 = sheetOf(doc, "B1");
    expect(b1.oldFrame).toBe(true);
    expect(viewportBoxInches(b1)).toEqual(oldFrameBox(b1));
    expect(b1.viewport.underlay!.placement).toEqual({ xIn: 0, yIn: 0.85, widthIn: 32.6, heightIn: 21.73 });
    expect(doc.layout).toBe("11x17");
    // Saved, it opens the same: the mark keeps it from being moved twice.
    expect(sheetOf(parsePlot(serializePlot(doc)), "B1").oldFrame).toBe(true);
  });

  it("slides a plan that pokes past the new frame the least it must, Devices with it", () => {
    let deviceY = 0;
    const doc = oldJob((raw) => {
      rawSheet(raw, "B1").viewport.underlay.placement = { xIn: 1, yIn: 2, widthIn: 30, heightIn: 21.2 };
      deviceY = raw.devices.find((d: any) => d.placement.kind === "placed" && d.placement.sheetId === "B1").placement.yIn;
    });
    const b1 = sheetOf(doc, "B1");
    const view = viewportBoxInches(b1);
    const p = b1.viewport.underlay!.placement;
    expect(b1.oldFrame).toBeUndefined();
    const dy = p.yIn - 2;
    expect(dy).toBeCloseTo(view.h - 0.05 - 23.2, 6);
    expect(p.xIn).toBe(1);
    const device = doc.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1")!;
    expect(device.placement.kind === "placed" && device.placement.yIn).toBeCloseTo(deviceY + dy, 6);
  });

  it("says a typed Arch D scale for 11x17 with the same meaning, so walls draw the size they did", () => {
    const doc = oldJob((raw) => {
      const sheet = rawSheet(raw, "B2");
      sheet.viewport.underlay = null;
      sheet.viewport.drawingScale = `1/8" = 1'-0"`;
    });
    const b2 = sheetOf(doc, "B2");
    expect(b2.viewport.drawingScale).toBe(`1" = 17'-5 1/2"`);
    expect(scaleOfLabel(b2.viewport.drawingScale)! / (1 / 96)).toBeCloseTo(1, 3);
    // Arch D prints the 11x17 page 2x (Nov 3), so the old 1:1 1/8" reads its true size there.
    expect(titleBlockScaleLabel(b2, "arch-d")).toBe(`1" = 8'-8 3/4"`);
    expect(titleBlockScaleLabel(b2, "half")).toBe(`1" = 17'-5 1/2"`);
  });

  it("leaves a job made on the layout the day it landed alone (11x17 paper, 13.5 pt tags, no mark)", () => {
    const raw = JSON.parse(serializePlot(school)) as Record<string, any>;
    delete raw.layout;
    rawSheet(raw, "B1").viewport.drawingScale = `1/16" = 1'-0"`;
    const doc = parsePlot(JSON.stringify(raw));
    expect(sheetOf(doc, "B1").viewport.drawingScale).toBe(`1/16" = 1'-0"`);
    expect(doc.layout).toBe("11x17");
  });
});

describe("details and the desk title block", () => {
  it("sets a lone tall detail side by side so its body words reach Schneider's 5.04 pt", () => {
    const t1 = sheetOf(school, "T1");
    const view = viewportBoxInches(t1);
    const items = detailItems({ typicals: typicalsOnDetailSheet(school as never, t1), cableTypes: school.cableTypes, columns: detailColumnsOf(school as never, t1), w: view.w, h: view.h });
    const drawn = items.filter((item) => item.kind === "generated");
    expect(drawn.length).toBe(2);
    for (const item of drawn) expect(item.kind === "generated" ? 5.04 * item.scale * (11 / 24) : 0).toBeGreaterThanOrEqual(5.04);
  });

  it("draws the desk's title block lines at the printed weights, in paper inches", () => {
    const svg = titleBlockLinesSvg();
    expect(svg).toContain(`stroke-width="${Math.round(sheetIn(LINE.frameVisio) * 10000) / 10000}"`);
    const widths = [...svg.matchAll(/<rect x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" fill/g)].map((m) => Math.min(Number(m[1]), Number(m[2])));
    expect(widths.length).toBeGreaterThan(10);
    for (const w of widths) expect(w).toBeCloseTo(sheetIn(LINE.revisionGrid), 3);
  });
});
