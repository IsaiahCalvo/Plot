import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { LAYER_CUSTOMER_MARKS } from "../src/document/layers.ts";
import { pdfMarksOnly } from "../src/document/pdf-marks.ts";
import { MARKS_PAGE, markedPlanPdf } from "./pdf-marks-fixture.ts";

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
