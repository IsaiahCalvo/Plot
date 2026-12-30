import { PDFDict, PDFDocument, PDFName, PDFRawStream, type PDFImage } from "pdf-lib";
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

describe("a page of a set that gives every page all its fonts", () => {
  it("goes out alone with the fonts it writes with", async () => {
    const from = await PDFDocument.create();
    const fonts = [await from.embedFont("Helvetica"), await from.embedFont("Courier"), await from.embedFont("Times-Roman")];
    const page = from.addPage([612, 396]);
    page.drawText("Sheet", { font: fonts[1]! });
    fonts.forEach((font, i) => page.node.setFontDictionary(PDFName.of(`Spare${i}`), font.ref));
    const to = await PDFDocument.create();
    to.addPage(copyPageKeepingLayers(await PDFDocument.load(await from.save()), to, 0));
    const out = await PDFDocument.load(await to.save());
    const kept = out.getPage(0).node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    expect(kept.keys()).toHaveLength(1);
    expect(kept.lookup(kept.keys()[0]!, PDFDict).get(PDFName.of("BaseFont"))).toBe(PDFName.of("Courier"));
  });
});

describe("a page with links to the other pages of its set", () => {
  it("goes out alone without those pages, and keeps its web links and the set's own links", async () => {
    const from = await PDFDocument.create();
    const pages = [0, 1, 2].map(() => from.addPage([612, 396]));
    pages.forEach((page, i) => page.drawText(`Sheet ${i}`));
    await from.flush();
    const link = (more: object) => from.context.register(from.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 9, 9], ...more } as never));
    pages[0]!.node.set(PDFName.of("Annots"), from.context.obj([
      link({ Dest: [pages[1]!.ref, "Fit"] }),
      link({ A: { S: "GoTo", D: [pages[2]!.ref, "Fit"] } }),
      link({ Dest: [pages[0]!.ref, "Fit"] }),
      link({ A: { S: "URI", URI: "https://example.com" } }),
    ]));
    const to = await PDFDocument.create();
    to.addPage(copyPageKeepingLayers(from, to, 0));
    const out = await PDFDocument.load(await to.save());
    expect(out.getPage(0).node.Annots()!.size()).toBe(2);
    const drawings = out.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && !o.dict.has(PDFName.of("Type")));
    expect(drawings).toHaveLength(1);
    expect(pages[0]!.node.Annots()!.size()).toBe(4);
  });
});
