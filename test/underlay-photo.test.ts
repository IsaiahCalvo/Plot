import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import type { Sheet } from "../src/document/sheet.ts";
import {
  planMeasureOfPixels,
  planNeedsCasing,
  settleUnmeasured,
  UNDERLAY_PHOTO_LIFT,
  UNDERLAY_PHOTO_MATRIX,
  UNDERLAY_PHOTO_MUTE,
  underlayDisplayOf,
  underlayLevelsOf,
  underlayWeightOf,
  type PlanMeasure,
} from "../src/document/underlay-display.ts";
import { unmeasuredPlanSteps } from "../src/document/underlay-settle.ts";
import { toneFadedPixels } from "../src/sheet/underlay-tone.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * Second look pass, item 4 (plan tone is uneven): a job placed before Contrast
 * was not measured until someone set each Sheet by hand, and an aerial under
 * Faded printed as one flat gray. A job's unmeasured plans are now settled
 * once when it opens, and a photo takes the Photo tone, which keeps its
 * lights and darks apart.
 */

type Doc = ReturnType<typeof createProject>;
const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));
const sheetOf = (document: Doc, n = 0): Sheet => document.sections.find((section) => section.letter === "B")!.sheets[n]!;

function placed(kind: "pdf" | "image"): Doc {
  const document = applyAction({ document: createProject({ name: "Aerial" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: kind === "pdf"
      ? { type: "placeUnderlay", sheetId: "B1", fileName: "Plan.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(DEMO_PDF), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160 }
      : { type: "placeUnderlay", sheetId: "B1", fileName: "aerial.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 60, g: 90, b: 50 })), sourceWidth: 48, sourceHeight: 32, tone: "faded" },
  });
}

/** The job as an older Plot saved it: no plan carries the measured mark. */
function old(document: Doc): Doc {
  return parsePlot(serializePlot(document).replace(/,\s*"measured": ?true/g, ""));
}

function pixels(width: number, height: number, at: (x: number, y: number) => readonly [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = at(x, y);
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  }
  return data;
}
const whole = (width: number, height: number) => ({ x0: 0, y0: 0, x1: width, y1: height });

describe("telling a photo from a line drawing", () => {
  it("reads white paper with thin lines as a line drawing, and gives its line tone", () => {
    const data = pixels(100, 100, (x) => (x % 10 === 0 ? [120, 120, 120] : [255, 255, 255]));
    const found = planMeasureOfPixels(data, 100, whole(100, 100));
    expect(found.look).toBe("line");
    expect(found.levels).toBeCloseTo(0.47, 2);
  });

  it("reads a page of mid and dark tones as a photo", () => {
    const data = pixels(100, 100, (x, y) => [40 + ((x * 7 + y * 3) % 120), 70 + ((x * 5) % 100), 40 + ((y * 11) % 90)]);
    expect(planMeasureOfPixels(data, 100, whole(100, 100)).look).toBe("photo");
  });

  it("reads paper with colored zones as a colored plan", () => {
    const data = pixels(100, 100, (x) => (x < 20 ? [240, 120, 60] : [255, 255, 255]));
    expect(planMeasureOfPixels(data, 100, whole(100, 100)).look).toBe("colored");
  });
});

describe("what opening an old job does to a plan", () => {
  const photo: PlanMeasure = { look: "photo", levels: 0.3 };
  const gray: PlanMeasure = { look: "line", levels: 0.4 };

  it("turns a Faded photo to Photo, at the opacity it had", () => {
    expect(settleUnmeasured({ tone: "faded", opacity: 0.8, levels: 0.22 }, photo)).toEqual({ tone: "photo", opacity: 0.8, measured: true });
  });

  it("gives a Faded line drawing its measured line tone, and keeps a Contrast already set", () => {
    expect(settleUnmeasured({ tone: "faded", opacity: 1 }, gray)).toEqual({ tone: "faded", opacity: 1, levels: 0.4, measured: true });
    expect(settleUnmeasured({ tone: "faded", opacity: 1, levels: 0.7 }, gray)).toEqual({ tone: "faded", opacity: 1, levels: 0.7, measured: true });
  });

  it("leaves Color as he set it, and a plan it can't draw as it was, both marked", () => {
    expect(settleUnmeasured({ tone: "color", opacity: 0.75 }, photo)).toEqual({ tone: "color", opacity: 0.75, measured: true });
    expect(settleUnmeasured({ tone: "faded", opacity: 1 }, null)).toEqual({ tone: "faded", opacity: 1, measured: true });
  });

  it("does not touch a plan that is already marked", () => {
    const display = { tone: "faded", opacity: 1, measured: true } as const;
    expect(settleUnmeasured(display, photo)).toBe(display);
  });

  it("mends a scan whose paper was once read as ink, and leaves a strong Contrast on white paper alone", () => {
    const washed = { tone: "faded", opacity: 0.6, levels: 0.87, weight: 1, measured: true } as const;
    expect(settleUnmeasured(washed, { look: "line", levels: 0.3, tinted: true })).toEqual({ ...washed, levels: 0.3 });
    expect(settleUnmeasured(washed, { look: "line", levels: 0 })).toBe(washed);
    expect(settleUnmeasured({ ...washed, levels: 0.5 }, { look: "line", levels: 0, tinted: true }).levels).toBe(0.5);
  });

  it("measures each unmeasured plan once, and a second open has nothing to do", async () => {
    let document = old(placed("pdf"));
    expect(underlayDisplayOf(sheetOf(document).viewport.underlay).measured).toBeUndefined();
    let calls = 0;
    const measure = async () => {
      calls += 1;
      return gray;
    };
    const steps = await unmeasuredPlanSteps(document, measure);
    expect(steps).toHaveLength(1);
    for (const action of steps) document = applyAction({ document, action });
    expect(underlayDisplayOf(sheetOf(document).viewport.underlay)).toEqual({ tone: "faded", opacity: 1, levels: 0.4, measured: true });
    const again = parsePlot(serializePlot(document));
    expect(await unmeasuredPlanSteps(again, measure)).toEqual([]);
    expect(calls).toBe(1);
  });

  it("a plan placed now is marked as it goes in", async () => {
    expect(await unmeasuredPlanSteps(placed("pdf"), async () => gray)).toEqual([]);
  });
});

describe("the Photo tone", () => {
  it("lifts black to mid gray, keeps white, and keeps a dark roof and a lawn apart", () => {
    const data = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 40, 40, 40, 255, 110, 140, 90, 255]);
    toneFadedPixels(data, 0, UNDERLAY_PHOTO_MATRIX.split(/\s+/).map(Number));
    expect(data[0]).toBe(Math.round(UNDERLAY_PHOTO_LIFT * 255));
    expect([data[4], data[5], data[6]]).toEqual([255, 255, 255]);
    // Faded would put both of these within a few counts of 190.
    expect(data[13]! - data[9]!).toBeGreaterThan(40);
    // Some of the lawn's green is left.
    expect(data[13]!).toBeGreaterThan(data[12]!);
  });

  it("has no Contrast, and puts the white casing under line work as Color does", () => {
    const document = applyAction({ document: placed("pdf"), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "photo", levels: 0.4 } } });
    expect(underlayLevelsOf(underlayDisplayOf(sheetOf(document).viewport.underlay))).toBe(0);
    expect(planNeedsCasing(sheetOf(document))).toBe(true);
    expect(underlayDisplayOf(sheetOf(parsePlot(serializePlot(document))).viewport.underlay).tone).toBe("photo");
  });

  const text = async (document: Doc): Promise<string> => Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");

  it("prints a vector plan with a part-strength Saturation fill, then a Screen at the lift", async () => {
    const content = await text(applyAction({ document: placed("pdf"), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "photo" } } }));
    const mute = content.indexOf("/ULmute gs 0.5 g");
    const screen = content.indexOf(`/ULscr gs ${UNDERLAY_PHOTO_LIFT} g`);
    expect(mute).toBeGreaterThan(-1);
    expect(screen).toBeGreaterThan(mute);
    expect(content).not.toMatch(/\/ULsat gs/);
    expect(content).toMatch(new RegExp(`/BM /Saturation\\s*/ca ${UNDERLAY_PHOTO_MUTE}|/ca ${UNDERLAY_PHOTO_MUTE}\\s*/BM /Saturation`));
  });

  it("prints a picture plan the same way, with no Decode", async () => {
    const content = await text(applyAction({ document: placed("image"), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "photo" } } }));
    const name = `BMSaturationA${Math.round(UNDERLAY_PHOTO_MUTE * 1000)}`;
    const mute = content.search(new RegExp(`/${name} gs\\s+0\\.5 g\\s`));
    const screen = content.search(new RegExp(`/BMScreen gs\\s+${UNDERLAY_PHOTO_LIFT} g\\s`));
    expect(mute).toBeGreaterThan(-1);
    expect(screen).toBeGreaterThan(mute);
    expect(content).not.toMatch(/\/Decode/);
  });
});

