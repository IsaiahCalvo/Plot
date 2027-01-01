import { n } from "../src/document/pdf-write.ts";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { insideViewportClip, VIEWPORT_EDGE_IN, VIEWPORT_RADIUS_IN, viewportContentClip } from "../src/document/viewport-frame.ts";
import { planNeedsCasing, suggestUnderlayTone, underlayDisplayOf, underlayWashAlpha } from "../src/document/underlay-display.ts";
import { isTextEntryTarget } from "../src/document/history.ts";
import { makePng } from "./underlay-fixtures.ts";

type Doc = ReturnType<typeof createProject>;

const DEMO_PDF = readFileSync(path.resolve(import.meta.dirname, "../scripts/demo/demo-floor-plan.pdf"));

function sheetOf(document: Doc): Sheet {
  return document.sections.find((section) => section.letter === "B")!.sheets[0]!;
}

function withImage(tone?: "faded" | "color"): Doc {
  const document = applyAction({ document: createProject({ name: "Aerial Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: {
      type: "placeUnderlay", sheetId: "B1", fileName: "earth.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 60, g: 90, b: 50 })), sourceWidth: 48, sourceHeight: 32,
      ...(tone ? { tone } : {}),
    },
  });
}

function withPdf(): Doc {
  const document = applyAction({ document: createProject({ name: "Plan Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: {
      type: "placeUnderlay", sheetId: "B1", fileName: "Plan.pdf", mimeType: "application/pdf",
      bytesBase64: encodeUnderlayBytes(DEMO_PDF), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160,
    },
  });
}

async function pdfText(document: Doc): Promise<string> {
  return Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
}

/**
 * The first page's resources as a reader sees them, parsed (pdf-lib), not
 * matched in the file's bytes: each image's /Decode, each graphics state's /ca.
 */
async function pageResources(document: Doc): Promise<{ decodes: number[][]; alphas: Record<string, number> }> {
  const pdf = await PDFDocument.load(await renderIssuePdf(document), { updateMetadata: false });
  const resources = pdf.getPage(0).node.Resources();
  const numbers = (array: PDFArray | undefined) => array?.asArray().map((item) => (item as PDFNumber).asNumber()) ?? [];
  const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const decodes = [...(xobjects?.entries() ?? [])]
    .map(([, ref]) => pdf.context.lookup(ref))
    .filter((item): item is PDFRawStream => item instanceof PDFRawStream && item.dict.get(PDFName.of("Subtype"))?.toString() === "/Image")
    .map((image) => numbers(image.dict.lookupMaybe(PDFName.of("Decode"), PDFArray)));
  const states = resources?.lookupMaybe(PDFName.of("ExtGState"), PDFDict);
  const alphas = Object.fromEntries(
    [...(states?.entries() ?? [])].flatMap(([name, value]) => {
      const ca = (pdf.context.lookup(value) as PDFDict).get(PDFName.of("ca"));
      return ca instanceof PDFNumber ? [[name.decodeText(), ca.asNumber()]] : [];
    }),
  );
  return { decodes, alphas };
}

describe("the Viewport border and its clip", () => {
  const view = { x: 0.5, y: 0.5, w: 30, h: 23 };

  it("clips at the stroke's inner edge, rounded to match", () => {
    const clip = viewportContentClip(view);
    expect(clip.x).toBeCloseTo(view.x + VIEWPORT_EDGE_IN / 2, 9);
    expect(clip.y).toBeCloseTo(view.y + VIEWPORT_EDGE_IN / 2, 9);
    expect(clip.w).toBeCloseTo(view.w - VIEWPORT_EDGE_IN, 9);
    expect(clip.h).toBeCloseTo(view.h - VIEWPORT_EDGE_IN, 9);
    expect(clip.r).toBeCloseTo(VIEWPORT_RADIUS_IN - VIEWPORT_EDGE_IN / 2, 9);
  });

  it("keeps the border stroke and everything past it outside, the corners included", () => {
    const clip = viewportContentClip(view);
    // On the border's center line, and on its inner half.
    expect(insideViewportClip(clip, view.x + 5, view.y)).toBe(false);
    expect(insideViewportClip(clip, view.x + 5, view.y + VIEWPORT_EDGE_IN * 0.4)).toBe(false);
    expect(insideViewportClip(clip, view.x + 5, view.y + VIEWPORT_EDGE_IN * 0.6)).toBe(true);
    // The square corner of the box sits outside the rounded border.
    expect(insideViewportClip(clip, view.x + 0.02, view.y + 0.02)).toBe(false);
    expect(insideViewportClip(clip, view.x + VIEWPORT_RADIUS_IN, view.y + VIEWPORT_RADIUS_IN)).toBe(true);
    expect(insideViewportClip(clip, view.x + view.w + 0.1, view.y + 5)).toBe(false);
  });

  it("widens the clip inset with a wider border, as Viewport mode draws it", () => {
    expect(viewportContentClip(view, 0.05).x).toBeCloseTo(view.x + 0.025, 9);
  });
});

describe("Underlay display", () => {
  it("fades a v1 Underlay with no setting, and starts a PDF Faded and a picture in Color", () => {
    expect(underlayDisplayOf(null)).toEqual({ tone: "faded", opacity: 1 });
    expect(underlayDisplayOf(sheetOf(withPdf()).viewport.underlay)).toEqual({ tone: "faded", opacity: 1, measured: true });
    expect(underlayDisplayOf(sheetOf(withImage()).viewport.underlay)).toEqual({ tone: "color", opacity: 1, measured: true });
    expect(underlayDisplayOf(sheetOf(withImage("faded")).viewport.underlay).tone).toBe("faded");
  });

  it("reads a scanned plan's pixels as Faded and a photo's as Color", () => {
    const paper = new Uint8Array(400).fill(250);
    for (let i = 0; i < 40; i += 4) paper.set([20, 20, 20, 255], i);
    const photo = new Uint8Array(400);
    for (let i = 0; i < 400; i += 4) photo.set([60, 100, 50, 255], i);
    expect(suggestUnderlayTone("image", paper)).toBe("faded");
    expect(suggestUnderlayTone("image", photo)).toBe("color");
    expect(suggestUnderlayTone("pdf", photo)).toBe("faded");
  });

  it("sets tone and opacity in one undoable action, clamps opacity, and survives save and reopen", () => {
    let document = withImage();
    document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "faded" } } });
    document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { opacity: 0.02 } } });
    expect(underlayDisplayOf(sheetOf(document).viewport.underlay)).toEqual({ tone: "faded", opacity: 0.1, measured: true });
    document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "color", opacity: 0.55 } } });
    const reopened = parsePlot(serializePlot(document));
    expect(underlayDisplayOf(sheetOf(reopened).viewport.underlay)).toEqual({ tone: "color", opacity: 0.55, measured: true });
    expect(underlayWashAlpha({ tone: "color", opacity: 0.55 })).toBeCloseTo(0.45, 9);
  });

  it("reads a job saved with the old \"colour\" tone as Color, and saves it as \"color\"", () => {
    const saved = serializePlot(applyAction({ document: withImage(), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "color", opacity: 0.7 } } }));
    const legacy = saved.replace(/"tone": ?"color"/, '"tone": "colour"');
    expect(legacy).toMatch(/"tone": ?"colour"/);
    const reopened = parsePlot(legacy);
    expect(underlayDisplayOf(sheetOf(reopened).viewport.underlay)).toEqual({ tone: "color", opacity: 0.7, measured: true });
    expect(serializePlot(reopened)).toMatch(/"tone": ?"color"/);
    expect(serializePlot(reopened)).not.toContain("colour");
  });

  it("puts white casing on the plan only over a visible Color Underlay", () => {
    expect(planNeedsCasing(sheetOf(withImage()))).toBe(true);
    expect(planNeedsCasing(sheetOf(withImage("faded")))).toBe(false);
    expect(planNeedsCasing(sheetOf(withPdf()))).toBe(false);
  });

  it("lets Ctrl+Z on the opacity slider undo, since a slider holds no text", () => {
    expect(isTextEntryTarget({ tagName: "INPUT", type: "range", closest: () => null })).toBe(false);
    expect(isTextEntryTarget({ tagName: "INPUT", type: "text", closest: () => null })).toBe(true);
  });
});

