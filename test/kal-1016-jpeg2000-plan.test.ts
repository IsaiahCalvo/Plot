import { readFileSync } from "node:fs";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script module, no types
import { laterFiles } from "../scripts/demo/later-files.mjs";
import { pdfPlanPixels } from "../src/agent/plan-pixels.ts";
import type { Underlay } from "../src/document/model.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { PDF_FILES } from "../src/sheet/pdf-files.ts";

/** KAL-1016: many scanners save a plan as JPEG 2000. pdf.js reads it with a file of its own, or draws a blank page. */
describe("a plan scanned as JPEG 2000", () => {
  it("is read, dark half and white half", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([480, 480]);
    const scan = PDFRawStream.of(doc.context.obj({ Type: "XObject", Subtype: "Image", Width: 48, Height: 48, Filter: "JPXDecode" }), readFileSync("test/fixtures/jpeg2000-half.jp2"));
    page.node.setXObject(PDFName.of("Scan"), doc.context.register(scan));
    page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.stream("q 480 0 0 480 0 0 cm /Scan Do Q")));
    const picture = await pdfPlanPixels({ source: { kind: "pdf", page: 1, bytesBase64: encodeUnderlayBytes(await doc.save()) } } as unknown as Underlay);
    const at = (across: number): number => picture!.rgb[(Math.floor(picture!.height / 2) * picture!.width + Math.floor(picture!.width * across)) * 3]!;
    expect(at(0.25)).toBeLessThan(40);
    expect(at(0.75)).toBeGreaterThan(215);
  });

  it("finds the reader, the stand-in fonts and the letter tables by name", () => {
    for (const name of ["openjpeg.wasm", "FoxitSymbol.pfb", "FoxitDingbats.pfb", "UniJIS-UTF16-H.bcmap"]) expect(PDF_FILES.has(name), name).toBe(true);
  });

  it("keeps the reader and the signs' fonts for a day with no internet", () => {
    expect(laterFiles(["openjpeg-1.wasm", "FoxitSymbol-2.pfb", "FoxitSerif-3.pfb", "UniJIS-UTF16-H-4.bcmap"])).toEqual(["assets/FoxitSymbol-2.pfb", "assets/openjpeg-1.wasm"]);
  });
});
