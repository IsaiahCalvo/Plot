import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { applyCellNoteAction, noteAt, shiftCustomNotes } from "../src/document/cell-notes.ts";
import { gridViewOf, noteColumnKey } from "../src/sheet/schedule-grid-map.ts";
import { noteCellKey } from "../src/sheet/schedule-grid-notes.ts";

/** Excel's Notes on schedule cells (Microsoft, "Insert comments and notes in Excel"). */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const note = (kind: string, row: string, col: string, text: string) => ({ type: "setCellNote", kind, row, col, text }) as PlotAction;

describe("cell notes", () => {
  it("adds, changes and takes off a note; the same words change nothing", () => {
    const one = applyCellNoteAction([], { type: "setCellNote", kind: "cable", row: "d1", col: "location", text: " Verify with the PM \r\n" });
    expect(one).toEqual([{ kind: "cable", row: "d1", col: "location", text: "Verify with the PM" }]);
    expect(applyCellNoteAction(one, { type: "setCellNote", kind: "cable", row: "d1", col: "location", text: "Verify with the PM" })).toBe(one);
    expect(noteAt(applyCellNoteAction(one, { type: "setCellNote", kind: "cable", row: "d1", col: "location", text: "Ask Len" }), "cable", "d1", "location")).toBe("Ask Len");
    expect(applyCellNoteAction(one, { type: "setCellNote", kind: "cable", row: "d1", col: "location", text: "" })).toEqual([]);
  });

  it("keeps a custom table's notes on their rows when rows go out or come in", () => {
    const notes = [{ kind: "custom:t1", row: "#r1", col: "c1", text: "a" }, { kind: "custom:t1", row: "#r3", col: "c1", text: "b" }];
    expect(shiftCustomNotes(notes, "custom:t1", { deleteRows: [1] })).toEqual([{ kind: "custom:t1", row: "#r2", col: "c1", text: "b" }]);
    expect(shiftCustomNotes(notes, "custom:t1", { insertRows: { at: 2, count: 2 } }).map((item) => item.row)).toEqual(["#r1", "#r5"]);
  });

  it("saves with the job, is one undo step's action, and reaches the grid's view", () => {
    let doc = act(newProjectDocument({ name: "Riverside" }), { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 3, yIn: 5 } as PlotAction);
    const before = gridViewOf(doc, "cable");
    const row = before.ids[0]!;
    const x = before.columns.findIndex((column) => column.key !== before.columns[0]!.key);
    const col = noteColumnKey(before, x);
    doc = act(doc, note("cable", row, col, "Pull in the ceiling"));
    expect(parsePlot(serializePlot(doc)).cellNotes).toEqual([{ kind: "cable", row, col, text: "Pull in the ceiling" }]);
    expect(gridViewOf(doc, "cable").notes?.get(noteCellKey(row, col))).toBe("Pull in the ceiling");
    expect(gridViewOf(doc, "camera").notes).toBeUndefined();
    expect(act(doc, note("cable", row, col, "")).cellNotes).toBeUndefined();
  });
});
