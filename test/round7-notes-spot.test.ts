import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { DEFAULT_NOTES_FRAME, MIN_NOTES_HEIGHT_IN } from "../src/document/notes.ts";
import { notesContentHeightIn } from "../src/document/notes-layout.ts";
import { chooseNotesSpot, emptyOccupancy, markBusy, type Box } from "../src/document/notes-spot.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

/**
 * Critique 6: a new Notes frame landed on the building. It now goes in empty
 * paper inside the drawing area, nearest the title block, with air around it.
 */

const AREA: Box = { xIn: 0.5, yIn: 0.5, widthIn: 32, heightIn: 23 };

function overlaps(a: Box, b: Box): boolean {
  return a.xIn < b.xIn + b.widthIn && b.xIn < a.xIn + a.widthIn && a.yIn < b.yIn + b.heightIn && b.yIn < a.yIn + a.heightIn;
}

function inside(inner: Box, outer: Box): boolean {
  const e = 1e-6;
  return inner.xIn >= outer.xIn - e && inner.yIn >= outer.yIn - e && inner.xIn + inner.widthIn <= outer.xIn + outer.widthIn + e && inner.yIn + inner.heightIn <= outer.yIn + outer.heightIn + e;
}

describe("where a new Notes frame goes", () => {
  it("on bare paper takes the standard frame at the foot of the title block's side", () => {
    const spot = chooseNotesSpot(emptyOccupancy(AREA));
    expect(spot.widthIn).toBe(DEFAULT_NOTES_FRAME.widthIn);
    expect(spot.heightIn).toBe(DEFAULT_NOTES_FRAME.heightIn);
    expect(spot.xIn + spot.widthIn).toBeCloseTo(AREA.xIn + AREA.widthIn, 1);
    expect(spot.yIn + spot.heightIn).toBeCloseTo(AREA.yIn + AREA.heightIn, 0);
  });

  it("goes round a building in the bottom-right corner, to the clear top-right", () => {
    const grid = emptyOccupancy(AREA);
    const building = { xIn: 20, yIn: 12, widthIn: 12.5, heightIn: 11.5 };
    markBusy(grid, building);
    const spot = chooseNotesSpot(grid);
    expect(overlaps(spot, building)).toBe(false);
    expect(inside(spot, AREA)).toBe(true);
    expect(spot.widthIn).toBe(DEFAULT_NOTES_FRAME.widthIn);
    expect(spot.xIn + spot.widthIn).toBeCloseTo(AREA.xIn + AREA.widthIn, 1);
    expect(spot.yIn).toBeLessThan(building.yIn);
  });

  it("keeps a quarter inch of air from the plan", () => {
    const grid = emptyOccupancy(AREA);
    const plan = { xIn: 0.5, yIn: 0.5, widthIn: 25, heightIn: 23 };
    markBusy(grid, plan);
    const spot = chooseNotesSpot(grid);
    expect(spot.xIn).toBeGreaterThanOrEqual(plan.xIn + plan.widthIn + 0.25 - 1e-6);
  });

  it("takes a narrow column when that is the only clear paper", () => {
    const grid = emptyOccupancy(AREA);
    // Clear strip 4.75 in wide on the right: the standard frame cannot fit.
    markBusy(grid, { xIn: 0.5, yIn: 0.5, widthIn: 27.25, heightIn: 23 });
    const spot = chooseNotesSpot(grid);
    expect(spot.widthIn).toBeLessThan(DEFAULT_NOTES_FRAME.widthIn);
    expect(spot.heightIn).toBe(DEFAULT_NOTES_FRAME.heightIn);
    expect(spot.xIn).toBeGreaterThan(28);
  });

  it("on a full sheet goes where the least is drawn, whole and the standard size", () => {
    const grid = emptyOccupancy(AREA);
    markBusy(grid, AREA, 0.6);
    // One lighter patch, top left: that is where it goes.
    for (let i = 0; i < grid.busy.length; i += 1) {
      const c = i % grid.cols;
      const r = Math.floor(i / grid.cols);
      if (c < 32 && r < 36) grid.busy[i] = 0.1;
    }
    const spot = chooseNotesSpot(grid);
    expect(spot.widthIn).toBe(DEFAULT_NOTES_FRAME.widthIn);
    expect(inside(spot, AREA)).toBe(true);
    expect(spot.xIn).toBeLessThan(3);
    expect(spot.yIn).toBeLessThan(3);
  });

  it("an evenly full sheet falls back to the title block's side", () => {
    const grid = emptyOccupancy(AREA);
    markBusy(grid, AREA, 1);
    const spot = chooseNotesSpot(grid);
    expect(spot.xIn + spot.widthIn).toBeCloseTo(AREA.xIn + AREA.widthIn, 1);
    expect(inside(spot, AREA)).toBe(true);
  });
});

describe("addNotes with a found spot", () => {
  function sheetAfter(at?: Box) {
    let document = applyAction({ document: createProject({ name: "Spot" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1", ...(at ? { at } : {}) } });
    return document.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!;
  }

  it("puts the frame where the desk found room, one step, as tall as its notes (round 9)", () => {
    const notes = sheetAfter({ xIn: 25, yIn: 1, widthIn: 4.4, heightIn: 7.6 }).notes!;
    expect([notes.xIn, notes.yIn, notes.widthIn, notes.heightIn]).toEqual([25, 1, 4.4, notesContentHeightIn(notes)]);
    expect(notes.notes).toHaveLength(1);
  });

  it("keeps a spot off the paper whole in the drawing area, and never below the smallest frame", () => {
    const sheet = sheetAfter({ xIn: 40, yIn: -3, widthIn: 0.2, heightIn: 0.1 });
    const notes = sheet.notes!;
    expect(notes.widthIn).toBeGreaterThanOrEqual(1.6);
    expect(notes.heightIn).toBeGreaterThanOrEqual(MIN_NOTES_HEIGHT_IN);
    // Round 9: inside the drawing area, clear of the title block.
    const area = viewportBoxInches(sheet);
    expect(notes.xIn + notes.widthIn).toBeLessThanOrEqual(area.x + area.w + 1e-9);
    expect(notes.yIn).toBe(area.y);
  });

  it("without a spot, or with a broken one, keeps the standard spot", () => {
    const plain = sheetAfter().notes!;
    expect(plain.xIn).toBe(DEFAULT_NOTES_FRAME.xIn);
    const broken = sheetAfter({ xIn: Number.NaN, yIn: 1, widthIn: 4, heightIn: 4 }).notes!;
    expect(broken.xIn).toBe(DEFAULT_NOTES_FRAME.xIn);
  });

  it("the standard spot is inside the drawing area, clear of the title block", () => {
    let document = applyAction({ document: createProject({ name: "Spot" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const sheet = document.sections.flatMap((s) => s.sheets)[0]!;
    const view = viewportBoxInches(sheet);
    const grid = emptyOccupancy({ xIn: view.x + 0.25, yIn: view.y + 0.25, widthIn: view.w - 0.5, heightIn: view.h - 0.5 });
    const spot = chooseNotesSpot(grid);
    expect(spot.xIn + spot.widthIn).toBeLessThanOrEqual(view.x + view.w);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1", at: spot } });
    expect(document.sections.flatMap((s) => s.sheets)[0]!.notes!.xIn).toBeCloseTo(spot.xIn, 6);
  });
});
