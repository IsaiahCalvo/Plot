import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { generalNoteTexts } from "../src/document/general-notes.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";

/**
 * A new floor plan Sheet starts with Schneider's general notes in the upper
 * right of its drawing area (coordinator's decision, 2026-10-03). He deletes
 * them per Sheet; a job made before keeps whatever its Sheets had.
 */

const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (doc: PlotDocument, id: string) => allSheets(doc).find((sheet) => sheet.id === id)!;

describe("general notes on a new floor plan", () => {
  it("New Project's B01 carries the three general notes, upper right", () => {
    const doc = newProjectDocument({ name: "Default Notes" });
    const b1 = sheetOf(doc, "B1");
    expect(b1.notes!.notes.map((note) => note.text)).toEqual(generalNoteTexts(doc));
    const view = viewportBoxInches(b1);
    expect(b1.notes!.yIn).toBeLessThan(view.y + 0.5);
    expect(b1.notes!.xIn + b1.notes!.widthIn).toBeGreaterThan(view.x + view.w - 0.5);
    // The front of the set takes none.
    expect(allSheets(doc).filter((sheet) => sheet.id.startsWith("A")).every((sheet) => sheet.notes === null)).toBe(true);
  });

  it("an added floor plan gets them; a Sheet in another Section does not", () => {
    const doc = run(createProject({ name: "Sections" }), { type: "createSheet", section: "B", buildingFloor: 2 }, { type: "createSheet", section: "C" });
    expect(sheetOf(doc, "B1").notes!.notes).toHaveLength(3);
    expect(sheetOf(doc, "C1").notes).toBeNull();
  });

  it("deletes per Sheet, and stays deleted through a save and reopen", () => {
    let doc = run(createProject({ name: "Delete" }), { type: "createSheet", section: "B" }, { type: "createSheet", section: "B" });
    doc = run(doc, { type: "removeNotes", sheetId: "B1" });
    const opened = parsePlot(serializePlot(doc));
    expect(sheetOf(opened, "B1").notes).toBeNull();
    expect(sheetOf(opened, "B2").notes!.notes).toHaveLength(3);
  });

  it("leaves a job made before alone when it opens", () => {
    const doc = run(createProject({ name: "Old job" }), { type: "createSheet", section: "B" }, { type: "removeNotes", sheetId: "B1" });
    // As a PLT saved before the default: its plan has no Notes frame.
    const opened = parsePlot(serializePlot(doc));
    expect(sheetOf(opened, "B1").notes).toBeNull();
  });
});
