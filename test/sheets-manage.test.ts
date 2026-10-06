import { describe, expect, it } from "vitest";
import { applyAction, createProject, issuedSheets, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { drawingNumber, formatSheetInSet } from "../src/document/sheet.ts";
import { sheetIdAfter } from "../src/document/sheet-actions.ts";
import type { PlotAction, PlotDocument } from "../src/document/model.ts";
import { DROP_DEFAULT_NOTES } from "./bare-sheet.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";
import { isPatchingSheet } from "../src/document/patching.ts";

/**
 * Add, delete and reorder Sheets: one undo step each. The Drawing Number is
 * the permanent sheet id (spec story 27); only Sheet in Set and the issue
 * order follow position (stories 25-26).
 */

const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

function threeFloors(): PlotDocument {
  let doc = noAutoSchedules(createProject({ name: "Maple" }));
  doc = run(doc,
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "createSheet", section: "B", name: "Level 2", buildingFloor: 2 },
    { type: "createSheet", section: "B", name: "Level 3", buildingFloor: 3 },
    { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 5, yIn: 4 },
    { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 7, yIn: 4 },
    DROP_DEFAULT_NOTES("B2"),
    { type: "addNotes", sheetId: "B2" },
    { type: "drawLine", sheetId: "B2", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
  );
  return doc;
}

const order = (doc: PlotDocument, letter = "B"): string[] =>
  doc.sections.find((section) => section.letter === letter)!.sheets.map((sheet) => `${drawingNumber(sheet.id)} ${sheet.titleBlock.drawingTitle}`);

describe("delete a Sheet", () => {
  it("unplaces its Devices by default choice and leaves a gap, no renumber", () => {
    const doc = run(threeFloors(), { type: "deleteSheet", sheetId: "B2", devices: "unplace" });
    expect(order(doc)).toEqual(["B01 Level 1", "B03 Level 3"]);
    expect(doc.devices).toHaveLength(2);
    expect(doc.devices.every((device) => device.placement.kind === "unplaced")).toBe(true);
    // Sheet in Set counts position; the Drawing Number stays B03.
    expect(formatSheetInSet(doc, "B3")).toBe("2 of 2");
  });

  it("keeps a stock title with its number: Sheet B03 stays Sheet B03", () => {
    let doc = run(createProject({ name: "Stock" }), { type: "createSheet", section: "B" }, { type: "createSheet", section: "B" }, { type: "createSheet", section: "B" });
    doc = run(doc, { type: "deleteSheet", sheetId: "B1", devices: "unplace" });
    expect(order(doc)).toEqual(["B02 Sheet B02", "B03 Sheet B03"]);
  });

  it("deletes its Devices when he picks that", () => {
    const doc = run(threeFloors(), { type: "deleteSheet", sheetId: "B2", devices: "delete" });
    expect(doc.devices).toHaveLength(0);
  });

  it("undo puts back every Device, Shape and note; redo takes them again", () => {
    const history = createHistory();
    const start = threeFloors();
    history.reset(start);
    const after = applyWithHistory({ history, document: start, action: { type: "deleteSheet", sheetId: "B2", devices: "delete" }, label: "Delete Sheet B02" });
    expect(after.devices).toHaveLength(0);
    const undone = history.undo()!;
    expect(undone.document).toBe(start);
    expect(order(undone.document)).toEqual(["B01 Level 1", "B02 Level 2", "B03 Level 3"]);
    const b2 = undone.document.sections[1]!.sheets[1]!;
    expect(b2.shapes).toHaveLength(1);
    expect(b2.notes).not.toBeNull();
    expect(undone.document.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === "B2")).toHaveLength(2);
    expect(history.redo()!.document).toBe(after);
    expect(history.timeline().map((step) => [step.label, step.offset])).toEqual([["Open", -1], ["Delete Sheet B02", 0]]);
  });

  it("takes the whole Patching Schedule off the Sheets, keeping its Devices", () => {
    let doc = run(threeFloors(), { type: "buildPatchingSchedule" });
    const ps = issuedSheets(doc).filter((sheet) => isPatchingSheet(sheet));
    expect(ps.length).toBeGreaterThan(0);
    doc = run(doc, { type: "deleteSheet", sheetId: ps[0]!.id, devices: "unplace" });
    expect(issuedSheets(doc).some((sheet) => isPatchingSheet(sheet))).toBe(false);
    expect(doc.devices.filter((d) => d.placement.kind === "placed")).toHaveLength(2);
  });
});

