import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { boldWidthIn, lineWidthIn, SHAPE_TEXT_PT, tabPieces, wrapShapeText } from "../src/document/print-text.ts";

/** Cells copied from Excel into a Text box have a tab between them. The browser sets each at the next stop, one every eight spaces. */

const SPACE = boldWidthIn(" ", SHAPE_TEXT_PT);

describe("tabs in a Text box", () => {
  it("stand at the same stops whatever the words before them", () => {
    const rows = ["Camera\tFixed\tRoom", "C-1-01\tPanel\tLobby", "R-2-114\tReader\tOffice 4"].map((row) => tabPieces(row, SHAPE_TEXT_PT).map((piece) => piece.atIn / SPACE));
    for (const row of rows) {
      expect(row[0]).toBe(0);
      expect(row[1]).toBeCloseTo(16, 6);
      expect(row[2]).toBeCloseTo(32, 6);
    }
  });

  it("never go less than half a space", () => {
    const at = tabPieces(`${" ".repeat(8)}\tx`, 10)[1]!.atIn / boldWidthIn(" ", 10);
    expect(at).toBeCloseTo(16, 6);
    expect(lineWidthIn("\tx", 10)).toBeCloseTo(8 * boldWidthIn(" ", 10) + boldWidthIn("x", 10), 6);
  });

  it("count in the line's width, and a line may break after one", () => {
    const wide = lineWidthIn("Tag\tType", SHAPE_TEXT_PT);
    expect(wrapShapeText("Tag\tType", wide + 0.001)).toEqual(["Tag\tType"]);
    expect(wrapShapeText("Tag\tType", wide - 0.01)).toEqual(["Tag", "Type"]);
  });

  it("print each cell at its own place in the PDF", async () => {
    let doc = applyAction({ document: createProject({ name: "Tabs" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "drawText", sheetId: "B1", origin: { xIn: 4, yIn: 4 }, widthIn: 5, heightIn: 1, text: "Zed\tQuux\nZi\tVext" } });
    const text = Array.from(await renderIssuePdf(doc), (b) => String.fromCharCode(b)).join("");
    const xOf = (word: string): number => {
      const before = text.slice(0, text.indexOf(`(${word}) Tj`));
      expect(before.length).toBeLessThan(text.length - 1);
      return Number([...before.matchAll(/([\d.]+) [\d.]+ (?:Td|Tm)/g)].at(-1)![1]);
    };
    expect(xOf("Quux")).toBeCloseTo(xOf("Vext"), 1);
    expect(xOf("Quux") - xOf("Zed")).toBeCloseTo(8 * SPACE * 72, 1);
  });
});
