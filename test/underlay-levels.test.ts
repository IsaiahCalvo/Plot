import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import type { Sheet } from "../src/document/sheet.ts";
import {
  lineToneOfPixels,
  lineToneRaster,
  measureLineTone,
  stretchLuma,
  UNDERLAY_FADED_MATRIX,
  underlayDisplayOf,
  underlayLevelsMatrix,
  underlayLevelsOf,
} from "../src/document/underlay-display.ts";
import { toneFadedPixels } from "../src/sheet/underlay-tone.ts";
import { planLineTone } from "../src/agent/plan-tone.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * Look gap 5 (plan wash): a plan that is not black to begin with (grey line
 * work, a scan, a pre-screened PDF) faded to near white. Its levels now
 * stretch first, so its own line tone lands on black and prints at the same
 * Underlay Gray a black line drawing does, on the desk and on both PDF paths.
 */

type Doc = ReturnType<typeof createProject>;
const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));
const sheetOf = (document: Doc): Sheet => document.sections.find((section) => section.letter === "B")!.sheets[0]!;

function placed(kind: "pdf" | "image", levels?: number): Doc {
  const document = applyAction({ document: createProject({ name: "Grey Plan" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: kind === "pdf"
      ? { type: "placeUnderlay", sheetId: "B1", fileName: "Plan.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(DEMO_PDF), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160, ...(levels !== undefined ? { levels } : {}) }
      : { type: "placeUnderlay", sheetId: "B1", fileName: "scan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 128, g: 128, b: 128 })), sourceWidth: 48, sourceHeight: 32, tone: "faded", ...(levels !== undefined ? { levels } : {}) },
  });
}

async function firstPage(document: Doc): Promise<{ content: string; blends: Record<string, string>; decodes: number }> {
  const bytes = await renderIssuePdf(document);
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const resources = pdf.getPage(0).node.Resources();
  const states = resources?.lookupMaybe(PDFName.of("ExtGState"), PDFDict);
  const blends = Object.fromEntries(
    [...(states?.entries() ?? [])].flatMap(([name, value]) => {
      const mode = (pdf.context.lookup(value) as PDFDict).get(PDFName.of("BM"));
      return mode ? [[name.decodeText(), mode.toString()]] : [];
    }),
  );
  const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const decodes = [...(xobjects?.entries() ?? [])]
    .map(([, ref]) => pdf.context.lookup(ref))
    .filter((item): item is PDFRawStream => item instanceof PDFRawStream && item.dict.has(PDFName.of("Decode"))).length;
  return { content: Array.from(bytes, (b) => String.fromCharCode(b)).join(""), blends, decodes };
}

function histogram(counts: Record<number, number>): Float64Array {
  const out = new Float64Array(256);
  for (const [luma, count] of Object.entries(counts)) out[Number(luma)] = count;
  return out;
}

describe("measuring a plan's own line tone", () => {
  it("leaves a black line drawing alone", () => {
    expect(measureLineTone(histogram({ 0: 500, 255: 9500 }))).toBe(0);
    // Soft edges round black lines do not make it grey.
    expect(measureLineTone(histogram({ 0: 500, 60: 40, 130: 40, 200: 40, 255: 9000 }))).toBe(0);
  });

  it("finds a grey plan's tone", () => {
    expect(measureLineTone(histogram({ 128: 500, 255: 9500 }))).toBeCloseTo(0.5, 2);
    expect(measureLineTone(histogram({ 150: 300, 180: 200, 200: 300, 255: 9000 }))).toBeGreaterThan(0.55);
  });

  it("goes by the walls, not by wide pale room fills (Kent Place)", () => {
    expect(measureLineTone(histogram({ 2: 150, 210: 300, 225: 400, 255: 9000 }))).toBe(0);
  });

  it("leaves out a flat gray fill with ink on it, so the room names on it still read (KAL-972)", () => {
    // New Citizens Center A-110, as Plot draws it: 11% of the page is one light gray, its walls and words 1.5%, soft edges between.
    const shaded = { 0: 200, 30: 700, 60: 600, 100: 350, 150: 350, 195: 500, 203: 10_900, 255: 86_400 };
    expect(measureLineTone(histogram(shaded))).toBeLessThan(0.4);
    // The same tone with nothing darker on it is the drawing itself: a pale scan still darkens.
    expect(measureLineTone(histogram({ 203: 10_900, 255: 86_400 }))).toBeCloseTo(203 / 255, 1);
  });

  it("tells the paper of an old scan from its ink, so the page never turns to one flat gray (KAL-1016)", () => {
    // Paper at 86% with its own grain and black ink on it: the stretch once landed the paper on black (0.87).
    const scan = { 0: 180, 40: 60, 90: 40, 150: 50, 214: 900, 217: 2600, 219: 3000, 220: 31_000, 221: 30_000, 223: 2500, 226: 700 };
    expect(measureLineTone(histogram(scan))).toBe(0);
    // Gray ink on the same paper darkens, but only as far as the paper stays paper.
    const pale = { 130: 400, 150: 300, 217: 2600, 220: 31_000, 221: 30_000, 223: 2500 };
    const levels = measureLineTone(histogram(pale));
    expect(levels).toBeGreaterThan(0.2);
    expect(stretchLuma(220 / 255, levels)).toBeGreaterThanOrEqual(0.65);
    // A white margin round the scan changes nothing; mostly white paper with a pale fill reads as it always did.
    expect(measureLineTone(histogram({ ...scan, 255: 30_000 }))).toBe(0);
    expect(measureLineTone(histogram({ 128: 500, 220: 3500, 255: 9500 }))).toBeCloseTo(0.5, 2);
    // A page plotted pale on a gray sheet, with a white margin round it: the sheet stays paper.
    const sheet = measureLineTone(histogram({ 186: 1800, 200: 400, 221: 47_000, 255: 50_300 }));
    expect(sheet).toBeGreaterThan(0);
    expect(stretchLuma(221 / 255, sheet)).toBeGreaterThanOrEqual(0.65);
    // The same gray over part of the page only is a fill, not the line tone.
    expect(measureLineTone(histogram({ 186: 1800, 221: 20_000, 255: 78_000 }))).toBeCloseTo(186 / 255, 2);
    // Darker paper bears less of it.
    expect(measureLineTone(histogram({ 130: 400, 202: 9000 }))).toBeLessThan(0.45);
  });

  it("reads blank paper as nothing to stretch", () => {
    expect(measureLineTone(histogram({ 255: 100 }))).toBe(0);
    expect(measureLineTone(new Float64Array(256))).toBe(0);
  });

  it("counts only the crop, at about print density", () => {
    const whole = lineToneRaster({ width: 3024, height: 2160 });
    expect(whole.widthPx).toBe(1600);
    const cut = lineToneRaster({ width: 3024, height: 2160 }, { x0: 0, y0: 0, x1: 1512, y1: 1080 });
    expect(cut.box.x1 - cut.box.x0).toBe(1600);
    // Left half grey, right half black, two pixels wide: each half measures as itself.
    const pixels = Uint8Array.from([128, 128, 128, 255, 0, 0, 0, 255, 128, 128, 128, 255, 0, 0, 0, 255]);
    expect(lineToneOfPixels(pixels, 2, { x0: 0, y0: 0, x1: 1, y1: 2 })).toBeCloseTo(0.5, 2);
    expect(lineToneOfPixels(pixels, 2, { x0: 1, y0: 0, x1: 2, y1: 2 })).toBe(0);
  });

  it("measures a grey picture from the command line", async () => {
    const png = makePng({ width: 48, height: 32, r: 128, g: 128, b: 128 });
    // The fixture is two grays, 0.5 and 0.57: a plan this gray lands the lighter one on black too.
    expect(await planLineTone({ mimeType: "image/png", bytes: png, page: 1, width: 48, height: 32 })).toBeCloseTo(0.57, 2);
  });

  it("a gray plan drawn in two grays lands the lighter one on black too; a black plan with gray notes stays as drawn", () => {
    const count = (bins: Record<number, number>): Float64Array => {
      const histogram = new Float64Array(256);
      for (const [luma, n] of Object.entries(bins)) histogram[Number(luma)] = n;
      return histogram;
    };
    // Saddle River: walls at mid gray, as much again in room names and doors a step lighter.
    expect(measureLineTone(count({ 128: 1000, 170: 2000, 255: 50_000 }))).toBeCloseTo(170 / 255, 2);
    // Black walls with some gray notes: the first read is black, so nothing stretches.
    expect(measureLineTone(count({ 0: 1000, 170: 1500, 255: 50_000 }))).toBe(0);
  });
});

describe("the levels stretch", () => {
  it("lands the line tone on black and keeps white white", () => {
    expect(stretchLuma(0.5, 0.5)).toBe(0);
    expect(stretchLuma(0.3, 0.5)).toBe(0);
    expect(stretchLuma(1, 0.5)).toBe(1);
    expect(stretchLuma(0.75, 0.5)).toBeCloseTo(0.5, 9);
    expect(stretchLuma(0.4, 0)).toBe(0.4);
  });

  it("bakes a grey line to the gray a black line fades to", () => {
    const black = new Uint8ClampedArray([0, 0, 0, 255]);
    toneFadedPixels(black);
    const grey = new Uint8ClampedArray([128, 128, 128, 255, 255, 255, 255, 255, 192, 192, 192, 255]);
    toneFadedPixels(grey, 128 / 255);
    expect([...grey.slice(0, 3)]).toEqual([...black.slice(0, 3)]);
    expect([...grey.slice(4, 7)]).toEqual([255, 255, 255]);
    // Half way from the line tone to white fades as mid grey did before.
    const mid = new Uint8ClampedArray([128, 128, 128, 255]);
    toneFadedPixels(mid);
    for (let i = 0; i < 3; i += 1) expect(Math.abs(grey[8 + i]! - mid[i]!)).toBeLessThanOrEqual(1);
  });

  it("is the identity in the desk's filter when the plan has none", () => {
    expect(underlayLevelsMatrix(0)).toBe("1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0");
    // At 0.5: lightness times two, less one, on every channel.
    const row = underlayLevelsMatrix(0.5).split(" ").slice(0, 5).map(Number);
    expect(row[0]! + row[1]! + row[2]!).toBeCloseTo(2, 3);
    expect(row[4]).toBeCloseTo(-1, 3);
    expect(UNDERLAY_FADED_MATRIX.split(/\s+/)).toHaveLength(20);
  });
});

describe("levels in the job", () => {
  it("stores what was measured when the plan was placed, and survives save and open", () => {
    const document = placed("pdf", 0.44);
    expect(underlayDisplayOf(sheetOf(document).viewport.underlay)).toEqual({ tone: "faded", opacity: 1, levels: 0.44, measured: true });
    const again = parsePlot(serializePlot(document));
    expect(underlayDisplayOf(sheetOf(again).viewport.underlay).levels).toBe(0.44);
  });

  it("stores nothing for a black plan, so its job file is as before", () => {
    expect(sheetOf(placed("pdf")).viewport.underlay!.display).toEqual({ tone: "faded", opacity: 1, measured: true });
    expect(sheetOf(placed("pdf", 0)).viewport.underlay!.display).toEqual({ tone: "faded", opacity: 1, measured: true });
  });

  it("the slider overrides it, clamped, and other display edits keep it", () => {
    let document = placed("pdf", 0.44);
    document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { levels: 2 } } });
    expect(underlayDisplayOf(sheetOf(document).viewport.underlay).levels).toBe(0.9);
    document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { opacity: 0.5 } } });
    expect(underlayDisplayOf(sheetOf(document).viewport.underlay)).toEqual({ tone: "faded", opacity: 0.5, levels: 0.9, measured: true });
    document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { levels: 0 } } });
    expect(sheetOf(document).viewport.underlay!.display).toEqual({ tone: "faded", opacity: 0.5, measured: true });
  });

  it("does nothing in Color, which shows the file as it is", () => {
    const document = applyAction({ document: placed("pdf", 0.44), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "color" } } });
    const display = underlayDisplayOf(sheetOf(document).viewport.underlay);
    expect(display.levels).toBe(0.44);
    expect(underlayLevelsOf(display)).toBe(0);
  });
});

