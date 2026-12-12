import { describe, expect, it } from "vitest";
import { decodePDFRawStream, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFStream } from "pdf-lib";
import { applyAction, createProject } from "../src/document/index.ts";
import { defaultLayers, isDisplayOnlyLayer, isLayerHidden, LAYER_CUSTOMER_MARKS, LAYER_PLAN_MARKS } from "../src/document/layers.ts";
import { hideDrawnMarks } from "../src/document/pdf-drawn-marks.ts";
import { contentOps, latin1Text } from "../src/document/pdf-content-ops.ts";
import { planMarksKey, planMarksOff, shownUnderlay, underlayPdfData, viewShownUnderlay } from "../src/document/plan-marks.ts";
import { loadPdfUnderlay } from "../src/document/print-underlay-pdf.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { planMarksRows } from "../src/agent/plan-marks-cli.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * KAL-685: a flattened Visio plan (Bellmawr's input) is a floor plan picture with the old set's symbols, tags and
 * notes drawn over it. Turning the Plan marks Layer off takes those out, on the desk and in print, and keeps the
 * plan: its pictures and the plain lines the Visio author traced (Bellmawr Park's wing).
 */

const PAGE = { width: 600, height: 400 };

/** A picture plan with marks over it: an old camera symbol (a red fill and its black outline), a tag, a traced wall. */
async function visioPlan(): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([PAGE.width, PAGE.height]);
  const plan = await doc.embedPng(makePng({ width: 8, height: 6, r: 240, g: 240, b: 240 }));
  page.drawImage(plan, { x: 20, y: 20, width: 500, height: 360 });
  page.pushOperators();
  const ops = [
    "q 1 0 0 rg 100 100 20 20 re f Q", // the old symbol's red fill
    "q 0 0 0 RG 1 w 100 100 20 20 re S Q", // its black outline, the same shape
    "q 0.4 0.4 0.4 RG 1 w 300 50 m 300 350 l S Q", // a wall traced in gray: plan, kept
  ].join("\n");
  const stream = doc.context.register(doc.context.flateStream(ops));
  const contents = page.node.Contents();
  const list = contents ? [...(contents instanceof PDFStream ? [page.node.get(PDFName.of("Contents")) as PDFRef] : contents.asArray())] : [];
  page.node.set(PDFName.of("Contents"), doc.context.obj([...list, stream]));
  page.drawText("INT-14", { x: 125, y: 105, size: 8 });
  return doc.save();
}

/** A CAD plan: all lines and words, no picture. */
async function linePlan(): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([PAGE.width, PAGE.height]);
  page.drawRectangle({ x: 100, y: 100, width: 200, height: 150, borderWidth: 1, color: undefined });
  page.drawText("OFFICE 101", { x: 120, y: 160, size: 10 });
  return doc.save();
}

function pageOps(doc: PDFDocument): string[] {
  const contents = doc.getPage(0).node.get(PDFName.of("Contents"));
  const one = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const streams = one instanceof PDFStream ? [one] : (one as unknown as { asArray(): unknown[] }).asArray().map((ref) => doc.context.lookup(ref as PDFRef) as PDFStream);
  const text = streams.map((s) => latin1Text(s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getContents())).join("\n");
  return contentOps(text).map((op) => op.op);
}

describe("taking an old set's marks off a picture plan", () => {
  it("takes out words, colored shapes and their outlines, and keeps the picture and plain lines", async () => {
    const doc = await PDFDocument.load(await visioPlan());
    const before = pageOps(doc);
    expect(before).toContain("Tj");
    const found = hideDrawnMarks(doc, 0);
    expect(found).toEqual({ hidden: 3, picture: true });
    const after = pageOps(doc);
    expect(after).not.toContain("Tj");
    expect(after.filter((op) => op === "f")).toHaveLength(0);
    // The gray wall still strokes; the picture still draws.
    expect(after.filter((op) => op === "S")).toHaveLength(1);
    expect(after).toContain("Do");
  });

  it("only counts with count on, and leaves a plan drawn all in lines as it is", async () => {
    const counted = await PDFDocument.load(await visioPlan());
    expect(hideDrawnMarks(counted, 0, true).hidden).toBe(3);
    expect(pageOps(counted)).toContain("Tj");
    const cad = await PDFDocument.load(await linePlan());
    const ops = pageOps(cad);
    expect(hideDrawnMarks(cad, 0)).toEqual({ hidden: 0, picture: false });
    expect(pageOps(cad)).toEqual(ops);
  });
});

function sheetWith(bytes: Uint8Array, hide: string[] = []) {
  let document = applyAction({ document: createProject({ name: "Marks" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "placeUnderlay", sheetId: "B1", fileName: "Visio.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page: 1, pageCount: 1, sourceWidth: PAGE.width, sourceHeight: PAGE.height } });
  for (const layerId of hide) document = applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId, hidden: true } });
  return document.sections.find((section) => section.letter === "B")!.sheets[0]!;
}

describe("the Plan marks Layer", () => {
  it("is a display-only Layer, shown by default, beside the Underlay", () => {
    const names = defaultLayers().map((layer) => layer.name);
    expect(names.indexOf("Plan marks")).toBe(names.indexOf("Underlay") + 1);
    expect(isDisplayOnlyLayer(LAYER_PLAN_MARKS)).toBe(true);
    expect(isLayerHidden([], LAYER_PLAN_MARKS)).toBe(false);
  });

  it("off, hands the desk and print a plan with the marks out, under its own paint key", async () => {
    const bytes = await visioPlan();
    const on = sheetWith(bytes);
    const off = sheetWith(bytes, [LAYER_PLAN_MARKS]);
    expect(planMarksOff(shownUnderlay(on))).toBe(false);
    expect(planMarksOff(shownUnderlay(off))).toBe(true);
    expect(planMarksKey(shownUnderlay(off))).not.toBe(planMarksKey(shownUnderlay(on)));
    // The desk's pdf.js draws these bytes.
    const drawn = await PDFDocument.load(await underlayPdfData(shownUnderlay(off)!));
    expect(pageOps(drawn)).not.toContain("Tj");
    expect(pageOps(await PDFDocument.load(await underlayPdfData(shownUnderlay(on)!)))).toContain("Tj");
    // Print copies this page.
    const printed = await loadPdfUnderlay(shownUnderlay(off)!);
    expect(printed && pageOps(printed.doc)).not.toContain("Tj");
  });

  it("follows into enlarged views, and a view's own hidden Layers count too", async () => {
    const on = sheetWith(await visioPlan());
    expect(viewShownUnderlay(on).marks).toBe(true);
    expect(planMarksOff(viewShownUnderlay(on).underlay)).toBe(false);
    expect(planMarksOff(viewShownUnderlay(on, [LAYER_PLAN_MARKS]).underlay)).toBe(true);
    expect(viewShownUnderlay(on, [LAYER_CUSTOMER_MARKS]).marks).toBe(false);
    expect(viewShownUnderlay(sheetWith(await visioPlan(), [LAYER_CUSTOMER_MARKS])).marks).toBe(false);
  });

  it("tells the command line how many marks each Sheet loses", async () => {
    expect(await planMarksRows([sheetWith(await visioPlan())])).toEqual([{ sheet: "B01", marks: 3 }]);
    const [cad] = await planMarksRows([sheetWith(await linePlan())]);
    expect(cad).toMatchObject({ sheet: "B01", marks: 0 });
    expect(cad!.note).toMatch(/drawn all in lines/);
  });
});
