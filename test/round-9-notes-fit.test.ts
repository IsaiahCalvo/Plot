import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { DESK_MAX_NOTES_TYPE, notesContentHeightIn as contentAt } from "../src/document/print-notes.ts";
const notesContentHeightIn = (frame: Parameters<typeof contentAt>[0]) => contentAt(frame, DESK_MAX_NOTES_TYPE);
import { NOTES_FIT_MIN_IN } from "../src/document/notes-fit.ts";
import { DEFAULT_NOTES_FRAME } from "../src/document/notes.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { DROP_DEFAULT_NOTES } from "./bare-sheet.ts";

/**
 * Round 9, critique 8 leftover: the Notes frame stood 7.6 in tall for three
 * one-line notes. It is now as tall as its notes, never under a minimum,
 * grows as notes are added, and stays clear of the title block.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
const sheetOf = (doc: PlotDocument): Sheet => doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === S)!;
const frameOf = (doc: PlotDocument) => sheetOf(doc).notes!;
const withNotes = (at?: { xIn: number; yIn: number; widthIn: number; heightIn: number }) =>
  apply(createProject({ name: "Notes fit" }), { type: "createSheet", section: "B", buildingFloor: 1 }, DROP_DEFAULT_NOTES(S), { type: "addNotes", sheetId: S, ...(at ? { at } : {}) });
const addNote = (text: string): Action => ({ type: "addNoteItem", sheetId: S, text });
const insideArea = (doc: PlotDocument) => {
  const frame = frameOf(doc);
  const area = viewportBoxInches(sheetOf(doc));
  expect(frame.xIn).toBeGreaterThanOrEqual(area.x - 1e-9);
  expect(frame.yIn).toBeGreaterThanOrEqual(area.y - 1e-9);
  expect(frame.xIn + frame.widthIn).toBeLessThanOrEqual(area.x + area.w + 1e-9);
  expect(frame.yIn + frame.heightIn).toBeLessThanOrEqual(area.y + area.h + 1e-9);
};

describe("the Notes frame is as tall as its notes", () => {
  it("three one-line notes make a short frame, not 7.6 in", () => {
    const doc = apply(withNotes(), addNote("Verify mounting heights."), addNote("Coordinate with the GC."));
    const frame = frameOf(doc);
    expect(frame.notes).toHaveLength(3);
    expect(frame.heightIn).toBeGreaterThanOrEqual(NOTES_FIT_MIN_IN);
    expect(frame.heightIn).toBeLessThan(2.5);
    expect(frame.heightIn).toBeGreaterThanOrEqual(notesContentHeightIn(frame) - 1e-9);
  });

  it("grows with every note added, and with a note typed longer", () => {
    let doc = withNotes();
    let last = frameOf(doc).heightIn;
    for (let i = 0; i < 12; i += 1) {
      doc = apply(doc, addNote(`Note ${i + 2}.`));
      expect(frameOf(doc).heightIn).toBeGreaterThanOrEqual(last);
      last = frameOf(doc).heightIn;
    }
    expect(last).toBeGreaterThan(4);
    const id = frameOf(doc).notes[0]!.id;
    doc = apply(doc, { type: "editNote", sheetId: S, noteId: id, text: "All cable shall be plenum rated. ".repeat(12) });
    expect(frameOf(doc).heightIn).toBeGreaterThan(last);
    insideArea(doc);
  });

  it("shrinks back when notes are deleted", () => {
    let doc = apply(withNotes(), ...Array.from({ length: 10 }, (_, i) => addNote(`Note ${i}`)));
    const tall = frameOf(doc).heightIn;
    for (const note of frameOf(doc).notes.slice(1)) doc = apply(doc, { type: "deleteNote", sheetId: S, noteId: note.id });
    expect(frameOf(doc).heightIn).toBeLessThan(tall);
    expect(frameOf(doc).heightIn).toBe(NOTES_FIT_MIN_IN);
  });

  it("a frame in the lower half keeps its foot and grows upward", () => {
    let doc = withNotes();
    const foot = DEFAULT_NOTES_FRAME.yIn + DEFAULT_NOTES_FRAME.heightIn;
    expect(frameOf(doc).yIn + frameOf(doc).heightIn).toBeCloseTo(foot, 6);
    doc = apply(doc, ...Array.from({ length: 8 }, (_, i) => addNote(`Note ${i}`)));
    expect(frameOf(doc).yIn + frameOf(doc).heightIn).toBeCloseTo(foot, 6);
  });

  it("a frame in the upper half keeps its head and grows down, never past the drawing area", () => {
    let doc = withNotes({ xIn: 25, yIn: 1, widthIn: 4.4, heightIn: 7.6 });
    doc = apply(doc, ...Array.from({ length: 60 }, (_, i) => addNote(`Note ${i}`)));
    expect(frameOf(doc).yIn).toBeGreaterThanOrEqual(0.28);
    insideArea(doc);
  });
});

describe("clear of the title block", () => {
  it("a move onto the title block stops at the drawing area's edge", () => {
    const doc = apply(withNotes(), { type: "moveNotes", sheetId: S, xIn: 34, yIn: 20 });
    insideArea(doc);
  });

  it("a resize past the title block is held inside", () => {
    const doc = apply(withNotes(), { type: "resizeNotes", sheetId: S, widthIn: 20, heightIn: 3 });
    insideArea(doc);
  });
});

describe("a height he dragged", () => {
  it("stays when a note is added, and grows only when the notes need more", () => {
    let doc = apply(withNotes(), { type: "resizeNotes", sheetId: S, widthIn: 6.4, heightIn: 5 });
    expect(frameOf(doc).manualHeight).toBe(true);
    doc = apply(doc, addNote("One more."));
    expect(frameOf(doc).heightIn).toBeCloseTo(5, 6);
    doc = apply(doc, ...Array.from({ length: 16 }, (_, i) => addNote(`Note ${i}`)));
    expect(frameOf(doc).heightIn).toBeGreaterThan(5);
    expect(frameOf(doc).heightIn).toBeGreaterThanOrEqual(notesContentHeightIn(frameOf(doc)) - 1e-9);
  });

  it("a fitted frame stays fitted after a save and reopen", () => {
    let doc = parsePlot(serializePlot(apply(withNotes(), addNote("Two"), addNote("Three"))));
    expect(frameOf(doc).manualHeight).toBe(false);
    const before = frameOf(doc).heightIn;
    doc = apply(doc, addNote("Four"));
    expect(frameOf(doc).heightIn).toBeGreaterThan(before);
  });

  it("survives a save and reopen", () => {
    const doc = apply(withNotes(), { type: "resizeNotes", sheetId: S, widthIn: 6.4, heightIn: 5 });
    expect(frameOf(parsePlot(serializePlot(doc))).heightIn).toBeCloseTo(5, 6);
  });
});

describe("an old .plt", () => {
  const old = (heightIn: number) => {
    const raw = JSON.parse(serializePlot(apply(withNotes(), addNote("Two"), addNote("Three"))));
    const sheet = raw.sections.flatMap((section: { sheets: unknown[] }) => section.sheets).find((item: { id: string }) => item.id === S);
    sheet.notes.heightIn = heightIn;
    sheet.notes.yIn = 15.4;
    delete sheet.notes.manualHeight;
    return parsePlot(JSON.stringify(raw));
  };

  it("with Plot's own 7.6 in frame opens fitted to its notes, foot kept", () => {
    const frame = frameOf(old(7.6));
    expect(frame.heightIn).toBeLessThan(2.5);
    expect(frame.yIn + frame.heightIn).toBeCloseTo(23, 6);
  });

  it("with a height he picked keeps it", () => {
    expect(frameOf(old(4.3)).heightIn).toBeCloseTo(4.3, 6);
  });
});
