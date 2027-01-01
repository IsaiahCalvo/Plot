import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { MATCH_LINE_WEIGHT_IN } from "../src/document/match-lines.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawMarkers } from "../src/document/print-markers.ts";
import { drawMatchLineLabels, MATCH_LINE_PRINT_CLEAR_PT, printedMatchLabel } from "../src/document/print-match-lines.ts";
import { drawNotesFrame, PRINT_NOTES } from "../src/document/print-notes.ts";
import { drawPathways } from "../src/document/print-pathways.ts";
import { DROP_DEFAULT_NOTES } from "./bare-sheet.ts";

/**
 * Notes, Markers, match lines and pathways print as Schneider Electric's
 * floor plan sets do: plain black words, a sans notes list with no box, a
 * thin match line labeled once, and black pathways.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]) => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const ops = (draw: (page: PdfPageBuilder) => void): string => {
  const page = new PdfPageBuilder();
  draw(page);
  return page.build().operators;
};

function notesDoc(): PlotDocument {
  let doc = apply(createProject({ name: "Notes" }), { type: "createSheet", section: "B", buildingFloor: 1 }, DROP_DEFAULT_NOTES(), { type: "addNotes", sheetId: "B1" });
  doc = apply(doc, { type: "addNoteItem", sheetId: "B1", text: "Verify mounting height." }, { type: "addNoteItem", sheetId: "B1", text: "Run cable in conduit above the ceiling." });
  const noteId = findSheet(doc, "B1")!.notes!.notes[1]!.id;
  return apply(doc, { type: "addMarker", sheetId: "B1", noteId, xIn: 6, yIn: 5 });
}

/** Every text run a builder wrote: its font, size, y in points and words. */
function runs(stream: string): { font: string; size: number; y: number; text: string }[] {
  return [...stream.matchAll(/\/(\w+) ([\d.]+) Tf\n[\d.]+ Tz\n(?:[-\d.]+ Tc\n)?([-\d.]+) ([-\d.]+) Td\n\((.*)\) Tj/g)].map((m) => ({
    font: m[1]!,
    size: Number(m[2]),
    y: Number(m[4]),
    text: m[5]!,
  }));
}

describe("a Marker prints as a keyed note oval, not a triangle", () => {
  it("prints the note's number in regular black Helvetica inside a white oval, no navy fill", () => {
    const doc = notesDoc();
    const stream = ops((page) => drawMarkers(page, findSheet(doc, "B1")!));
    const ink = runs(stream).filter((run) => run.font === "F1");
    expect(ink.map((run) => run.text)).toEqual(["1"]);
    expect(ink[0]!.size).toBe(10);
    expect(stream).toContain("0 0 0 rg");
    expect(stream).not.toContain("0.086 0.196 0.31 rg");
    // The oval: four curves, filled white and stroked.
    expect(stream).toContain("1 1 1 rg");
    expect(stream).toMatch(/( c ){3}| c [\s\S]* c [\s\S]* c [\s\S]* c b\n/);
  });
});

describe("the notes list prints like Schneider's", () => {
  it("sets the heading and notes in Helvetica at 1.2 times the size, with no box or fill", () => {
    const doc = notesDoc();
    const stream = ops((page) => drawNotesFrame(page, findSheet(doc, "B1")!));
    const all = runs(stream);
    expect(all[0]).toMatchObject({ font: "F1", text: "Note:" });
    expect(all[0]!.size).toBeCloseTo(PRINT_NOTES.textPt, 2);
    const body = all.slice(1);
    expect(new Set(body.map((run) => run.font))).toEqual(new Set(["F1"]));
    // The blank note Plot seeds prints nothing; the written ones count 1, 2 on paper, with no gap.
    expect(body.map((run) => run.text)).toEqual(["1", "Verify mounting height.", "2.", "Run cable in conduit above the ceiling."]);
    // Note 1 has a Marker on the plan, so its number prints in the Marker's oval, centered on the line's capitals.
    expect(body[0]!.size).toBe(10);
    expect(Math.abs(body[0]!.y - body[1]!.y)).toBeLessThan(1.5);
    expect(body[1]!.y - body[3]!.y).toBeCloseTo(PRINT_NOTES.textPt * PRINT_NOTES.pitch, 2);
    expect(body[2]!.y).toBe(body[3]!.y);
    // No paper fill, no border: the only path is the clip.
    expect(stream).not.toMatch(/ re\nf/);
    expect(stream).not.toMatch(/\nf\n/);
  });

  it("hangs every note's words past the widest number", () => {
    const doc = notesDoc();
    const stream = ops((page) => drawNotesFrame(page, findSheet(doc, "B1")!));
    const xs = [...stream.matchAll(/([-\d.]+) [-\d.]+ Td\n\((Verify|Run)/g)].map((m) => Number(m[1]));
    expect(xs).toHaveLength(2);
    expect(xs[0]).toBe(xs[1]);
  });
});

describe("a match line prints thin, labeled once", () => {
  const doc = () =>
    apply(
      createProject({ name: "Match" }),
      { type: "createSheet", section: "B", buildingFloor: 1 },
      { type: "createSheet", section: "B", buildingFloor: 2 },
      { type: "drawMatchLine", sheetId: "B1", a: P(2, 6), b: P(20, 6), targetSheetId: "B2" },
    );

  it("draws at 1 pt", () => {
    expect(MATCH_LINE_WEIGHT_IN * 72).toBeCloseTo(1, 6);
  });

  it("prints one regular label with 4 pt of clear paper above the line", () => {
    const d = doc();
    const stream = ops((page) => drawMatchLineLabels(page, d, findSheet(d, "B1")!));
    expect(stream.match(/\(MATCH LINE \\227 SEE B02\) Tj/g)).toHaveLength(2); // the halo and the ink, once
    expect(stream).toMatch(/\/F1 10 Tf[\s\S]*?\(MATCH LINE \\227 SEE B02\) Tj/);
    expect(stream).not.toContain("/F2 ");
    const label = printedMatchLabel(P(2, 6), P(20, 6), MATCH_LINE_WEIGHT_IN, "MATCH LINE")!;
    const clearPt = (6 - label.at.yIn) * 72 - 0.5 - 0.299 * 10;
    expect(clearPt).toBeCloseTo(MATCH_LINE_PRINT_CLEAR_PT, 6);
  });
});

describe("pathways print quiet", () => {
  it("strokes the home run thin and dark gray, with a regular label, not the Layer's orange", () => {
    const demo = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
    const route = [P(23.8, 13.97), P(23.8, 15.1), P(15.93, 15.1), P(15.93, 8.72), P(18.74, 8.72)];
    const doc = apply(demo, { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", toLabel: "IDF-1", points: route });
    const stream = ops((page) => drawPathways(page, doc, findSheet(doc, "B1")!));
    expect(stream).toContain("0.267 0.267 0.267 RG");
    // 0.02 in on the desk, 1.08 pt on paper: under the 1.15 pt bubble ring, and no hairline on 11x17 (0.5 pt).
    expect(stream).toContain("1.08 w");
    expect(stream).not.toContain("0.918 0.345 0.047");
    expect(stream).not.toMatch(/\/F2 [\d.]+ Tf/);
  });
});