describe("the issued PDF matches the desk", () => {
  it("prints a Color picture as it is, and a Faded one toned to Underlay Gray", async () => {
    expect((await pageResources(withImage())).decodes).toEqual([[]]);
    const [faded] = (await pageResources(withImage("faded"))).decodes;
    expect(faded).toHaveLength(6);
    // Each channel's black lands at 0.7-something, its white stays 1.
    faded!.forEach((value, index) => (index % 2 === 0 ? expect(Math.floor(value * 10)).toBe(7) : expect(value).toBe(1)));
  });

  it("matches opacity with a white wash at 1 - opacity, named in the page's ExtGState", async () => {
    const document = applyAction({ document: withImage(), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { opacity: 0.4 } } });
    const text = await pdfText(document);
    expect((await pageResources(document)).alphas).toMatchObject({ GA600: 0.6 });
    expect(text).toMatch(/\/GA600 gs\n1 1 1 rg\n[\d. ]+ re f/);
  });

  it("clips the Underlay inside the border and strokes the border after it", async () => {
    const text = await pdfText(withImage());
    const clip = text.indexOf(" W n");
    const image = text.indexOf("/Im1 Do");
    const view = viewportBoxInches(sheetOf(withImage()));
    const edgeStart = `${n((view.x + VIEWPORT_RADIUS_IN) * 72)} ${n((24 - view.y) * 72)} m`;
    const edge = text.indexOf(edgeStart, image);
    expect(clip).toBeGreaterThan(-1);
    expect(clip).toBeLessThan(image);
    expect(edge).toBeGreaterThan(image);
    expect(text.slice(edge).split("\n")[0]).toMatch(/ s$/);
  });

  it("tones a Faded PDF with the blend fills and leaves a Color one as drawn", async () => {
    const faded = await pdfText(withPdf());
    const color = await pdfText(applyAction({ document: withPdf(), action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "color" } } }));
    expect(faded).toMatch(/\/ULsat gs/);
    expect(color).not.toMatch(/\/ULsat gs/);
    expect(color).toMatch(/\/UL1 Do/);
  });
});
