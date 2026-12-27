import { decodePDFRawStream, degrees, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { LAYER_CUSTOMER_MARKS } from "../src/document/layers.ts";
import { countPdfMarks, pdfMarksOnly } from "../src/document/pdf-marks.ts";
import { exportVisio } from "../src/document/visio-export.ts";
import { BLUE, MARKS_PAGE, markedPlanPdf } from "./pdf-marks-fixture.ts";

/**
 * KAL-671: the customer's marks on a plan PDF (annotations) print over the plan in the issued set, in their own
 * colors, on their own Layer, and the desk draws them from a PDF that holds only them.
 */

type Doc = ReturnType<typeof createProject>;

async function planned(): Promise<Doc> {
  const bytes = await markedPlanPdf();
  const document = applyAction({ document: createProject({ name: "Marks Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({
    document,
    action: { type: "placeUnderlay", sheetId: "B1", fileName: "Marked.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page: 1, pageCount: 1, sourceWidth: MARKS_PAGE.width, sourceHeight: MARKS_PAGE.height },
  });
}

const text = (doc: PDFDocument, ref: unknown): string => new TextDecoder("latin1").decode(decodePDFRawStream(doc.context.lookup(ref as PDFRef) as PDFRawStream).decode());

async function issued(document: Doc) {
  const doc = await PDFDocument.load(await renderIssuePdf(document));
  const node = doc.getPage(0).node;
  const page = text(doc, node.get(PDFName.of("Contents")));
  const xobjects = node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  const marksRef = xobjects?.get(PDFName.of("ULM1"));
  const props = doc.catalog.lookup(PDFName.of("OCProperties"), PDFDict);
  const names = props.lookup(PDFName.of("OCGs"), PDFArray).asArray().map((ref) => (doc.context.lookup(ref as PDFRef, PDFDict).lookup(PDFName.of("Name")) as PDFString).decodeText());
  return { doc, page, marks: marksRef ? text(doc, marksRef) : null, marksRef, names };
}

describe("the issued set prints the customer's marks", () => {
  it("draws each mark's own picture over the plan, inside the Customer marks Layer", async () => {
    const { doc, page, marks, marksRef, names } = await issued(await planned());
    expect(names).toContain("Customer marks");
    // The plan first, then the marks, each in its own marked content.
    expect(page.indexOf("/ULM1 Do")).toBeGreaterThan(page.indexOf("/UL1 Do"));
    const before = page.slice(0, page.indexOf("/ULM1 Do"));
    expect(before.slice(before.lastIndexOf("BDC"))).not.toContain("EMC");
    // Four dots, the text box and the red box: six pictures. The link and the hidden box are not drawn.
    expect(marks!.match(/\/M\d+ Do/g)).toHaveLength(6);
    // A pen dot is given a length a hundredth of a point long, so a browser draws its round cap.
    const form = doc.context.lookup(marksRef as PDFRef) as PDFRawStream;
    const pictures = form.dict.lookup(PDFName.of("Resources"), PDFDict).lookup(PDFName.of("XObject"), PDFDict);
    expect(text(doc, pictures.get(PDFName.of("M0")))).toContain("40 360 m 40.0100 360 l S");
  });

  it("leaves the marks out when the Customer marks Layer or the plan is hidden", async () => {
    const document = await planned();
    const off = applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_CUSTOMER_MARKS, hidden: true } });
    const offMarks = await issued(off);
    expect(offMarks.page).toContain("/UL1 Do");
    expect(offMarks.page).not.toContain("/ULM1 Do");
    expect(offMarks.marks).toBeNull();
    const underlayId = document.sections.find((s) => s.letter === "B")!.sheets[0]!.viewport.underlay!.layerId;
    const planOff = await issued(applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: underlayId, hidden: true } }));
    expect(planOff.page).not.toContain("/ULM1 Do");
  });
});

