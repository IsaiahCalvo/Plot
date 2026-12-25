import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MIN_NOTES_HEIGHT_IN } from "../src/document/notes.ts";
import {
  applyAction,
  createProject,
  encodeUnderlayBytes,
  highlightedMarkerIds,
  highlightedNoteId,
  markerNumber,
  NOTES_HEADING,
  openPlot,
  savePlot,
} from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-notes-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withSheet() {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B", buildingFloor: 2 },
  });
}

function addNotes(document: ReturnType<typeof createProject>) {
  return applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
}

function sheetOf(document: ReturnType<typeof createProject>) {
  const sheet = document.sections[1]?.sheets[0];
  if (!sheet) {
    throw new Error("Need Sheet B1");
  }
  return sheet;
}

describe("Notes frame", () => {
  it("adds one Notes frame as Note: plus a numbered list", () => {
    const document = addNotes(withSheet());
    const sheet = sheetOf(document);
    expect(sheet.notes).toBeDefined();
    expect(NOTES_HEADING).toBe("Note:");
    expect(sheet.notes?.notes).toHaveLength(1);
    expect(sheet.notes?.notes[0]).toMatchObject({ number: 1, text: "" });
    expect(JSON.stringify(sheet.notes)).not.toMatch(/banner/i);
  });

  it("rejects a second Notes frame on the same Sheet", () => {
    const document = addNotes(withSheet());
    expect(() => applyAction({ document, action: { type: "addNotes", sheetId: "B1" } })).toThrow(/already has Keynotes/);
  });

  it("moves and resizes on the paper without touching the Underlay or title block", () => {
    let document = addNotes(withSheet());
    document = applyAction({
      document,
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "earth.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
        sourceWidth: 48,
        sourceHeight: 32,
      },
    });
    const before = sheetOf(document);
    const underlay = before.viewport.underlay;
    document = applyAction({ document, action: { type: "moveNotes", sheetId: "B1", xIn: 2, yIn: 3 } });
    document = applyAction({ document, action: { type: "resizeNotes", sheetId: "B1", widthIn: 4.5, heightIn: 5 } });
    const after = sheetOf(document);
    expect(after.notes).toMatchObject({ xIn: 2, yIn: 3, widthIn: 4.5, heightIn: 5 });
    expect(after.viewport.underlay).toEqual(underlay);
    expect(after.titleBlock).toEqual(before.titleBlock);
    expect(after.template).toEqual(before.template);
  });

  it("does not move Notes when the Underlay is nudged", () => {
    let document = addNotes(withSheet());
    document = applyAction({
      document,
      action: {
        type: "placeUnderlay",
        sheetId: "B1",
        fileName: "earth.png",
        mimeType: "image/png",
        bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
        sourceWidth: 48,
        sourceHeight: 32,
      },
    });
    const notes = sheetOf(document).notes;
    const titleBlock = sheetOf(document).titleBlock;
    document = applyAction({ document, action: { type: "nudgeUnderlay", sheetId: "B1", xIn: 1.4, yIn: 0.8 } });
    expect(sheetOf(document).notes).toEqual(notes);
    expect(sheetOf(document).titleBlock).toEqual(titleBlock);
    expect(sheetOf(document).viewport.underlay?.placement).toMatchObject({ xIn: 1.4, yIn: 0.8 });
  });

  it("keeps wrapping text on a Note", () => {
    let document = addNotes(withSheet());
    const noteId = sheetOf(document).notes!.notes[0]!.id;
    const text = "Verify camera coverage at the loading dock, then confirm the door hardware package matches the typical.";
    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B1", noteId, text },
    });
    expect(sheetOf(document).notes?.notes[0]?.text).toBe(text);
  });

  it("allows an empty Note", () => {
    let document = addNotes(withSheet());
    const noteId = sheetOf(document).notes!.notes[0]!.id;
    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B1", noteId, text: "temp" },
    });
    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B1", noteId, text: "" },
    });
    expect(sheetOf(document).notes?.notes[0]?.text).toBe("");
  });

  it("clamps a tiny resize to the minimum Notes size", () => {
    let document = addNotes(withSheet());
    document = applyAction({
      document,
      action: { type: "resizeNotes", sheetId: "B1", widthIn: 0.1, heightIn: 0.1 },
    });
    expect(sheetOf(document).notes?.widthIn).toBeGreaterThanOrEqual(1.6);
    expect(sheetOf(document).notes?.heightIn).toBeGreaterThanOrEqual(MIN_NOTES_HEIGHT_IN);
    document = applyAction({
      document,
      action: { type: "resizeNotes", sheetId: "B1", widthIn: 0, heightIn: -2 },
    });
    expect(sheetOf(document).notes?.widthIn).toBeGreaterThanOrEqual(1.6);
    expect(sheetOf(document).notes?.heightIn).toBeGreaterThanOrEqual(MIN_NOTES_HEIGHT_IN);
  });
});

