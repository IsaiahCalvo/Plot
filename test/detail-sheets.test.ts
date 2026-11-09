import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { typicalsOnDetailSheet, typicalSheetOf } from "../src/document/detail-sheets.ts";
import { detailItems } from "../src/document/detail-layout.ts";
import { titleBlockScaleLabel, viewportBoxInches } from "../src/document/sheet.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { inspectIssuePdf } from "../src/document/pdf-write.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { BUILTIN_A1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { TEST_PICTURE } from "./test-picture.ts";

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

const section = (doc: PlotDocument, letter: string) => doc.sections.find((item) => item.letter === letter)!;

/** Door Typicals A1, A2, B1, C1 made out of order, a Device on each, and C2 made but unused. */
function doorJob(): PlotDocument {
  let doc = act(createProject({ name: "Details" }), { type: "createSheet", section: "B" });
  for (const [family, id] of [["C", "c1"], ["A", "a1"], ["B", "b1"], ["A", "a2"], ["C", "c2"]] as const) {
    doc = act(doc, { type: "addTypical", kind: "door", family, id });
  }
  ["a1", "a2", "b1", "c1"].forEach((typicalId, index) => {
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 3 + index * 2, yIn: 4 });
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId } });
  });
  return doc;
}

describe("detail Sheets lay themselves out", () => {
  it("shows only the Typicals in use, in code order, up to three to a Sheet, and adds a Sheet when full", () => {
    const doc = doorJob();
    const sheets = section(doc, "L").sheets;
    expect(sheets.map((sheet) => sheet.id)).toEqual(["L1", "L2"]);
    expect(sheets.map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Door Details 1 of 2", "Door Details 2 of 2"]);
    // Three fit a Sheet, but the fourth would print alone, so the two Sheets share them two and two (Nov 9, S4).
    expect(typicalsOnDetailSheet(doc, sheets[0]!).map(typicalCode)).toEqual(["A1", "A2"]);
    expect(typicalsOnDetailSheet(doc, sheets[1]!).map(typicalCode)).toEqual(["B1", "C1"]);
    expect(typicalSheetOf(doc, "c1")).toBe("L02");
    expect(typicalSheetOf(doc, "c2")).toBeNull();
    expect(section(doc, "L").title).toBe("Door Details");
  });

  it("keeps a pinned Typical nobody uses, and drops a Sheet when its Typicals go", () => {
    let doc = doorJob();
    doc = act(doc, { type: "editTypical", typicalId: "c2", patch: { pinned: true } });
    expect(typicalsOnDetailSheet(doc, section(doc, "L").sheets[1]!).map(typicalCode)).toEqual(["C1", "C2"]);
    doc = act(doc, { type: "addTypical", kind: "camera", id: "n1", patch: { pinned: true } });
    expect(section(doc, "O").sheets.map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Camera Details"]);
    doc = act(doc, { type: "editTypical", typicalId: "n1", patch: { pinned: false } });
    expect(section(doc, "O").sheets).toEqual([]);
  });

  it("prints scale None, keeps his title block edits, and will not be deleted by hand", () => {
    let doc = doorJob();
    const first = section(doc, "L").sheets[0]!;
    expect(titleBlockScaleLabel(first)).toBe("None");
    doc = act(doc, { type: "editTitleBlockField", sheetId: "L1", edit: { field: "site", value: "32 West 48th" } });
    doc = act(doc, { type: "editTypical", typicalId: "a1", patch: { subtitle: "Single door" } });
    expect(section(doc, "L").sheets[0]!.titleBlock.site).toBe("32 West 48th");
    expect(() => act(doc, { type: "deleteSheet", sheetId: "L1", devices: "unplace" })).toThrow(/lays out Detail Sheets/);
    expect(() => act(doc, { type: "dropDevice", sheetId: "L1", blockId: "block-d", xIn: 3, yIn: 3 })).toThrow(/L01 is not a floor plan/);
  });

  it("never takes the number of a Sheet he made in the Section", () => {
    let doc = act(createProject({ name: "Mixed" }), { type: "createSheet", section: "L", name: "Door schedule notes" });
    doc = act(doc, { type: "addTypical", kind: "door", id: "a1", patch: { pinned: true } });
    expect(section(doc, "L").sheets.map((sheet) => [sheet.id, sheet.kind])).toEqual([["L1", "plan"], ["L2", "detail"]]);
  });

  it("lays each column out as title, picture, parts, operation, and prints them in the PDF", async () => {
    let doc = act(createProject({ name: "Print" }), { type: "copyLibraryTypical", typical: { ...BUILTIN_A1, drawing: TEST_PICTURE, pinned: true }, cableTypes: builtinTypicalsLibrary().cableTypes, id: "a1" });
    doc = act(doc, { type: "editTypical", typicalId: "a1", patch: { pinned: true } });
    const sheet = section(doc, "L").sheets[0]!;
    const box = viewportBoxInches(sheet);
    const items = detailItems({ typicals: typicalsOnDetailSheet(doc, sheet), cableTypes: doc.cableTypes, columns: 3, w: box.w, h: box.h });
    const texts = items.filter((item) => item.kind === "text").map((item) => (item as { text: string }).text);
    expect(texts[0]).toMatch(/^Door Type A1 Layout and Wiring/);
    expect(texts).toContain("3. Electrified Mortise Lock with REX Switch (by others)");
    expect(texts.some((text) => text.startsWith("Ingress: Valid card read"))).toBe(true);
    expect(texts).toContain("Cable: L. Cable label: CR-D-xx-yy");
    const image = items.find((item) => item.kind === "image")!;
    expect(image.kind === "image" && image.x >= 0 && image.x + image.w <= box.w / 3 + 1e-9).toBe(true);
    const bytes = await renderIssuePdf(doc);
    expect(inspectIssuePdf(bytes).pageCount).toBe(1);
    const raw = Buffer.from(bytes).toString("latin1");
    expect(raw).toMatch(/\(Door Type A1 Layout and Wiring[^)]*\) Tj/);
    expect(raw).toContain("/DCTDecode");
  });
});