describe("the Visio file", () => {
  it("has the customer's marks in the plan's own picture, not lost (KAL-1016)", async () => {
    let pictures: Uint8Array | null = null;
    let asked = 0;
    await exportVisio(await planned(), {
      pictures: async (pdf, asks) => {
        pictures = pdf;
        asked = asks.length;
        return asks.map(() => ({ bytes: new Uint8Array([1]), type: "png" as const }));
      },
    });
    const doc = await PDFDocument.load(pictures!);
    const drawn = Array.from({ length: asked }, (_, index) => text(doc, doc.getPage(index).node.get(PDFName.of("Contents"))));
    const plan = drawn.filter((page) => page.includes("/UL1 Do"));
    expect(plan).toHaveLength(1);
    expect(plan[0]!.indexOf("/ULM1 Do")).toBeGreaterThan(plan[0]!.indexOf("/UL1 Do"));
    const at = drawn.indexOf(plan[0]!);
    const forms = doc.getPage(at).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
    expect(text(doc, forms.get(PDFName.of("ULM1"))).match(/\/M\d+ Do/g)).toHaveLength(6);
  });
});

describe("the desk's marks-only PDF", () => {
  it("holds the page's marks and nothing of the plan, at the page's size", async () => {
    const only = await pdfMarksOnly(await markedPlanPdf(), 1);
    const doc = await PDFDocument.load(only!);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPage(0).getSize()).toEqual(MARKS_PAGE);
    expect(doc.getPage(0).node.Annots()).toBeUndefined();
    const form = doc.getPage(0).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict).get(PDFName.of("MK"));
    expect(text(doc, form).match(/\/M\d+ Do/g)).toHaveLength(6);
    expect(text(doc, doc.getPage(0).node.get(PDFName.of("Contents")))).not.toContain("OFFICE");
  });

  it("is null for a page with no marks", async () => {
    const plain = await PDFDocument.create();
    plain.addPage([200, 200]);
    expect(await pdfMarksOnly(await plain.save(), 1)).toBeNull();
  });
});

async function walkthruPlanWithFreeText(options?: { rotation?: 0 | 90 | 180 | 270 }): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([MARKS_PAGE.width, MARKS_PAGE.height]);
  if (options?.rotation) page.setRotation(degrees(options.rotation));
  page.drawText("ROOM 101", { x: 100, y: 100, size: 10 });
  const inkAp = doc.context.register(
    doc.context.flateStream(`${BLUE.join(" ")} RG 3 w 1 J 1 j 40 300 m 120 300 l S`, {
      Type: "XObject",
      Subtype: "Form",
      BBox: [35, 295, 125, 305],
    }),
  );
  const annots = [
    // Ink mark with /AP, like Walkthru pen/rect/ellipse/arrow exports.
    doc.context.register(doc.context.obj({
      Type: "Annot",
      Subtype: "Ink",
      Rect: [35, 295, 125, 305],
      F: 4,
      C: [...BLUE],
      AP: { N: inkAp },
    })),
    // Plain FreeText mark without /AP, as Walkthru exports unrotated solid/borderless text (#624).
    doc.context.register(doc.context.obj({
      Type: "Annot",
      Subtype: "FreeText",
      Rect: [160, 260, 320, 286],
      Contents: PDFString.of("Pass272 Camd"),
      DA: PDFString.of("/Helv 14 Tf 0.85 0.12 0.12 rg"),
      DS: PDFString.of("font: bold 14pt Helvetica; text-align:left; color:#d91f1f"),
      Border: [0, 0, 0],
      CA: 1,
      Q: 0,
      F: 4,
    })),
    // Framed FreeText without /AP with fill, border, quadding, and smart quotes.
    doc.context.register(doc.context.obj({
      Type: "Annot",
      Subtype: "FreeText",
      Rect: [160, 180, 340, 220],
      Contents: PDFString.of("Check “West” Door"),
      DA: PDFString.of("/TiRo 11 Tf 0.1 0.2 0.3 rg 0.2 0.4 0.6 RG"),
      C: [1, 0.98, 0.85],
      Border: [0, 0, 1.5],
      CA: 0.9,
      Q: 1,
      F: 4,
    })),
    // Empty FreeText without fill or border and hidden FreeText are both ignored.
    doc.context.register(doc.context.obj({
      Type: "Annot",
      Subtype: "FreeText",
      Rect: [10, 10, 80, 30],
      Contents: PDFString.of("   "),
      DA: PDFString.of("/Helv 12 Tf 0 0 0 rg"),
      Border: [0, 0, 0],
      F: 4,
    })),
    doc.context.register(doc.context.obj({
      Type: "Annot",
      Subtype: "FreeText",
      Rect: [10, 40, 100, 60],
      Contents: PDFString.of("Hidden"),
      DA: PDFString.of("/Helv 12 Tf 0 0 0 rg"),
      F: PDFNumber.of(2),
    })),
  ];
  page.node.set(PDFName.of("Annots"), doc.context.obj(annots));
  return doc.save({ useObjectStreams: false });
}

