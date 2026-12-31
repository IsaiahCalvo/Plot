import { createCanvas } from "@napi-rs/canvas";
import { PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { countPdfMarks, pdfMarksOnly } from "../src/document/pdf-marks.ts";

/** Marks saved as points and colors alone, with no picture (/AP): every viewer draws them, so Plot must (KAL-1016). */
async function drawn(marks: Record<string, unknown>[]): Promise<{ count: number; at: (x: number, y: number) => number[] }> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  page.node.set(PDFName.of("Annots"), doc.context.obj(marks.map((mark) => doc.context.obj({ Type: "Annot", F: 4, ...mark } as never))));
  const bytes = await doc.save({ useObjectStreams: false });
  const count = countPdfMarks(await PDFDocument.load(bytes), 0);
  const only = await pdfMarksOnly(bytes, 1);
  const canvas = createCanvas(400, 300);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 400, 300);
  if (only) {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdf = await pdfjs.getDocument({ data: only.slice(), verbosity: 0 }).promise;
    const sheet = await pdf.getPage(1);
    await sheet.render({ canvas: canvas as never, canvasContext: context as never, viewport: sheet.getViewport({ scale: 1 }), annotationMode: 0 }).promise;
    await pdf.destroy();
  }
  return { count, at: (x, y) => [...context.getImageData(x, 300 - y, 1, 1).data.slice(0, 3)] };
}

const RED = [1, 0, 0];
const red = ([r, g, b]: number[]): boolean => r! > 200 && g! < 90 && b! < 90;
const white = ([r, g, b]: number[]): boolean => Math.min(r!, g!, b!) > 240;

describe("marks with no picture of their own", () => {
  it("draws a box, a filled circle, an arrow, a polygon, pen strokes and a pen dot where their points say", async () => {
    const { count, at } = await drawn([
      { Subtype: "Square", Rect: [20, 200, 100, 280], C: RED, BS: { W: 4 } },
      { Subtype: "Circle", Rect: [120, 200, 200, 280], C: RED, IC: [0, 0, 1], BS: { W: 4 } },
      { Subtype: "Line", Rect: [220, 200, 380, 280], L: [230, 240, 370, 240], LE: ["None", "ClosedArrow"], C: RED, BS: { W: 4 } },
      { Subtype: "Polygon", Rect: [20, 100, 100, 180], Vertices: [20, 100, 100, 100, 60, 180], C: RED, IC: RED },
      { Subtype: "Ink", Rect: [120, 100, 200, 180], InkList: [[120, 140, 200, 140], [160, 110]], C: RED, BS: { W: 6 } },
    ]);
    expect(count).toBe(5);
    expect(red(at(22, 240))).toBe(true);
    expect(white(at(60, 240))).toBe(true);
    expect(at(160, 240)[2]).toBeGreaterThan(200);
    expect(red(at(122, 240))).toBe(true);
    expect(red(at(300, 240))).toBe(true);
    expect(red(at(60, 120))).toBe(true);
    expect(red(at(160, 140))).toBe(true);
    expect(red(at(160, 110))).toBe(true);
  });

  it("draws a highlight over its words and a line through struck ones", async () => {
    const { count, at } = await drawn([
      { Subtype: "Highlight", Rect: [20, 200, 100, 220], QuadPoints: [20, 220, 100, 220, 20, 200, 100, 200], C: [1, 1, 0] },
      { Subtype: "StrikeOut", Rect: [120, 200, 200, 220], QuadPoints: [120, 220, 200, 220, 120, 200, 200, 200], C: RED, BS: { W: 3 } },
    ]);
    expect(count).toBe(2);
    expect(at(60, 210)[2]).toBeLessThan(60);
    expect(red(at(160, 210))).toBe(true);
    expect(white(at(160, 202))).toBe(true);
  });

  it("leaves out a hidden mark, one with no line and no fill, and one with no points", async () => {
    const { count } = await drawn([
      { Subtype: "Square", Rect: [20, 200, 100, 280], C: RED, F: 2 },
      { Subtype: "Square", Rect: [20, 200, 100, 280], C: RED, BS: { W: 0 } },
      { Subtype: "Line", Rect: [20, 200, 100, 280], C: RED },
      { Subtype: "Text", Rect: [20, 200, 40, 220], C: RED },
    ]);
    expect(count).toBe(0);
  });
});
