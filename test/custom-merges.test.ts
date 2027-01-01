import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { customLayout, customTableOf, customTablesOf } from "../src/document/tables/custom.ts";
import { PAGE_PAD_IN, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import * as sheetjs from "xlsx";
import { serializeModelTableXlsx } from "../src/document/tables/index.ts";
import { readXlsxSheetWith, xlsxMergesOf } from "../src/document/xlsx.ts";
import { planCustomImport } from "../src/document/tables/custom-excel.ts";
import {
  clearCovered,
  isCovered,
  mergesAfterColumns,
  mergesAfterDelete,
  mergesAfterInsert,
  mergesForColumns,
  normalizeMerges,
  parseMerges,
  snapBox,
  withMerge,
  withoutMergesIn,
  wordsLost,
  type CellMerge,
} from "../src/document/tables/custom-merges.ts";

/** Merge cells in a custom table (Rayon, January 2026): the model's own rules. */

const m = (row: number, col: number, rows: number, cols: number): CellMerge => ({ row, col, rows, cols });

describe("merge model", () => {
  it("keeps merges inside the table, drops one cell alone and a later overlap", () => {
    expect(normalizeMerges([m(0, 0, 2, 2), m(1, 1, 2, 2), m(5, 0, 1, 1), m(3, 3, 5, 5)], 5, 4)).toEqual([m(0, 0, 2, 2), m(3, 3, 2, 1)]);
  });

  it("reads a damaged list as no merge", () => {
    expect(parseMerges("x", 3, 3)).toEqual([]);
    expect(parseMerges([{ row: 0, col: 0, rows: 2 }, { row: 0, col: 1, rows: 1, cols: 2 }, null], 3, 3)).toEqual([m(0, 1, 1, 2)]);
  });

  it("grows a pick over the merges it touches, and merging takes their place", () => {
    const merges = [m(1, 1, 2, 2)];
    expect(snapBox(merges, { row1: 0, col1: 0, row2: 1, col2: 1 })).toEqual({ row1: 0, col1: 0, row2: 2, col2: 2 });
    expect(withMerge(merges, { row1: 0, col1: 0, row2: 1, col2: 1 })).toEqual([m(0, 0, 3, 3)]);
    expect(withMerge([], { row1: 2, col1: 2, row2: 2, col2: 2 })).toEqual([]);
    expect(withoutMergesIn([m(0, 0, 2, 2), m(4, 0, 1, 3)], { row1: 1, col1: 1, row2: 1, col2: 1 })).toEqual([m(4, 0, 1, 3)]);
  });

  it("counts the words a merge drops and blanks the cells it covers", () => {
    const rows = [["a", "b"], ["", "d"]];
    expect(wordsLost(rows, { row1: 0, col1: 0, row2: 1, col2: 1 })).toBe(2);
    expect(clearCovered(rows, [m(0, 0, 2, 2)])).toEqual([["a", ""], ["", ""]]);
    expect(isCovered([m(0, 0, 2, 2)], 0, 0)).toBe(false);
    expect(isCovered([m(0, 0, 2, 2)], 1, 0)).toBe(true);
  });

  it("shifts down and grows on rows put in, shrinks and moves up on rows taken out", () => {
    const merges = [m(2, 0, 3, 2)];
    expect(mergesAfterInsert(merges, 0, 2)).toEqual([m(4, 0, 3, 2)]);
    expect(mergesAfterInsert(merges, 2, 1)).toEqual([m(3, 0, 3, 2)]);
    expect(mergesAfterInsert(merges, 3, 2)).toEqual([m(2, 0, 5, 2)]);
    expect(mergesAfterInsert(merges, 5, 2)).toEqual(merges);
    expect(mergesAfterDelete(merges, [0])).toEqual([m(1, 0, 3, 2)]);
    expect(mergesAfterDelete(merges, [2])).toEqual([m(2, 0, 2, 2)]);
    expect(mergesAfterDelete(merges, [0, 3, 4])).toEqual([m(1, 0, 1, 2)]);
    expect(mergesAfterDelete([m(2, 0, 3, 1)], [0, 3, 4])).toEqual([]);
    expect(mergesAfterDelete([m(2, 0, 3, 2)], [1, 3])).toEqual([m(1, 0, 2, 2)]);
  });

  it("follows its columns by key: a new column inside widens it, another block's column moved in breaks it", () => {
    const merges = [m(0, 1, 1, 2)];
    expect(mergesAfterColumns(merges, ["a", "b", "c", "d"], ["a", "b", "c", "d"])).toEqual(merges);
    expect(mergesAfterColumns(merges, ["a", "b", "c", "d"], ["a", "b", "x", "c", "d"])).toEqual([m(0, 1, 1, 3)]);
    expect(mergesAfterColumns(merges, ["a", "b", "c", "d"], ["a", "c", "d"])).toEqual([]);
    expect(mergesAfterColumns([m(0, 0, 2, 3)], ["a", "b", "c"], ["a", "c"])).toEqual([m(0, 0, 2, 2)]);
    expect(mergesAfterColumns(merges, ["a", "b", "c", "d"], ["b", "a", "c", "d"])).toEqual([]);
    expect(mergesAfterColumns(merges, ["a", "b", "c", "d"], ["c", "b", "a", "d"])).toEqual([m(0, 0, 1, 2)]);
  });

  it("maps merges onto the printed columns", () => {
    expect(mergesForColumns([m(0, 1, 2, 3)], [0, 2, 3])).toEqual([m(0, 1, 2, 2)]);
    expect(mergesForColumns([m(0, 1, 1, 2)], [0, 3])).toEqual([]);
    expect(mergesForColumns([m(0, 1, 1, 2)], [1, 0, 2])).toEqual([]);
  });
});

const run = (document: PlotDocument, ...actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

function table(rows: string[][]): { doc: PlotDocument; id: string } {
  const doc = run(createProject({ name: "Test School" }), { type: "addCustomTable", section: "G", title: "Door Sets", headers: ["Set", "Item", "Qty", "Notes"], rows });
  return { doc, id: customTablesOf(doc).at(-1)!.table.id };
}

describe("merged cells in a custom table", () => {
  const rows = [["Set 1", "Hinges", "3", ""], ["", "Lockset", "1", ""], ["Set 2", "Closer", "1", "x"], ["", "Stop", "1", ""]];

  it("merges in one step, keeps the top-left words, saves and opens again", () => {
    const { doc, id } = table(rows);
    const merged = run(doc, { type: "editCustomTable", table: id, merges: [m(2, 2, 2, 2)], what: "Merge cells in Door Sets" });
    const found = customTableOf(merged, id)!.table;
    expect(found.merges).toEqual([m(2, 2, 2, 2)]);
    expect(found.rows[2]).toEqual(["Set 2", "Closer", "1", ""]);
    const back = customTableOf(parsePlot(serializePlot(merged)), id)!.table;
    expect(back.merges).toEqual([m(2, 2, 2, 2)]);
    // An old file has no merges and opens as it was.
    expect(customTableOf(parsePlot(serializePlot(doc)), id)!.table.merges).toBeUndefined();
  });

  it("keeps a merge's blank rows at the foot, and moves merges with rows put in and taken out", () => {
    const { doc, id } = table(rows);
    const merged = run(doc, { type: "editCustomTable", table: id, merges: [m(2, 0, 2, 1)] });
    expect(customTableOf(merged, id)!.table.rows).toHaveLength(4);
    const cleared = run(merged, { type: "editCustomTable", table: id, cells: [{ row: 3, col: "c2", value: "" }, { row: 3, col: "c3", value: "" }] });
    expect(customTableOf(cleared, id)!.table.rows).toHaveLength(4);
    const inserted = run(merged, { type: "editCustomTable", table: id, insertRows: { at: 0, count: 1 } });
    expect(customTableOf(inserted, id)!.table.merges).toEqual([m(3, 0, 2, 1)]);
    const gone = run(merged, { type: "editCustomTable", table: id, deleteRows: [3] });
    expect(customTableOf(gone, id)!.table.merges).toBeUndefined();
  });
});

describe("merged cells on paper", () => {
  const rows = [["Door hardware for every set", "", "", ""], ["Set 1", "Hinges", "3", ""], ["", "Lockset", "1", ""], ["Set 2", "Closer", "1", ""]];

  it("prints a row merged across and a block merged down as one cell each", () => {
    const { doc, id } = table(rows);
    const merged = run(doc, { type: "editCustomTable", table: id, merges: [m(0, 0, 1, 4), m(1, 0, 2, 1)] });
    const found = customTableOf(merged, id)!;
    const layout = customLayout(merged, found.sheet, found.table);
    const items = schedulePageItems(layout, 0);
    const lefts = layout.widths.map((_, index) => PAGE_PAD_IN + layout.widths.slice(0, index).reduce((sum, width) => sum + width, 0));
    const [first, second, third] = layout.pages[0]!.lines;
    const top = layout.top + layout.header.h;
    // No column rule inside the row merged across.
    const inside = items.filter((item) => item.kind === "rule" && item.x1 === item.x2 && item.y1 === top && lefts.slice(1).includes(item.x1));
    expect(inside).toHaveLength(0);
    expect(items.filter((item) => item.kind === "text" && item.text === "Door hardware for every set")).toHaveLength(1);
    // The block merged down has no rule across its top on its second row.
    const y3 = top + first!.h + second!.h;
    const across = items.filter((item) => item.kind === "rule" && item.y1 === y3 && item.y2 === y3 && item.x1 === lefts[0]);
    expect(across).toHaveLength(0);
    expect(third!.merged[0]).toBe(true);
    // A wide merged cell sizes no column: the first column stays narrow.
    expect(layout.widths[0]!).toBeLessThan(layout.widths.reduce((sum, width) => sum + width, 0) / 2);
  });

  it("shows a block's words again when it runs on to the next page", () => {
    const long = Array.from({ length: 160 }, (_, i) => [i === 0 ? "All rooms" : "", `Item ${i + 1}`, "1", ""]);
    const { doc, id } = table(long);
    const merged = run(doc, { type: "editCustomTable", table: id, merges: [m(0, 0, 160, 1)] });
    const found = customTableOf(merged, id)!;
    const layout = customLayout(merged, found.sheet, found.table);
    expect(layout.pages.length).toBeGreaterThan(1);
    const second = schedulePageItems(layout, 1);
    expect(second.some((item) => item.kind === "text" && item.text === "All rooms")).toBe(true);
    expect(layout.pages[1]!.lines[0]!.merged[0]).toBeFalsy();
    expect(layout.pages[1]!.lines[1]!.merged[0]).toBe(true);
  });
});

describe("merged cells in Excel", () => {
  const rows = [["Door hardware for every set", "", "", ""], ["Set 1", "Hinges", "3", ""], ["", "Lockset", "1", ""], ["Set 2", "Closer", "1", ""]];

  it("writes the merges, reads them back, and an empty table takes them with the rows", () => {
    const { doc, id } = table(rows);
    const merged = run(doc, { type: "editCustomTable", table: id, merges: [m(0, 0, 1, 4), m(1, 0, 2, 1)] });
    const bytes = serializeModelTableXlsx(merged, `custom:${id}`);
    const book = sheetjs.read(bytes, { type: "array" });
    expect(book.Sheets[book.SheetNames[0]!]!["!merges"]?.map((range) => sheetjs.utils.encode_range(range))).toEqual(["A2:D2", "A3:A4"]);
    const read = readXlsxSheetWith(sheetjs, bytes);
    expect(xlsxMergesOf(read)).toEqual([m(1, 0, 1, 4), m(2, 0, 2, 1)]);
    const { doc: empty, id: other } = withEmpty();
    const plan = planCustomImport({ table: customTableOf(empty, other)!.table, rows: read, merges: xlsxMergesOf(read) });
    const after = customTableOf(run(empty, plan.action!), other)!.table;
    expect(after.merges).toEqual([m(0, 0, 1, 4), m(1, 0, 2, 1)]);
    expect(after.rows).toHaveLength(4);
  });

  it("adds a block merged in Excel to a full table, beside its own merges", () => {
    const { doc, id } = table(rows);
    const merged = run(doc, { type: "editCustomTable", table: id, merges: [m(0, 0, 1, 4)] });
    const read = readXlsxSheetWith(sheetjs, serializeModelTableXlsx(merged, `custom:${id}`));
    const plan = planCustomImport({ table: customTableOf(merged, id)!.table, rows: read, merges: [m(1, 0, 1, 4), m(3, 2, 2, 1)] });
    expect(plan.action?.what).toBe("Import merged cells into Door Sets");
    expect(customTableOf(run(merged, plan.action!), id)!.table.merges).toEqual([m(0, 0, 1, 4), m(2, 2, 2, 1)]);
  });
});

function withEmpty(): { doc: PlotDocument; id: string } {
  const doc = run(createProject({ name: "Test School" }), { type: "addCustomTable", section: "G", title: "Empty" });
  return { doc, id: customTablesOf(doc).at(-1)!.table.id };
}