describe("Walkthru FreeText marks without /AP (#624)", () => {
  it("counts, renders into the desk marks-only PDF, and prints in the issued set alongside ink marks", async () => {
    const bytes = await walkthruPlanWithFreeText();
    const source = await PDFDocument.load(bytes, { updateMetadata: false });
    // 1 ink + 2 visible FreeText marks (empty and hidden FreeText omitted).
    expect(countPdfMarks(source, 0)).toBe(3);

    const only = await pdfMarksOnly(bytes, 1);
    expect(only).not.toBeNull();
    const onlyDoc = await PDFDocument.load(only!);
    const mkRef = onlyDoc.getPage(0).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict).get(PDFName.of("MK"));
    const mkForm = onlyDoc.context.lookup(mkRef as PDFRef) as PDFRawStream;
    const mkOps = text(onlyDoc, mkRef);
    expect(mkOps.match(/\/M\d+ Do/g)).toHaveLength(3);

    const pictures = mkForm.dict.lookup(PDFName.of("Resources"), PDFDict).lookup(PDFName.of("XObject"), PDFDict);
    const freeTextRef = pictures.get(PDFName.of("M1")) as PDFRef;
    const freeTextStream = onlyDoc.context.lookup(freeTextRef) as PDFRawStream;
    const freeTextOps = text(onlyDoc, freeTextRef);
    // Red color from /DA, Helvetica-Bold from /DS, and hex-encoded "Pass272 Camd".
    expect(freeTextOps).toContain("0.85 0.12 0.12 rg");
    expect(freeTextOps).toContain("/F0 14 Tf");
    const hexPass = Array.from("Pass272 Camd", (ch) => ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")).join("");
    expect(freeTextOps).toContain(`<${hexPass}> Tj`);
    const fonts = freeTextStream.dict.lookup(PDFName.of("Resources"), PDFDict).lookup(PDFName.of("Font"), PDFDict);
    const f0 = onlyDoc.context.lookup(fonts.get(PDFName.of("F0")) as PDFRef, PDFDict);
    expect(f0.lookup(PDFName.of("BaseFont"), PDFName).asString()).toBe("/Helvetica-Bold");

    // Framed FreeText has fill, border, and smart quotes normalized cleanly.
    const framedOps = text(onlyDoc, pictures.get(PDFName.of("M2")));
    expect(framedOps).toContain("1 0.98 0.85 rg");
    expect(framedOps).toContain("1.5 w");
    expect(framedOps).toContain("0.2 0.4 0.6 RG");

    // Placed on a Plot sheet and issued: all 3 marks appear in the issued PDF's Customer marks form.
    const doc0 = applyAction({ document: createProject({ name: "Camden" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const placed = applyAction({
      document: doc0,
      action: { type: "placeUnderlay", sheetId: "B1", fileName: "Walkthru.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page: 1, pageCount: 1, sourceWidth: MARKS_PAGE.width, sourceHeight: MARKS_PAGE.height },
    });
    const out = await issued(placed);
    expect(out.marks!.match(/\/M\d+ Do/g)).toHaveLength(3);
  });

  it("orients synthesized FreeText upright on rotated pages", async () => {
    const bytes = await walkthruPlanWithFreeText({ rotation: 90 });
    const only = await pdfMarksOnly(bytes, 1);
    expect(only).not.toBeNull();
    const onlyDoc = await PDFDocument.load(only!);
    expect(onlyDoc.getPage(0).getRotation().angle).toBe(90);
    const mkRef = onlyDoc.getPage(0).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict).get(PDFName.of("MK"));
    const mkForm = onlyDoc.context.lookup(mkRef as PDFRef) as PDFRawStream;
    const pictures = mkForm.dict.lookup(PDFName.of("Resources"), PDFDict).lookup(PDFName.of("XObject"), PDFDict);
    const freeTextOps = text(onlyDoc, pictures.get(PDFName.of("M1")));
    expect(freeTextOps).toContain("q 0 1 -1 0 160 0 cm");
  });
});