describe("move a Sheet", () => {
  it("reorders within a Section keeping every id and Drawing Number", () => {
    const start = threeFloors();
    const doc = run(start, { type: "moveSheet", sheetId: "B3", section: "B", index: 0 });
    expect(order(doc)).toEqual(["B03 Level 3", "B01 Level 1", "B02 Level 2"]);
    // Nothing was renamed: Level 2's Devices still point at B2, and it is the same Sheet.
    expect(doc.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === "B2")).toBe(true);
    expect(doc.sections[1]!.sheets[2]).toBe(start.sections[1]!.sheets[1]);
    // Only Sheet in Set follows position.
    expect(formatSheetInSet(doc, "B3")).toBe("1 of 3");
    expect(formatSheetInSet(doc, "B1")).toBe("2 of 3");
    expect(formatSheetInSet(doc, "B2")).toBe("3 of 3");
  });

  it("moves across Sections to the next free number there, and survives save and reopen", () => {
    let doc = run(threeFloors(), { type: "createSheet", section: "A", name: "Cover" });
    doc = run(doc, { type: "moveSheet", sheetId: "B2", section: "A", index: 0 });
    expect(order(doc, "A")).toEqual(["A02 Level 2", "A01 Cover"]);
    // B02 is left open; B01 and B03 keep their numbers.
    expect(order(doc)).toEqual(["B01 Level 1", "B03 Level 3"]);
    expect(doc.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === "A2")).toBe(true);
    const reopened = parsePlot(serializePlot(doc));
    expect(order(reopened, "A")).toEqual(order(doc, "A"));
    expect(order(reopened)).toEqual(order(doc));
    expect(reopened.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === "A2")).toBe(true);
  });

  it("a stock title follows a move across Sections", () => {
    let doc = run(createProject({ name: "Stock" }), { type: "createSheet", section: "B" }, { type: "createSheet", section: "C" });
    doc = run(doc, { type: "moveSheet", sheetId: "B1", section: "C", index: 1 });
    expect(order(doc, "C")).toEqual(["C01 Sheet C01", "C02 Sheet C02"]);
  });

  it("numbers Patching Schedule Sheets by Section D's rule, and a Sheet moved in keeps its own number", () => {
    let doc = run(threeFloors(), { type: "buildPatchingSchedule" });
    const ps = issuedSheets(doc).find((sheet) => isPatchingSheet(sheet))!;
    expect(() => run(doc, { type: "moveSheet", sheetId: ps.id, section: "D", index: 0 })).toThrow(/Plot numbers the Patching Schedule/);
    doc = run(doc, { type: "moveSheet", sheetId: "B1", section: "D", index: 99 });
    const d = doc.sections.find((section) => section.letter === "D")!.sheets.map((sheet) => sheet.id);
    expect(d).toEqual(["D1", "D2"]);
    expect(isPatchingSheet(doc.sections.find((section) => section.letter === "D")!.sheets[0]!)).toBe(true);
    expect(doc.sections.find((section) => section.letter === "D")!.sheets[1]!.titleBlock.drawingTitle).toBe("Level 1");
  });

  it("issues the PDF in the new order", async () => {
    const doc = run(threeFloors(), { type: "moveSheet", sheetId: "B1", section: "B", index: 2 });
    expect(issuedSheets(doc).map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Level 2", "Level 3", "Level 1"]);
    const text = Array.from(await renderIssuePdf(doc), (b) => String.fromCharCode(b)).join("");
    const at = (title: string): number => text.indexOf(title);
    expect(at("Level 2")).toBeGreaterThan(0);
    expect(at("Level 2")).toBeLessThan(at("Level 3"));
    expect(at("Level 3")).toBeLessThan(at("Level 1"));
  });

  it("follows the open Sheet through a renumber, both ways", () => {
    const before = threeFloors();
    const moved = run(before, { type: "moveSheet", sheetId: "B3", section: "B", index: 0 });
    // A reorder keeps the id.
    expect(sheetIdAfter(before, moved, "B2")).toBe("B2");
    // Renumber by position: Level 2 was B2 and is now B03; undo takes it back to B2.
    const after = run(moved, { type: "renumberSheets", section: "B" });
    expect(sheetIdAfter(moved, after, "B2")).toBe("B3");
    expect(sheetIdAfter(after, moved, "B3")).toBe("B2");
    expect(sheetIdAfter(before, run(before, { type: "deleteSheet", sheetId: "B2", devices: "unplace" }), "B2")).toBeNull();
  });

  it("the history names each step with its time, oldest first", () => {
    const history = createHistory();
    const start = threeFloors();
    history.reset(start);
    const moved = applyWithHistory({ history, document: start, action: { type: "moveSheet", sheetId: "B3", section: "B", index: 0 }, label: "Move Sheet B03" });
    applyWithHistory({ history, document: moved, action: { type: "deleteSheet", sheetId: "B1", devices: "unplace" }, label: "Delete Sheet B01" });
    history.undo();
    const rows = history.timeline();
    expect(rows.map((row) => [row.label, row.offset])).toEqual([["Open", -1], ["Move Sheet B03", 0], ["Delete Sheet B01", 1]]);
    expect(rows.every((row) => typeof row.at === "number")).toBe(true);
  });

  it("a drop in place changes nothing and is not a step", () => {
    const doc = threeFloors();
    expect(run(doc, { type: "moveSheet", sheetId: "B2", section: "B", index: 1 })).toBe(doc);
  });
});