describe("plan line weight (CPC: a hairline plan at the right gray, still too faint)", () => {
  const text = async (document: Doc): Promise<string> => Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  const weighted = (kind: "pdf" | "image", weight: number): Doc => applyAction({ document: placed(kind), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { weight } } });

  it("stores the weight clamped, keeps it through save and open, and stores nothing at 0", () => {
    expect(underlayDisplayOf(sheetOf(weighted("pdf", 5)).viewport.underlay).weight).toBe(2);
    const half = weighted("pdf", 0.5);
    expect(underlayDisplayOf(sheetOf(parsePlot(serializePlot(half))).viewport.underlay).weight).toBe(0.5);
    expect(underlayWeightOf(sheetOf(half).viewport.underlay)).toBe(0.5);
    expect("weight" in sheetOf(weighted("pdf", 0)).viewport.underlay!.display!).toBe(false);
  });

  it("a picture plan takes no weight: its lines are pixels already", () => {
    expect(underlayWeightOf(sheetOf(weighted("image", 1)).viewport.underlay)).toBe(0);
  });

  it("draws the page again half the weight to each side with a Darken blend, before the fade", async () => {
    const content = await text(weighted("pdf", 1));
    expect(content.match(/\/ULdark gs\s+\/UL1 Do/g)).toHaveLength(4);
    expect(content).toMatch(/\/BM \/Darken/);
    // The form blends as one finished picture, so a white fill in the plan still hides what it covers.
    expect(content).toMatch(/\/S \/Transparency/);
    expect(content.lastIndexOf("/ULdark gs")).toBeLessThan(content.indexOf("/ULsat gs"));
  });

  it("a plan with no weight prints as before: one drawing, no group", async () => {
    const content = await text(placed("pdf"));
    expect(content).not.toMatch(/\/ULdark/);
    expect(content.match(/\/UL1 Do/g)).toHaveLength(1);
  });
});
