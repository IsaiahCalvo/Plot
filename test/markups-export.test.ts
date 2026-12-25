import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { HIGHLIGHTER_STROKE } from "../src/document/shapes.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";
import { markupsSummaryRows, renderMarkupsListHtml } from "../src/sheet/markups-panel.ts";

/** Okular's Reviews list and Bluebeam's Markups summary: every markup in the job, Page by Page, to Excel. */

function job(): PlotDocument {
  let doc = newProjectDocument({ name: "Maple" });
  const sheets = allSheets(doc);
  const first = sheets[0]!.id;
  const second = sheets[1]?.id ?? first;
  const actions: PlotAction[] = [
    { type: "drawPen", sheetId: first, points: [{ xIn: 4, yIn: 6 }, { xIn: 8, yIn: 6 }], stroke: HIGHLIGHTER_STROKE },
    { type: "drawText", sheetId: second, origin: { xIn: 5, yIn: 5 }, widthIn: 4, heightIn: 1, text: "Move this camera   to the  corridor side, per the owner's walk" },
  ];
  for (const action of actions) doc = applyAction({ document: doc, action });
  return doc;
}

describe("Markups to Excel", () => {
  it("lists every markup in the job with its Page, type, words, Layer and color", () => {
    const doc = job();
    const rows = markupsSummaryRows(doc);
    expect(rows[0]).toEqual(["Page", "Type", "Says", "Layer", "Color"]);
    expect(rows).toHaveLength(3);
    const sheets = allSheets(doc);
    expect(rows[1]).toEqual([sheets[0]!.name, "Highlight", "", expect.any(String), "#ffff00"]);
    // The words whole, not cut short as the list cuts them.
    expect(rows[2]![2]).toBe("Move this camera to the corridor side, per the owner's walk");
    expect(rows[2]![1]).toBe("Text");
  });

  it("writes a file Excel opens with the same rows", async () => {
    const rows = markupsSummaryRows(job());
    const back = await readXlsxSheet(writeXlsxSheet({ sheetName: "Markups", rows, textColumns: [0, 2] }));
    expect(back.slice(0, rows.length).map((row) => row.slice(0, 5))).toEqual(rows.map((row) => row.map(String)));
  });

  it("offers the button in the Annotations list once something is drawn", () => {
    const empty = newProjectDocument({ name: "Maple" });
    const sheet = allSheets(empty)[0]!;
    // KAL-1001: with nothing drawn the panel is one plain line, as Survey's, with no button to press.
    expect(renderMarkupsListHtml({ document: empty, sheet })).not.toContain("data-export-markups");
    const doc = job();
    expect(renderMarkupsListHtml({ document: doc, sheet: allSheets(doc)[0]! })).toMatch(/data-export-markups(?![^>]*disabled)/);
  });
});