describe("new Sheets take the next free number", () => {
  const ids = (doc: PlotDocument, letter = "B"): string[] => doc.sections.find((s) => s.letter === letter)!.sheets.map((sheet) => sheet.id);

  it("a new Sheet after a delete does not fill the gap", () => {
    const doc = run(threeFloors(), { type: "deleteSheet", sheetId: "B2", devices: "unplace" }, { type: "createSheet", section: "B", name: "Level 4" });
    expect(order(doc)).toEqual(["B01 Level 1", "B03 Level 3", "B04 Level 4"]);
  });

  it("a new Sheet after a reorder takes one past the highest", () => {
    const doc = run(threeFloors(), { type: "moveSheet", sheetId: "B3", section: "B", index: 0 }, { type: "createSheet", section: "B" });
    expect(ids(doc)).toEqual(["B3", "B1", "B2", "B4"]);
  });

  it("a duplicate takes the next free number too", () => {
    const doc = run(threeFloors(), { type: "deleteSheet", sheetId: "B2", devices: "unplace" }, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 5, bringDevices: false });
    expect(ids(doc)).toEqual(["B1", "B3", "B4"]);
  });

  it("an empty Section starts at 01", () => {
    const doc = run(threeFloors(), { type: "createSheet", section: "C" });
    expect(ids(doc, "C")).toEqual(["C1"]);
  });
});

describe("Renumber Sheets in this Section", () => {
  it("renumbers by position in one undo step, and everything follows", () => {
    const history = createHistory();
    const moved = run(threeFloors(), { type: "moveSheet", sheetId: "B3", section: "B", index: 0 });
    history.reset(moved);
    const after = applyWithHistory({ history, document: moved, action: { type: "renumberSheets", section: "B" }, label: "Renumber Sheets in B" });
    expect(order(after)).toEqual(["B01 Level 3", "B02 Level 1", "B03 Level 2"]);
    // Level 2's Devices and Shapes followed it from B2 to B3.
    expect(after.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === "B3")).toBe(true);
    expect(after.sections[1]!.sheets[2]!.shapes).toHaveLength(1);
    expect(history.undo()!.document).toBe(moved);
    expect(history.timeline().map((step) => step.label)).toEqual(["Open", "Renumber Sheets in B"]);
  });

  it("closes the gaps a delete left", () => {
    const doc = run(threeFloors(), { type: "deleteSheet", sheetId: "B1", devices: "unplace" }, { type: "renumberSheets", section: "B" });
    expect(order(doc)).toEqual(["B01 Level 2", "B02 Level 3"]);
    expect(doc.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1")).toBe(true);
  });

  it("touches only its own Section, and is no step when the numbers already follow the order", () => {
    let doc = run(threeFloors(), { type: "createSheet", section: "C" }, { type: "createSheet", section: "C" });
    doc = run(doc, { type: "moveSheet", sheetId: "C2", section: "C", index: 0 });
    expect(run(doc, { type: "renumberSheets", section: "B" })).toBe(doc);
    const after = run(doc, { type: "renumberSheets", section: "C" });
    expect(after.sections.find((s) => s.letter === "C")!.sheets.map((sheet) => sheet.id)).toEqual(["C1", "C2"]);
    expect(after.sections[1]).toBe(doc.sections[1]);
  });
});
