import { describe, expect, it } from "vitest";
import { bookmarkNames, pageMatches, pageName, titleBlockSheetNumber, type PageWord } from "../src/document/pdf-page-names.ts";

const W = 2592; // 36 x 24 in at 72 pt
const H = 1728;

describe("names for the pages of an architect's set", () => {
  it("names a page by its most exact bookmark, and keeps the group above it", () => {
    const names = bookmarkNames([
      { title: "Electrical", page: 11, items: [
        { title: "E-101  First Floor Power Plan", page: 11, items: [] },
        { title: "E-102 Second Floor Power Plan", page: 12, items: [] },
      ] },
      { title: "Cover", page: 0, items: [] },
      { title: "Notes (no page)", page: null, items: [] },
    ]);
    expect(names.get(11)).toEqual({ name: "E-101 First Floor Power Plan", group: "Electrical" });
    expect(names.get(12)?.group).toBe("Electrical");
    expect(names.get(0)).toEqual({ name: "Cover", group: "" });
    expect(names.size).toBe(3);
  });

  it("reads the sheet number from the title block corner, not a grid bubble or a room number", () => {
    const words: PageWord[] = [
      { text: "A", x: 2400, y: 1500, height: 24 }, // grid bubble near the corner
      { text: "A.1", x: 2300, y: 1400, height: 24 }, // dotted grid line: has a dot part, but smaller
      { text: "101", x: 900, y: 800, height: 10 }, // a room number on the plan
      { text: "E-101", x: 2450, y: 1650, height: 36 },
      { text: "E-001", x: 2400, y: 1300, height: 8 }, // a reference in the notes
    ];
    expect(titleBlockSheetNumber(words, W, H)).toBe("E-101");
    expect(titleBlockSheetNumber([{ text: "A1.01", x: 2500, y: 1680, height: 20 }], W, H)).toBe("A1.01");
    expect(titleBlockSheetNumber([{ text: "B", x: 2500, y: 1680, height: 40 }, { text: "7", x: 2520, y: 1680, height: 40 }], W, H)).toBeNull();
    expect(titleBlockSheetNumber([{ text: "E-101", x: 200, y: 200, height: 40 }], W, H)).toBeNull();
  });

  it("picks the bookmark, then the page label, then the sheet number, then Page N", () => {
    expect(pageName({ page: 3, bookmark: { name: "A-201 Elevations", group: "" }, label: "A-201", sheetNumber: "A-201" }).name).toBe("A-201 Elevations");
    expect(pageName({ page: 3, label: "T-1" }).name).toBe("T-1");
    expect(pageName({ page: 3, label: "4", sheetNumber: "E-101" }).name).toBe("E-101");
    expect(pageName({ page: 3, label: "4" }).name).toBe("Page 4");
  });

  it("filters by name, group or page number, with or without the dash", () => {
    const name = { name: "E-101 First Floor Power Plan", group: "Electrical" };
    expect(pageMatches(name, 11, "e101")).toBe(true);
    expect(pageMatches(name, 11, "power first")).toBe(true);
    expect(pageMatches(name, 11, "electrical")).toBe(true);
    expect(pageMatches(name, 11, "12")).toBe(true);
    expect(pageMatches(name, 11, "lighting")).toBe(false);
  });
});
