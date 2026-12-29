import { PDFDocument, PDFName, PDFRawStream, type PDFImage } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { encodeScanPng } from "../src/document/scan-clean.ts";
import { copyPageKeepingLayers } from "../src/document/pdf-plan-layers.ts";
import { appendAttachments, emptyPdf } from "../src/document/print-attachments.ts";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderDraftPdf } from "../src/document/print.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";

/** KAL-1016: a scanned set often gives all its pages one list of pictures. A page that goes out alone takes only its own scan. */

const WIDTHS = [41, 43, 47];

/** Three scanned pages, each drawing one picture, all on one list. */
async function scannedSet(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const pictures: PDFImage[] = [];
  for (const width of WIDTHS) pictures.push(await pdf.embedPng(encodeScanPng({ width, height: 10, channels: 3, pixels: new Uint8Array(width * 30).map((_, i) => (i * width) % 251) })));
  const list = pdf.context.obj({});
  const xobjects = pdf.context.obj({});
  pictures.forEach((picture, i) => xobjects.set(PDFName.of(`Scan#20${i}`), picture.ref));
  list.set(PDFName.of("XObject"), xobjects);
  const ref = pdf.context.register(list);
  WIDTHS.forEach((_, i) => {
    const page = pdf.addPage([612, 396]);
    page.node.set(PDFName.of("Resources"), ref);
    page.node.set(PDFName.of("Contents"), pdf.context.register(pdf.context.flateStream(`q 612 0 0 396 0 0 cm /Scan#20${i} Do Q`)));
  });
  return pdf.save();
}

async function scansIn(bytes: Uint8Array): Promise<number[]> {
  const pdf = await PDFDocument.load(bytes);
  return pdf.context.enumerateIndirectObjects().flatMap(([, o]) => {
    const width = o instanceof PDFRawStream && o.dict.get(PDFName.of("Subtype")) === PDFName.of("Image") ? Number(o.dict.get(PDFName.of("Width"))?.toString()) : 0;
    return WIDTHS.includes(width) && (o as PDFRawStream).dict.get(PDFName.of("Height"))?.toString() === "10" ? [width] : [];
  });
}

describe("a page of a scanned set that goes out", () => {
  it("carries its own scan alone when it is copied into a file of its own", async () => {
    const from = await PDFDocument.load(await scannedSet());
    const to = await PDFDocument.create();
    to.addPage(copyPageKeepingLayers(from, to, 1));
    expect(await scansIn(await to.save())).toEqual([43]);
    // The set itself keeps every page whole.
    expect((await scansIn(await from.save())).sort()).toEqual(WIDTHS);
  });

  it("carries its own scan alone in an export of some attached pages, and all go with the whole set", async () => {
    const bytes = await scannedSet();
    const rows = [{ id: "a", name: "Cut sheet", file: { name: "cut.pdf", bytesBase64: encodeUnderlayBytes(bytes), pages: 3 } }] as never;
    expect(await scansIn(await appendAttachments(await emptyPdf(), rows, (index) => index === 2))).toEqual([47]);
    expect((await scansIn(await appendAttachments(await emptyPdf(), rows))).sort()).toEqual(WIDTHS);
  });

  it("carries its own scan alone as a floor plan in Export PDF", async () => {
    const bytes = await scannedSet();
    const source = { fileName: "set.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page: 1, pageCount: 3, sourceWidth: 612, sourceHeight: 396 };
    const placed = applyAction({ document: newProjectDocument({ name: "Maple" }), action: { type: "placeUnderlay", sheetId: "B1", ...source } });
    expect(await scansIn(await renderDraftPdf(placed as never, "B1"))).toEqual([41]);
  });
});