describe("levels on the issued PDF", () => {
  it("a vector plan gets a Color Burn fill between the Saturation and Screen fills", async () => {
    const { content, blends } = await firstPage(placed("pdf", 0.44));
    expect(blends.ULburn).toBe("/ColorBurn");
    const sat = content.indexOf("/ULsat gs");
    const burn = content.indexOf("/ULburn gs 0.56 g");
    const screen = content.indexOf("/ULscr gs");
    expect(sat).toBeGreaterThan(-1);
    expect(burn).toBeGreaterThan(sat);
    expect(screen).toBeGreaterThan(burn);
  });

  it("a vector plan with no levels prints as before", async () => {
    const { content } = await firstPage(placed("pdf"));
    expect(content).not.toMatch(/\/ULburn gs/);
    expect(content).toMatch(/\/ULscr gs/);
  });

  it("a picture plan gets the same three fills in place of its Decode", async () => {
    const { content, blends, decodes } = await firstPage(placed("image", 0.5));
    expect(decodes).toBe(0);
    expect(blends).toMatchObject({ BMSaturation: "/Saturation", BMColorBurn: "/ColorBurn", BMScreen: "/Screen" });
    const sat = content.indexOf("/BMSaturation gs");
    const burn = content.search(/\/BMColorBurn gs\s+0\.5 g\s/);
    const screen = content.search(/\/BMScreen gs\s+0\.715 0\.73 0\.761 rg\s/);
    expect(sat).toBeGreaterThan(-1);
    expect(burn).toBeGreaterThan(sat);
    expect(screen).toBeGreaterThan(burn);
  });

  it("a picture plan with no levels keeps its Decode and no blend", async () => {
    const { blends, decodes } = await firstPage(placed("image"));
    expect(decodes).toBe(1);
    expect(blends).toEqual({});
  });
});
