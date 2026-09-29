import { describe, expect, it } from "vitest";
import { applyAction, createProject, issuedSheets, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { drawingNumber, formatSheetInSet } from "../src/document/sheet.ts";
import { sheetIdAfter } from "../src/document/sheet-actions.ts";
import type { PlotAction, PlotDocument } from "../src/document/model.ts";

/** Add, delete and reorder Sheets: one undo step each, numbers that follow the order. */

const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

function threeFloors(): PlotDocument {
  let doc = createProject({ name: "Maple" });
  doc = run(doc,
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "createSheet", section: "B", name: "Level 2", buildingFloor: 2 },
    { type: "createSheet", section: "B", name: "Level 3", buildingFloor: 3 },
    { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 5, yIn: 4 },
    { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 7, yIn: 4 },
    { type: "addNotes", sheetId: "B2" },
    { type: "drawLine", sheetId: "B2", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
  );
  return doc;
}

const order = (doc: PlotDocument, letter = "B"): string[] =>
  doc.sections.find((section) => section.letter === letter)!.sheets.map((sheet) => `${drawingNumber(sheet.id)} ${sheet.titleBlock.drawingTitle}`);

describe("delete a Sheet", () => {
  it("unplaces its Devices by default choice and renumbers the Section", () => {
    const doc = run(threeFloors(), { type: "deleteSheet", sheetId: "B2", devices: "unplace" });
    expect(order(doc)).toEqual(["B01 Level 1", "B02 Level 3"]);
    expect(doc.devices).toHaveLength(2);
    expect(doc.devices.every((device) => device.placement.kind === "unplaced")).toBe(true);
    expect(formatSheetInSet(doc, "B2")).toBe("2 of 2");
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
    const ps = issuedSheets(doc).filter((sheet) => sheet.id.startsWith("PS"));
    expect(ps.length).toBeGreaterThan(0);
    doc = run(doc, { type: "deleteSheet", sheetId: ps[0]!.id, devices: "unplace" });
    expect(issuedSheets(doc).some((sheet) => sheet.id.startsWith("PS"))).toBe(false);
    expect(doc.devices.filter((d) => d.placement.kind === "placed")).toHaveLength(2);
  });
});

describe("move a Sheet", () => {
  it("reorders within a Section and the Drawing Numbers follow the order", () => {
    const doc = run(threeFloors(), { type: "moveSheet", sheetId: "B3", section: "B", index: 0 });
    expect(order(doc)).toEqual(["B01 Level 3", "B02 Level 1", "B03 Level 2"]);
    // Level 2's Devices followed their Sheet to its new number.
    const level2 = doc.sections[1]!.sheets[2]!;
    expect(doc.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === level2.id)).toBe(true);
    expect(level2.shapes).toHaveLength(1);
    expect(formatSheetInSet(doc, level2.id)).toBe("3 of 3");
  });

  it("moves across Sections and survives save and reopen", () => {
    let doc = run(threeFloors(), { type: "createSheet", section: "A", name: "Cover" });
    doc = run(doc, { type: "moveSheet", sheetId: "B1", section: "A", index: 0 });
    expect(order(doc, "A")).toEqual(["A01 Level 1", "A02 Cover"]);
    expect(order(doc)).toEqual(["B01 Level 2", "B02 Level 3"]);
    const reopened = parsePlot(serializePlot(doc));
    expect(order(reopened, "A")).toEqual(order(doc, "A"));
    expect(reopened.devices.every((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1")).toBe(true);
  });

  it("keeps Patching Schedule Sheets at the end of their Section", () => {
    let doc = run(threeFloors(), { type: "buildPatchingSchedule" });
    const ps = issuedSheets(doc).find((sheet) => sheet.id.startsWith("PS"))!;
    expect(() => run(doc, { type: "moveSheet", sheetId: ps.id, section: "D", index: 0 })).toThrow(/stay together/);
    doc = run(doc, { type: "moveSheet", sheetId: "B1", section: "D", index: 99 });
    const d = doc.sections.find((section) => section.letter === "D")!.sheets.map((sheet) => sheet.id);
    expect(d[0]).toBe("D1");
    expect(d.slice(1).every((id) => id.startsWith("PS"))).toBe(true);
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
    const after = run(before, { type: "moveSheet", sheetId: "B3", section: "B", index: 0 });
    // Level 2 was B2; after the move it is B03, and undo takes it back to B2.
    expect(sheetIdAfter(before, after, "B2")).toBe("B3");
    expect(sheetIdAfter(after, before, "B3")).toBe("B2");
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
