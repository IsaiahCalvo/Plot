import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { frontItems, listOverflow } from "../src/document/front-layout.ts";
import type { FrontItem } from "../src/document/front-layout-kit.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../src/document/sheet.ts";

/**
 * KAL-705: a long Pending RFI Log carries on past one column and one Page. Amity (blind test 04, round 2) had 31 spots
 * to confirm, each a row, and the log ran off the bottom of A03.
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const words = (items: readonly FrontItem[]): string[] => items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
const listSheets = (doc: PlotDocument): Sheet[] => allSheets(doc).filter((sheet) => sheet.kind === "drawingList");

function job(rfis: number): PlotDocument {
  let doc = act(createProject({ name: "Amity" }), { type: "createFrontSheets" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
  for (let i = 0; i < rfis; i += 1) {
    doc = act(doc, { type: "editFront", edit: { field: "rfi", index: i, rfi: { gc: "", se: String(i + 1), description: `Confirm the spot of ST-I-1-${String(i + 1).padStart(2, "0")} (Gymnasium 320): it is placed on a guess.` } } });
  }
  return doc;
}

function inside(items: readonly FrontItem[], sheet: Sheet): boolean {
  const box = viewportBoxInches(sheet);
  return items.every((item) => {
    if (item.kind === "hint") return true;
    const ys = item.kind === "rule" ? [item.y1, item.y2] : item.kind === "box" ? [item.y, item.y + item.h] : item.kind === "text" ? [item.y] : [];
    const xs = item.kind === "box" ? [item.x, item.x + item.w] : item.kind === "text" ? [item.x] : [];
    return ys.every((y) => y >= 0 && y <= box.h + 1e-6) && xs.every((x) => x >= 0 && x <= box.w + 1e-6);
  });
}

describe("KAL-705: the Pending RFI Log runs on", () => {
  it("carries 31 rows on in a second column, inside the frame, with every row printed", () => {
    const doc = job(31);
    const [sheet] = listSheets(doc);
    const items = frontItems(doc, sheet!);
    expect(inside(items, sheet!)).toBe(true);
    expect(words(items)).toContain("Pending RFI Log (continued)");
    for (let i = 1; i <= 31; i += 1) expect(words(items)).toContain(String(i));
    expect(listOverflow(doc).rfis).toBe(0);
    expect(setWarnings(doc).some((item) => item.kind === "listShort")).toBe(false);
  });

  it("says what does not fit, and runs on to an added Drawing List Page", () => {
    let doc = job(140);
    const over = listOverflow(doc);
    expect(over.rfis).toBeGreaterThan(0);
    const short = setWarnings(doc).find((item) => item.kind === "listShort");
    expect(short && setWarningText(short)).toMatch(/^The Drawing List has no room for \d+ Pending RFI rows\. Add a Drawing List Page\.$/);
    const [first] = listSheets(doc);
    expect(inside(frontItems(doc, first!), first!)).toBe(true);
    doc = act(doc, { type: "addListSheet" });
    expect(listOverflow(doc).rfis).toBe(0);
    const pages = listSheets(doc);
    const printed = pages.flatMap((sheet) => words(frontItems(doc, sheet)).filter((word) => /^\d+$/.test(word)));
    for (let i = 1; i <= 140; i += 1) expect(printed).toContain(String(i));
    for (const sheet of pages) expect(inside(frontItems(doc, sheet), sheet)).toBe(true);
    expect(words(frontItems(doc, pages[1]!))).toContain("Pending RFI Log (continued)");
  });

  it("keeps a short log as it was: no second column", () => {
    const doc = job(2);
    const [sheet] = listSheets(doc);
    expect(words(frontItems(doc, sheet!))).not.toContain("Pending RFI Log (continued)");
    expect(words(frontItems(doc, sheet!))).toContain("Pending RFI Log");
  });
});
