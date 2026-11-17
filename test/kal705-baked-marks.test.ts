import { describe, expect, it } from "vitest";
import { decodePDFRawStream, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef } from "pdf-lib";
import { wipeBakedMarks, wipeColoredPixels } from "../src/document/pdf-baked-marks.ts";
import { hideDrawnMarks } from "../src/document/pdf-drawn-marks.ts";

/**
 * KAL-705: with the Plan marks Layer off, an old set's arrows and callouts baked into a picture plan's own pixels go
 * too (Bellmawr, blind test 02 round 2 gap 3: blue and red arrows drawn into the floor plan JPEG still printed gray).
 */

const W = 120;
const H = 80;

/** A white line plan with a black wall across it, and a blue arrow stroke when `marks`; `colored` paints a share of it green. */
function planPixels(marks: boolean, colored = 0): Uint8Array {
  const rgb = new Uint8Array(W * H * 3).fill(255);
  const set = (x: number, y: number, c: readonly [number, number, number]) => rgb.set(c, (y * W + x) * 3);
  for (let x = 0; x < W; x += 1) set(x, 40, [20, 20, 20]);
  if (marks) for (let x = 10; x < 60; x += 1) set(x, 20, [30, 60, 220]);
  for (let i = 0; i < colored * W * H; i += 1) set(i % W, Math.floor(i / W), [40, 160, 60]);
  return rgb;
}

async function pdfWith(rgb: Uint8Array): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 400]);
  const image = doc.context.register(doc.context.flateStream(rgb, { Type: "XObject", Subtype: "Image", Width: W, Height: H, ColorSpace: "DeviceRGB", BitsPerComponent: 8 }));
  page.node.setXObject(PDFName.of("Plan"), image);
  page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream("q 600 0 0 400 0 0 cm /Plan Do Q")));
  return doc;
}

function picture(doc: PDFDocument): Uint8Array {
  const xobjects = doc.getPage(0).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
  const ref = xobjects.get(PDFName.of("Plan")) as PDFRef;
  return decodePDFRawStream(doc.context.lookup(ref) as PDFRawStream).decode();
}

const at = (rgb: Uint8Array, x: number, y: number): number[] => [...rgb.slice((y * W + x) * 3, (y * W + x) * 3 + 3)];

describe("KAL-705: marks baked into a picture plan", () => {
  it("turns a line plan's colored strokes to paper and keeps its black lines", async () => {
    const doc = await pdfWith(planPixels(true));
    expect(hideDrawnMarks(doc, 0).picture).toBe(true);
    expect(await wipeBakedMarks(doc, 0)).toBeGreaterThan(0);
    const rgb = picture(doc);
    expect(at(rgb, 30, 20)).toEqual([255, 255, 255]);
    expect(at(rgb, 30, 40)).toEqual([20, 20, 20]);
  });

  it("leaves a picture with no color, or a lot of it (an aerial), as it is", async () => {
    expect(wipeColoredPixels({ width: W, height: H, rgb: planPixels(false) })).toBe(0);
    const aerial = planPixels(true, 0.3);
    const before = Uint8Array.from(aerial);
    expect(wipeColoredPixels({ width: W, height: H, rgb: aerial })).toBe(0);
    expect(aerial).toEqual(before);
    const doc = await pdfWith(planPixels(true, 0.3));
    expect(await wipeBakedMarks(doc, 0)).toBe(0);
  });
});
