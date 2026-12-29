import { zlibSync } from "fflate";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { PdfPageBuilder, writeArchDPdf, type PdfPageContent } from "../src/document/pdf-write.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

/**
 * pdf-lib writes the Issue PDF's file now; Plot builds each page's drawing.
 * These read the written file back with a parser and compare what a reader
 * gets (page size, each content stream, fonts, images, graphics states) with
 * what was built, never the bytes. Before the swap the demo office's set was
 * issued with the old writer and after with this one: every page's parsed
 * content, resources and pdf.js rendering (1.5x, every pixel) came out equal.
 */

const PAGES: PdfPageContent[] = [
  {
    operators: "q 0 0 1 rg 72 72 144 72 re f Q\nBT /F1 12 Tf 72 300 Td (Level 1 \\(east\\)) Tj ET\nBT /ArialNarrow 9 Tf 72 280 Td (C-1-01) Tj ET\nq /GA500 gs 1 1 1 rg 0 0 10 10 re f Q\nq 100 0 0 50 300 300 cm /Im1 Do Q",
    images: [{ name: "Im1", width: 2, height: 1, bytes: zlibSync(new Uint8Array([0, 0, 0, 255, 255, 255])), filter: "FlateDecode", decode: [0.761, 1, 0.765, 1, 0.78, 1] }],
    alphas: new Map([["GA500", 0.5]]),
  },
  { operators: "BT /F3 10 Tf 72 72 Td (Page two) Tj ET\nBT /F2 10 Tf 72 60 Td (Bold) Tj ET\nBT /F4 10 Tf 72 48 Td (Times bold) Tj ET", images: [] },
];

async function parsed(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  return pdf.getPages().map((page) => {
    const contents = pdf.context.lookup(page.node.get(PDFName.of("Contents"))) as PDFRawStream;
    const resources = page.node.Resources()!;
    const fonts = resources.lookup(PDFName.of("Font"), PDFDict);
    const faces = Object.fromEntries([...fonts.entries()].map(([name, ref]) => [name.decodeText(), (pdf.context.lookup(ref) as PDFDict).get(PDFName.of("BaseFont"))!.toString()]));
    const xobjects = resources.lookupMaybe(PDFName.of("XObject"), PDFDict);
    const images = [...(xobjects?.entries() ?? [])].map(([name, ref]) => {
      const stream = pdf.context.lookup(ref) as PDFRawStream;
      const num = (key: string) => (stream.dict.get(PDFName.of(key)) as PDFNumber).asNumber();
      const decode = stream.dict.lookupMaybe(PDFName.of("Decode"), PDFArray)?.asArray().map((item) => (item as PDFNumber).asNumber());
      return { name: name.decodeText(), width: num("Width"), height: num("Height"), filter: stream.dict.get(PDFName.of("Filter"))!.toString(), decode, bytes: [...stream.getContents()] };
    });
    const states = resources.lookupMaybe(PDFName.of("ExtGState"), PDFDict);
    const alphas = [...(states?.entries() ?? [])].map(([name, dict]) => [name.decodeText(), ((dict as PDFDict).get(PDFName.of("ca")) as PDFNumber).asNumber()]);
    const box = page.getMediaBox();
    return { widthIn: box.width / 72, heightIn: box.height / 72, content: new TextDecoder("latin1").decode(contents.getContents()), filter: contents.dict.get(PDFName.of("Filter")) ?? null, faces, images, alphas };
  });
}

describe("the Issue PDF's file, written by pdf-lib", () => {
  it("keeps every page's drawing, size, fonts, images and alphas as built", async () => {
    const pages = await parsed(await writeArchDPdf(PAGES));
    expect(pages).toHaveLength(2);
    for (const [index, page] of pages.entries()) {
      expect([page.widthIn, page.heightIn]).toEqual([36, 24]);
      // The drawing is the builder's operators, uncompressed, exactly.
      expect(page.content).toBe(PAGES[index]!.operators);
      expect(page.filter).toBeNull();
      expect(page.faces).toMatchObject({ F1: "/LiberationSans", F2: "/LiberationSans-Bold", ArialNarrow: "/LiberationSansNarrow", F3: "/Times-Roman", F4: "/Times-Bold", F5: "/LiberationSans-Italic", H1: "/LiberationSans", H2: "/LiberationSans-Bold" });
    }
    const image = PAGES[0]!.images[0]!;
    expect(pages[0]!.images).toEqual([{ name: "Im1", width: 2, height: 1, filter: "/FlateDecode", decode: image.decode, bytes: [...image.bytes] }]);
    expect(pages[0]!.alphas).toEqual([["GA500", 0.5]]);
    expect(pages[1]!.images).toEqual([]);
    expect(pages[1]!.alphas).toEqual([]);
  });

  it("still reads back with inspectIssuePdf: pages, sizes, words, images", async () => {
    const inspection = inspectIssuePdf(await writeArchDPdf(PAGES));
    expect(inspection.pageCount).toBe(2);
    expect(inspection.mediaBoxes).toEqual([{ widthIn: 36, heightIn: 24 }, { widthIn: 36, heightIn: 24 }]);
    expect(inspection.text[0]).toBe("Level 1 (east) C-1-01");
    expect(inspection.hasImage).toEqual([true, false]);
  });

  it("refuses an empty set, and a real set issues whole", async () => {
    await expect(writeArchDPdf([])).rejects.toThrow("no Pages to Issue");
    let document = applyAction({ document: noAutoSchedules(createProject({ name: "Pdf Lib" })), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
    const inspection = inspectIssuePdf(await renderIssuePdf(document, { kind: "all" }));
    expect(inspection.pageCount).toBe(1);
    expect(inspection.text[0]).toContain("C-1-01");
  });

  it("names the file for a viewer's tab and Properties, with no date so the bytes repeat", async () => {
    const document = applyAction({ document: noAutoSchedules(createProject({ name: "Pdf Lib" })), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const bytes = await renderIssuePdf(document, { kind: "all" });
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(pdf.getTitle()).toBe("Pdf Lib");
    expect(pdf.getAuthor()).toBe("Eastern DataComm");
    expect(pdf.getCreationDate()).toBeUndefined();
    expect(await renderIssuePdf(document, { kind: "all" })).toEqual(bytes);
    expect((await PDFDocument.load(await writeArchDPdf(PAGES), { updateMetadata: false })).getTitle()).toBeUndefined();
  });
});

it("turns the upside-down ink of a CMYK JPEG, plain and faded", () => {
  const decodeOf = (decode?: readonly number[]) => {
    const page = new PdfPageBuilder();
    page.imageIn({ xIn: 0, yIn: 0, wIn: 1, hIn: 1, widthPx: 1, heightPx: 1, bytes: new Uint8Array(), filter: "DCTDecode", colorSpace: "DeviceCMYK", ...(decode ? { decode } : {}) });
    return page.build().images[0]!.decode!;
  };
  expect(decodeOf()).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
  const faded = decodeOf([0.25, 1, 0.36, 1, 0.49, 1]);
  expect(faded.map((value) => Math.round(value * 100) / 100)).toEqual([0.5, 0, 0.4, 0, 0.3, 0, 0.5, 0]);
});