describe("Markers point at Notes", () => {
  it("lets one Note own many Markers and shows the list number on each", () => {
    let document = addNotes(withSheet());
    const note1 = sheetOf(document).notes!.notes[0]!;
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 4, yIn: 3 },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 8, yIn: 5, puff: true },
    });
    const sheet = sheetOf(document);
    expect(sheet.markers).toHaveLength(2);
    expect(sheet.markers.every((marker) => marker.noteId === note1.id)).toBe(true);
    expect(sheet.markers.map((marker) => markerNumber(sheet.notes, marker))).toEqual([1, 1]);
    expect(sheet.markers[1]?.puff).toBe(true);
  });

  it("updates every Marker when the list number changes", () => {
    let document = addNotes(withSheet());
    const note1 = sheetOf(document).notes!.notes[0]!;
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 4, yIn: 3 },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 6, yIn: 4 },
    });
    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B1", noteId: note1.id, number: 7 },
    });
    const sheet = sheetOf(document);
    expect(sheet.notes?.notes[0]?.number).toBe(7);
    expect(sheet.markers.map((marker) => markerNumber(sheet.notes, marker))).toEqual([7, 7]);
  });

  it("does not rename the list when one Marker is retargeted", () => {
    let document = addNotes(withSheet());
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1", text: "Second" } });
    const [note1, note2] = sheetOf(document).notes!.notes;
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1!.id, xIn: 3, yIn: 3 },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1!.id, xIn: 5, yIn: 3 },
    });
    const markerA = sheetOf(document).markers[0]!;
    const beforeNumbers = sheetOf(document).notes!.notes.map((note) => ({ id: note.id, number: note.number, text: note.text }));
    document = applyAction({
      document,
      action: { type: "retargetMarker", sheetId: "B1", markerId: markerA.id, noteId: note2!.id },
    });
    const sheet = sheetOf(document);
    expect(sheet.notes?.notes.map((note) => ({ id: note.id, number: note.number, text: note.text }))).toEqual(beforeNumbers);
    expect(markerNumber(sheet.notes, sheet.markers[0]!)).toBe(2);
    expect(markerNumber(sheet.notes, sheet.markers[1]!)).toBe(1);
  });

  it("selecting a Note highlights its Markers, and the other way around", () => {
    let document = addNotes(withSheet());
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1" } });
    const note1 = sheetOf(document).notes!.notes[0]!;
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 2, yIn: 2 },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 3, yIn: 2 },
    });
    const [markerA, markerB] = sheetOf(document).markers;

    document = applyAction({
      document,
      action: { type: "selectNote", sheetId: "B1", noteId: note1.id },
    });
    expect(document.selection).toEqual({ kind: "note", sheetId: "B1", noteId: note1.id });
    expect(highlightedNoteId(document.selection, sheetOf(document).markers)).toBe(note1.id);
    expect(highlightedMarkerIds(document.selection, sheetOf(document).markers).sort()).toEqual(
      [markerA!.id, markerB!.id].sort(),
    );

    document = applyAction({
      document,
      action: { type: "selectMarker", sheetId: "B1", markerId: markerA!.id },
    });
    expect(document.selection).toEqual({ kind: "marker", sheetId: "B1", markerId: markerA!.id });
    expect(highlightedNoteId(document.selection, sheetOf(document).markers)).toBe(note1.id);
    expect(highlightedMarkerIds(document.selection, sheetOf(document).markers)).toContain(markerA!.id);
    expect(highlightedMarkerIds(document.selection, sheetOf(document).markers)).toContain(markerB!.id);
  });

  it("rejects a Marker off the Viewport", () => {
    const document = addNotes(withSheet());
    const noteId = sheetOf(document).notes!.notes[0]!.id;
    expect(() =>
      applyAction({
        document,
        action: { type: "addMarker", sheetId: "B1", noteId, xIn: -1, yIn: 2 },
      }),
    ).toThrow(/Viewport/);
    expect(() =>
      applyAction({
        document,
        action: { type: "addMarker", sheetId: "B1", noteId, xIn: 40, yIn: 2 },
      }),
    ).toThrow(/Viewport/);
  });

  it("deletes a Note and the Markers that pointed at it", () => {
    let document = addNotes(withSheet());
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1", text: "Keep" } });
    const [note1, note2] = sheetOf(document).notes!.notes;
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1!.id, xIn: 2, yIn: 2 },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note2!.id, xIn: 4, yIn: 2 },
    });
    document = applyAction({
      document,
      action: { type: "deleteNote", sheetId: "B1", noteId: note1!.id },
    });
    const sheet = sheetOf(document);
    expect(sheet.notes?.notes.map((note) => note.id)).toEqual([note2!.id]);
    expect(sheet.markers).toHaveLength(1);
    expect(sheet.markers[0]?.noteId).toBe(note2!.id);
    expect(document.selection).toEqual({ kind: "none" });
  });
});

describe("save and open Notes", () => {
  it("keeps Notes, numbers, and Markers after save and open", () => {
    const folder = tempDir();
    let document = addNotes(withSheet());
    document = applyAction({ document, action: { type: "addNoteItem", sheetId: "B1", text: "Mount the WAP" } });
    const note1 = sheetOf(document).notes!.notes[0]!;
    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B1", noteId: note1.id, text: "Verify cameras", number: 1 },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId: note1.id, xIn: 7, yIn: 6, puff: true },
    });
    document = applyAction({
      document,
      action: { type: "moveNotes", sheetId: "B1", xIn: 3.25, yIn: 12 },
    });
    const filePath = savePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
    });
    const opened = openPlot({ path: filePath });
    const sheet = opened.sections[1]?.sheets[0];
    expect(sheet?.notes?.xIn).toBe(3.25);
    expect(sheet?.notes?.yIn).toBe(12);
    expect(sheet?.notes?.notes.map((note) => ({ number: note.number, text: note.text }))).toEqual([
      { number: 1, text: "Verify cameras" },
      { number: 2, text: "Mount the WAP" },
    ]);
    expect(sheet?.markers).toHaveLength(1);
    expect(sheet?.markers[0]?.noteId).toBe(note1.id);
    expect(sheet?.markers[0]?.puff).toBe(true);
    expect(markerNumber(sheet?.notes, sheet!.markers[0]!)).toBe(1);
  });
});
