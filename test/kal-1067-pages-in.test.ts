import { describe, expect, it } from "vitest";
import { floorInTitle, pagesInWords, putPagesIn, type PageIn } from "../src/document/pages-in.ts";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { planFurniture } from "../src/document/plan-furniture.ts";
import { importPagesWords } from "../src/sheet/page-picker.ts";

const page = (n: number, title: string, more: Partial<PageIn> = {}): PageIn => ({
  title, fileName: "Sample School.pdf", mimeType: "application/pdf", bytesBase64: "JVBERi0xLjQK", page: n, pageCount: 21, sourceWidth: 2592, sourceHeight: 1728, measured: false, ...more,
});
const scaled = { native: 1 / 96, target: 1 / 192, label: `1/16" = 1'-0"` };

describe("a PDF brought in with several of its pages", () => {
  const made = newProjectDocument({ name: "Sample School" });
  const first = allSheets(made).find((sheet) => sheet.kind === "plan")!;
  const before = allSheets(made).length;

  it("puts each page on a Page of its own, in order, with the PDF's names", () => {
    const { document, sheetIds } = putPagesIn(made, first.id, [page(3, "E-101 First Floor Power"), page(5, "E-102 Second Floor Power", { placeAt: scaled }), page(9, "")]);
    expect(sheetIds[0]).toBe(first.id);
    expect(allSheets(document)).toHaveLength(before + 2);
    const sheets = sheetIds.map((id) => allSheets(document).find((sheet) => sheet.id === id)!);
    expect(sheets.map((sheet) => sheet.viewport.underlay?.source.page)).toEqual([3, 5, 9]);
    expect(sheets.map((sheet) => sheet.titleBlock.drawingTitle || sheet.name)).toEqual(["E-101 First Floor Power", "E-102 Second Floor Power", "Page 9"]);
    expect(sheets[1]!.buildingFloor).toBe(2);
    expect(sheets.map((sheet) => sheet.viewLocked === true)).toEqual([false, true, false]);
    expect(pagesInWords(sheetIds)).toBe(`3 pages, ${drawingNumber(sheetIds[0]!)} to ${drawingNumber(sheetIds[2]!)}`);
  });

  it("prints no row of 21 key plan boxes", () => {
    const boxes = (count: number) => {
      const { document, sheetIds } = putPagesIn(made, first.id, Array.from({ length: count }, (_, index) => page(index + 1, `E-${index + 101}`)));
      const sheet = allSheets(document).find((one) => one.id === sheetIds[0])!;
      return JSON.stringify(planFurniture(document, sheet)?.column ?? null).split('"keyBox"').length - 1;
    };
    expect([boxes(3), boxes(21)]).toEqual([3, 0]);
  });

  it("keeps a title he typed, and leaves the job it was given as it was", () => {
    const typed = applyAction({ document: made, action: { type: "editTitleBlockField", sheetId: first.id, edit: { field: "drawingTitle", value: "Gym" } } });
    const { document } = putPagesIn(typed, first.id, [page(1, "E-101"), page(2, "E-102")]);
    expect(allSheets(document).find((sheet) => sheet.id === first.id)!.titleBlock.drawingTitle).toBe("Gym");
    expect(allSheets(typed)).toHaveLength(before);
  });
});

it("reads the floor a page's name says, and only that", () => {
  expect(["E-102 Second Floor Power Plan", "Level 3", "2nd Floor", "Basement plan"].map(floorInTitle)).toEqual([2, 3, 2, expect.any(Number)]);
  expect(["E-201", "Site plan", "Typical floor details", "Floor plan"].map(floorInTitle)).toEqual([null, null, null, null]);
});

it("says on the button what comes in", () => {
  expect([importPagesWords(0, 21), importPagesWords(1, 21), importPagesWords(3, 21), importPagesWords(21, 21)]).toEqual(["Import all 21 pages", "Import 1 page", "Import 3 pages", "Import all 21 pages"]);
});
