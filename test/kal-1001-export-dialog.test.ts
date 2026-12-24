import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { createProject, serializePlot } from "../src/document/index.ts";
import { exportFileName, exportPageCount, exportPageOf, pagesWithMarks, parsePageList, withoutMarks } from "../src/document/export-pages.ts";
import { isLayerHidden, LAYER_CLOUDS, LAYER_CUSTOMER_MARKS, LAYER_FIELD_MARKS, LAYER_SHAPES } from "../src/document/layers.ts";
import { appendAttachments, emptyPdf } from "../src/document/print-attachments.ts";
import { parsePrintScope, renderIssuePdf } from "../src/document/print.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { exportPdfBodyHtml, exportScope, exportSummary } from "../src/shell/export-pdf-dialog.ts";
import { picturesHtml } from "../src/shell/print-pdf.ts";

// Survey's Export PDF dialog in Plot, and Print through the same pages (KAL-1001 E51, E52, E55).

function job(): PlotDocument {
  let doc = createProject({ name: "Maple" });
  for (const buildingFloor of [1, 2, 3]) doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", buildingFloor } });
  return doc;
}

describe("the pages", () => {
  it("reads a typed list as Survey does", () => {
    expect(parsePageList("1-3, 6 9-7", 10)).toEqual({ pages: [1, 2, 3, 6, 7, 8, 9] });
    expect(parsePageList("2 - 4", 10)).toEqual({ pages: [2, 3, 4] });
    expect(parsePageList(" ", 10)).toEqual({ error: "Type the pages to export, like 1-3, 6." });
    expect(parsePageList("two", 10)).toEqual({ error: '"two" is not a page or a range like 2-5.' });
    expect(parsePageList("11", 10)).toEqual({ error: "This PDF has pages 1 to 10." });
    expect(parsePageList("0", 10)).toEqual({ error: "This PDF has pages 1 to 10." });
  });

  it("turns each choice into the pages to draw", () => {
    const info = { numPages: 9, currentPage: 4, marked: [2, 5] };
    expect(exportScope("all", "", info)).toEqual({ kind: "all" });
    expect(exportScope("current", "", info)).toEqual({ kind: "pages", pages: [4] });
    expect(exportScope("marked", "", info)).toEqual({ kind: "pages", pages: [2, 5] });
    expect(exportScope("custom", "1, 9", info)).toEqual({ kind: "pages", pages: [1, 9] });
    expect(exportScope("marked", "", { ...info, marked: [] })).toEqual({ error: "No page has marks yet." });
    expect(exportScope("current", "", { ...info, currentPage: null })).toHaveProperty("error");
  });

  it("prints only the pages picked, in page order", async () => {
    const doc = job();
    const total = exportPageCount(doc);
    expect(total).toBeGreaterThanOrEqual(3);
    const bytes = await renderIssuePdf(doc, { kind: "pages", pages: [total, 1] });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
    expect(parsePrintScope({ kind: "pages", pages: [3, 1, 3] }, total)).toEqual({ kind: "pages", pages: [1, 3] });
    expect(() => parsePrintScope({ kind: "pages", pages: [] }, total)).toThrow();
  });

  it("keeps the picked pages of an attached PDF", async () => {
    const attached = await PDFDocument.create();
    for (const width of [100, 200, 300]) attached.addPage([width, 100]);
    const file = { name: "Cut sheet.pdf", pages: 3, bytesBase64: Buffer.from(await attached.save()).toString("base64") };
    const out = await PDFDocument.load(await appendAttachments(await emptyPdf(), [{ file } as never], (index) => index !== 1));
    expect(out.getPages().map((page) => page.getWidth())).toEqual([100, 300]);
  });

  it("finds the open page, and not a draft", () => {
    const doc = job();
    const sheets = doc.sections.flatMap((section) => section.sheets);
    expect(exportPageOf(doc, sheets[1]!.id)).toBe(2);
    expect(exportPageOf(doc, "nope")).toBeNull();
  });
});

describe("the marks", () => {
  const marked = (): PlotDocument => {
    const doc = job();
    const plan = doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan")!;
    const shape = { id: "s1", layerId: LAYER_SHAPES, stroke: { weightIn: 0.02, dash: [], color: "#d32f2f" }, geom: { kind: "rectangle", a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 2 } } };
    return { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === plan.id ? { ...sheet, shapes: [shape as never] } : sheet)) })) };
  };

  it("lists the pages that carry one", async () => {
    const doc = marked();
    expect(await pagesWithMarks(doc)).toHaveLength(1);
    expect(await pagesWithMarks(withoutMarks(doc))).toEqual([]);
  });

  it("leaves every mark off the plans for Plain, and changes nothing in the job", async () => {
    const doc = marked();
    const before = serializePlot(doc);
    const plain = withoutMarks(doc);
    for (const sheet of plain.sections.flatMap((section) => section.sheets)) {
      for (const layer of [LAYER_SHAPES, LAYER_CLOUDS, LAYER_FIELD_MARKS, LAYER_CUSTOMER_MARKS]) expect(isLayerHidden(sheet.layerStates, layer)).toBe(sheet.kind === "plan");
    }
    expect(serializePlot(doc)).toBe(before);
    const ink = async (one: PlotDocument): Promise<number> => (await renderIssuePdf(one, { kind: "all" })).byteLength;
    expect(await ink(plain)).toBeLessThan(await ink(doc));
  });
});

describe("the words", () => {
  it("names the file by one rule", () => {
    expect(exportFileName("Maple", "pdf", { kind: "all" })).toBe("Maple.pdf");
    expect(exportFileName("Maple", "pdf", { kind: "pages", pages: [3] })).toBe("Maple-p3.pdf");
    expect(exportFileName("Maple", "pptx", { kind: "pages", pages: [3, 5, 7] })).toBe("Maple-p3-7.pptx");
  });

  it("has Survey's headings, choices and summary", () => {
    const html = exportPdfBodyHtml("pdf", { numPages: 12, currentPage: 3 });
    for (const words of ["Marks", "Flattened", "Plain", "Pages", "All pages", "This page", "Page 3", "Pages with marks", "Choose pages", "Like 1-3, 12", "Pages and ranges, split by commas.", "Marks are burned into the page, so nobody can move or delete them."]) expect(html).toContain(words);
    expect(exportSummary(3, "flattened")).toBe("3 pages · marks burned in");
    expect(exportSummary(1, "plain")).toBe("1 page · no marks");
    expect(exportSummary(0, "flattened")).toBe("Marks burned in");
  });

  it("offers a draft page no print of its own", () => {
    expect(exportPdfBodyHtml("pdf", { numPages: 2, currentPage: null })).toMatch(/data-xpdf-pages="current"[^>]*disabled/);
  });

  it("prints pictures on the page's own paper when the window has no PDF viewer", () => {
    const html = picturesHtml("A & B", [{ url: "blob:1", widthIn: 36, heightIn: 24 }, { url: "blob:2", widthIn: 36, heightIn: 24 }]);
    expect(html).toContain("@page{size:36.00in 24.00in;margin:0}");
    expect(html).toContain("A &amp; B");
    expect(html.match(/<img /g)).toHaveLength(2);
  });
});
