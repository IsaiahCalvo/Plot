import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { NOTES_LAYOUT, notesContentHeightIn, noteLines } from "../src/document/notes-layout.ts";
import { blankAtCorner, chooseNotesCorner, emptyOccupancy, markBusy } from "../src/document/notes-spot.ts";
import { clampNotesBox, NOTES_MARGIN_IN, sidesOf, snapNotesMove, snapNotesResize } from "../src/document/notes-snap.ts";
import { canvasPt } from "../src/document/paper-tokens.ts";
import { viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { MIN_NOTES_WIDTH_IN } from "../src/document/notes.ts";

/**
 * Isaiah, 2026-10-07, on the sheet's Note: box: move it anywhere, resize it
 * from every side, keep it in blank paper until he moves it, and make it look
 * like the notes on Schneider's plans (no border, the same face and color).
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (doc: PlotDocument, ...actions: Action[]) => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const sheetOf = (doc: PlotDocument): Sheet => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === S)!;
const plan = () => apply(createProject({ name: "Notes box" }), { type: "createSheet", section: "B", buildingFloor: 1 });

describe("the look matches Schneider's plan notes", () => {
  it("6.29 pt on 11x17, a 15 pt drop to the first note, the number 3.8 pt in, the words 14.1 pt past it, black", () => {
    expect(NOTES_LAYOUT.textPt).toBeCloseTo(canvasPt(6.29), 9);
    expect(NOTES_LAYOUT.headPitchIn * 72).toBeCloseTo(canvasPt(15), 9);
    expect(NOTES_LAYOUT.numberIndentIn * 72).toBeCloseTo(canvasPt(3.8), 9);
    expect((NOTES_LAYOUT.textIndentIn - NOTES_LAYOUT.numberIndentIn) * 72).toBeCloseTo(canvasPt(14.1), 9);
    expect(NOTES_LAYOUT.color).toBe("#000000");
  });

  it("a new plan's general notes stand exactly as tall as their words", () => {
    const frame = sheetOf(plan()).notes!;
    expect(frame.heightIn).toBeCloseTo(notesContentHeightIn(frame), 9);
  });

  it("the frame is as tall as its lines, and wraps the words to its width", () => {
    const notes = [{ id: "a", number: 1, text: "Mount each device at the height its typical detail shows, unless noted otherwise." }];
    const wide = notesContentHeightIn({ widthIn: 12, notes });
    const narrow = notesContentHeightIn({ widthIn: 3, notes });
    expect(noteLines(notes[0]!.text, 3).length).toBeGreaterThan(noteLines(notes[0]!.text, 12).length);
    expect(narrow - wide).toBeCloseTo((noteLines(notes[0]!.text, 3).length - 1) * NOTES_LAYOUT.lineIn, 9);
  });
});

describe("moving and resizing", () => {
  it("a move or a resize marks the frame as his, and survives a save", () => {
    let doc = plan();
    expect(sheetOf(doc).notes!.placed).toBe(false);
    doc = apply(doc, { type: "moveNotes", sheetId: S, xIn: 3, yIn: 14 });
    expect(sheetOf(doc).notes!.placed).toBe(true);
    expect(sheetOf(parsePlot(serializePlot(doc))).notes!.placed).toBe(true);
    const fresh = apply(plan(), { type: "resizeNotes", sheetId: S, widthIn: 5, heightIn: 3 });
    expect(sheetOf(fresh).notes!.placed).toBe(true);
  });

  it("a resize from the top or left moves the top left and keeps the far sides", () => {
    let doc = apply(plan(), { type: "moveNotes", sheetId: S, xIn: 10, yIn: 8 });
    const before = sheetOf(doc).notes!;
    doc = apply(doc, { type: "resizeNotes", sheetId: S, xIn: before.xIn - 2, yIn: before.yIn - 1, widthIn: before.widthIn + 2, heightIn: before.heightIn + 1 });
    const after = sheetOf(doc).notes!;
    expect(after.xIn).toBeCloseTo(before.xIn - 2, 9);
    expect(after.xIn + after.widthIn).toBeCloseTo(before.xIn + before.widthIn, 9);
    expect(after.yIn + after.heightIn).toBeCloseTo(before.yIn + before.heightIn, 9);
  });

  it("Plot's own move leaves a frame he placed alone", () => {
    const doc = apply(plan(), { type: "moveNotes", sheetId: S, xIn: 3, yIn: 14 });
    const kept = apply(doc, { type: "moveNotes", sheetId: S, xIn: 20, yIn: 2, auto: true });
    expect(sheetOf(kept).notes!.xIn).toBeCloseTo(sheetOf(doc).notes!.xIn, 9);
    const untouched = apply(plan(), { type: "moveNotes", sheetId: S, xIn: 3, yIn: 14, auto: true });
    expect(sheetOf(untouched).notes!.placed).toBe(false);
    expect(sheetOf(untouched).notes!.xIn).toBeCloseTo(3, 9);
  });

  it("an old file: notes still at Plot's spot are untouched, notes anywhere else are his", () => {
    const raw = JSON.parse(serializePlot(plan()));
    const notesOf = () => raw.sections.flatMap((s: { sheets: { id: string; notes: Record<string, unknown> }[] }) => s.sheets).find((s: { id: string }) => s.id === S).notes;
    delete notesOf().placed;
    expect(sheetOf(parsePlot(JSON.stringify(raw))).notes!.placed).toBe(false);
    notesOf().xIn = 4;
    expect(sheetOf(parsePlot(JSON.stringify(raw))).notes!.placed).toBe(true);
  });
});

describe("snapping, as the other sheet objects snap", () => {
  it("a move near the margin lands on it; one near the frame line lands on that", () => {
    const sheet = sheetOf(plan());
    const area = viewportBoxInches(sheet);
    const box = { xIn: area.x + NOTES_MARGIN_IN + 0.07, yIn: 9.03, widthIn: 5, heightIn: 1.5 };
    expect(snapNotesMove(sheet, box).box.xIn).toBeCloseTo(area.x + NOTES_MARGIN_IN, 9);
    const right = { ...box, xIn: area.x + area.w - 5 - 0.05 };
    expect(snapNotesMove(sheet, right).box.xIn + 5).toBeCloseTo(area.x + area.w, 9);
  });

  it("a resize moves only the sides its handle drags, never past the drawing area or under the smallest frame", () => {
    const sheet = sheetOf(plan());
    const area = viewportBoxInches(sheet);
    expect(sidesOf("tl")).toEqual(["t", "l"]);
    expect(sidesOf("mr")).toEqual(["r"]);
    const box = { xIn: 10, yIn: 8, widthIn: 5, heightIn: 2 };
    const left = snapNotesResize(sheet, { ...box, xIn: 6.5, widthIn: 8.5 }, "ml").box;
    expect(left.xIn + left.widthIn).toBeCloseTo(15, 9);
    const tiny = snapNotesResize(sheet, { ...box, xIn: 14.9, widthIn: 0.1 }, "ml").box;
    expect(tiny.widthIn).toBeCloseTo(MIN_NOTES_WIDTH_IN, 9);
    expect(tiny.xIn + tiny.widthIn).toBeCloseTo(15, 9);
    const out = clampNotesBox(sheet, { xIn: area.x - 3, yIn: area.y + area.h, widthIn: 4, heightIn: 2 });
    expect(out.xIn).toBeCloseTo(area.x, 9);
    expect(out.yIn + out.heightIn).toBeCloseTo(area.y + area.h, 9);
  });
});

describe("untouched notes go where the paper is blank", () => {
  const area = { xIn: 0, yIn: 0, widthIn: 30, heightIn: 20 };
  const size = { widthIn: 6, heightIn: 2 };

  it("blank paper everywhere keeps Schneider's top right", () => {
    expect(chooseNotesCorner(emptyOccupancy(area), size).corner).toBe("tr");
  });

  it("a plan up in the top right (and a stamp top left) sends them to the corner with the most blank paper", () => {
    const grid = emptyOccupancy(area);
    markBusy(grid, { xIn: 8, yIn: 0, widthIn: 22, heightIn: 17 });
    markBusy(grid, { xIn: 0, yIn: 0, widthIn: 3, heightIn: 3 });
    const pick = chooseNotesCorner(grid, size);
    expect(pick.corner).toBe("bl");
    expect(blankAtCorner(grid, "bl")).toBeGreaterThan(blankAtCorner(grid, "br"));
    expect(pick.box.xIn).toBe(0);
    expect(pick.box.yIn + pick.box.heightIn).toBe(20);
  });

  it("with every corner drawn on, a clear band beside the plan", () => {
    const grid = emptyOccupancy(area);
    markBusy(grid, { xIn: 0, yIn: 0, widthIn: 30, heightIn: 6 });
    markBusy(grid, { xIn: 0, yIn: 14, widthIn: 30, heightIn: 6 });
    const pick = chooseNotesCorner(grid, size);
    expect(pick.corner).toBeNull();
    expect(pick.box.yIn).toBeGreaterThanOrEqual(6.25 - 1e-9);
    expect(pick.box.yIn + pick.box.heightIn).toBeLessThanOrEqual(13.75 + 1e-9);
  });
});
