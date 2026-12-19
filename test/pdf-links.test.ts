import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, renderIssuePdf } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { readSheetLinks, sheetLinksOf } from "../src/document/pdf-links.ts";
import { toHalfSize } from "../src/document/print-paper.ts";
import { writeArchDPdf } from "../src/document/pdf-write.ts";

const text = (x: number, y: number, words: string): string => `BT\n/F1 10 Tf\n100 Tz\n${x} ${y} Td\n(${words}) Tj\nET`;

describe("text that names another Sheet opens it in the issued PDF", () => {
  const labels = ["A01", "B01", "C01", "L01"];

  it("links a Sheet number where it stands whole, and never the page's own", () => {
    const links = sheetLinksOf(text(100, 200, "See C01 for closets. A8 \\(L01\\)"), labels, 1);
    expect(links.map((link) => link.target)).toEqual([2, 3]);
    const [first, second] = links;
    expect(first!.rect[0]).toBeGreaterThan(110);
    expect(first!.rect[2]).toBeLessThan(145);
    expect(first!.rect[1]).toBeLessThan(200);
    expect(first!.rect[3]).toBeGreaterThan(205);
    expect(second!.rect[0]).toBeGreaterThan(first!.rect[2]);
    expect(sheetLinksOf(text(100, 200, "B01"), labels, 1)).toEqual([]);
    expect(sheetLinksOf(text(100, 200, "CB01 B011 C-1-01 XC01"), labels, 0)).toEqual([]);
  });

  it("follows the transform the text is drawn under, and skips the white halo under a tag", () => {
    const [link] = sheetLinksOf(`q\n2 0 0 2 50 50 cm\n${text(100, 200, "C01")}\nQ`, labels, 0);
    expect(link!.rect[0]).toBeCloseTo(248, 0);
    expect(link!.rect[1]).toBeCloseTo(445, 0);
    expect(sheetLinksOf(`BT\n1 Tr\n/H1 10 Tf\n10 10 Td\n(C01) Tj\nET\nBT\n0 Tr\n/F1 10 Tf\n10 10 Td\n(C01) Tj\nET`, labels, 0)).toHaveLength(1);
  });

  it("opens a Typical's detail from a cell that reads its code, and from nowhere else", () => {
    const codes = new Map([["A6", "L01"]]);
    expect(sheetLinksOf(text(100, 200, "A6"), labels, 1, codes).map((link) => link.target)).toEqual([3]);
    expect(sheetLinksOf(text(100, 200, "A6 strike, part A6-200"), labels, 1, codes)).toEqual([]);
    expect(sheetLinksOf(text(100, 200, "A6"), labels, 3, codes)).toEqual([]);
    expect(sheetLinksOf(text(100, 200, "A6"), labels, 1, new Map([["A6", "Z09"]]))).toEqual([]);
  });

  it("reads a detail's embedded face, sized in inches under a scale, and a line made of several strings", () => {
    const detail = "q\n72 0 0 -72 0 792 cm\nBT 0 Tr 1 0 0 -1 2 3 Tm /PF0 0.125 Tf (Panel on ) Tj /PF1 0.125 Tf (C01) Tj ET\nQ";
    const [link] = sheetLinksOf(detail, labels, 0);
    expect(link!.target).toBe(2);
    // 2 in from the left, past the words before it; 3 in down from the top.
    expect(link!.rect[0]).toBeGreaterThan(144 + 30);
    expect(link!.rect[0]).toBeLessThan(144 + 60);
    expect(link!.rect[3] - link!.rect[1]).toBeLessThan(14);
    expect((link!.rect[1] + link!.rect[3]) / 2).toBeCloseTo(792 - 216, -1);
    expect(sheetLinksOf("BT 1 Tr 1 0 0 1 10 10 Tm /PH0 9 Tf (C01) Tj ET", labels, 0)).toEqual([]);
  });

  it("leaves a set whose pages have only page numbers, or two Sheets of one number, with no links", () => {
    expect(sheetLinksOf(text(10, 10, "2 of 7"), ["1", "2", "7"], 0)).toEqual([]);
    expect(sheetLinksOf(text(10, 10, "C01"), ["A01", "C01", "C01"], 0)).toEqual([]);
  });

  it("writes them into the file, and keeps them on their words at half size", async () => {
    const pages = [{ operators: text(100, 200, "C01"), images: [] }, { operators: text(100, 200, "none"), images: [] }];
    const meta = { pages: [{ label: "A01", title: "A01 Cover" }, { label: "C01", title: "C01 Riser" }] };
    const full = readSheetLinks(await PDFDocument.load(await writeArchDPdf(pages, meta), { updateMetadata: false }));
    expect(full.map((list) => list.map((link) => link.target))).toEqual([[1], []]);
    const half = readSheetLinks(await PDFDocument.load(await toHalfSize(await writeArchDPdf(pages, meta)), { updateMetadata: false }));
    expect(half[0]![0]!.rect[0]).toBeLessThan(full[0]![0]!.rect[0] * 0.7);
  });

  it("links the Drawing List of a real set to every other Sheet", async () => {
    let document = newProjectDocument({ name: "Linked" });
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
    const doc = await PDFDocument.load(await renderIssuePdf(document, { kind: "all" }), { updateMetadata: false });
    const links = readSheetLinks(doc);
    const most = links.reduce((best, list) => Math.max(best, new Set(list.map((link) => link.target)).size), 0);
    expect(most).toBeGreaterThanOrEqual(doc.getPageCount() - 2);
  });
});
