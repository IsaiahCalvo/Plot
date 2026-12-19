import { describe, expect, it } from "vitest";
import { degrees, PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { zlibSync } from "fflate";
import { pdfPageScan } from "../src/agent/pdf-scan-picture.ts";

/**
 * Clean scan on a PDF plan that is one scanned picture (Cape May PD, Fort Lee BOE): the picture comes out of the
 * page, turned as the page shows. A page that also draws lines or words is a drawn plan and says so.
 */

/** A page of 40 x 20 points showing one 4 x 2 gray picture over all of it: the top left pixel black, the rest white. */
async function scannedPdf(rotate = 0, words = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([40, 20]);
  const pixels = new Uint8Array(8).fill(255);
  pixels[0] = 0;
  // Packed as a scanner's PDF packs it.
  const raw = doc.context.stream(zlibSync(pixels), { Type: "XObject", Subtype: "Image", Width: 4, Height: 2, ColorSpace: "DeviceGray", BitsPerComponent: 8, Filter: "FlateDecode" });
  const ref = doc.context.register(raw);
  page.node.setXObject(PDFName.of("Im0"), ref);
  const content = doc.context.stream("q 40 0 0 20 0 0 cm /Im0 Do Q");
  page.node.set(PDFName.of("Contents"), doc.context.obj([doc.context.register(content)]));
  if (words) page.drawText("ROOM", { x: 2, y: 2, size: 4, font: await doc.embedFont(StandardFonts.Helvetica) });
  if (rotate) page.setRotation(degrees(rotate));
  return doc.save();
}

describe("the scan inside a PDF plan", () => {
  it("comes out as the page shows it", async () => {
    const read = await pdfPageScan(await scannedPdf(), 1);
    if (!("scan" in read)) throw new Error(read.reason);
    expect([read.scan.width, read.scan.height]).toEqual([4, 2]);
    expect(Array.from(read.scan.rgb.subarray(0, 6))).toEqual([0, 0, 0, 255, 255, 255]);
  });

  it("turns with the page's /Rotate, clockwise", async () => {
    const read = await pdfPageScan(await scannedPdf(90), 1);
    if (!("scan" in read)) throw new Error(read.reason);
    expect([read.scan.width, read.scan.height]).toEqual([2, 4]);
    // The black top left pixel is now at the top right.
    expect(read.scan.rgb[(0 * 2 + 1) * 3]).toBe(0);
    expect(read.scan.rgb[0]).toBe(255);
  });

  it("refuses a page that draws words too", async () => {
    const read = await pdfPageScan(await scannedPdf(0, true), 1);
    expect("reason" in read && read.reason).toMatch(/drawn plan/);
  });
});
