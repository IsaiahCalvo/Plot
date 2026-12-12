import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { customLayout, customTableOf, customTablesOf } from "../src/document/tables/custom.ts";
import { planCustomImport, planCustomPaste } from "../src/document/tables/custom-excel.ts";
import { tableSpecsOf, tableTextRows } from "../src/document/tables/index.ts";
import { actionsForEdits, gridViewOf, planGridPaste } from "../src/sheet/schedule-grid-map.ts";
import { pasteGridActions } from "../src/sheet/schedule-grid-commit.ts";

/** Slice 17 of docs/ui/ux-architecture/BUILD-PLAN.md: a table he makes himself, on its own Sheet. */

const run = (document: PlotDocument, ...actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

const OWNER = ["Tag\tDescription\tLocation\tQty\tFurnished by", ...Array.from({ length: 300 }, (_, i) => `OE-${i + 1}\tOwner TV ${i + 1}\tRoom ${100 + i}\t${(i % 4) + 1}\tOwner`)].join("\n");

function withTable(title = "Owner Equipment"): { doc: PlotDocument; id: string } {
  const doc = run(createProject({ name: "Test School" }), { type: "addCustomTable", section: "G", title });
  return { doc, id: customTablesOf(doc).at(-1)!.table.id };
}

describe("Custom tables", () => {
  it("adds a Sheet in its Section with the starter columns, listed with the tables", () => {
    const { doc, id } = withTable();
    const found = customTableOf(doc, id)!;
    expect(found.letter).toBe("G");
    expect(found.sheet.kind).toBe("schedule");
    expect(found.sheet.titleBlock.drawingTitle).toBe("Owner Equipment");
    expect(found.table.columns.map((column) => column.header)).toEqual(["Item", "Description", "Location", "Notes"]);
    expect(tableSpecsOf(doc).at(-1)!.title).toBe("Owner Equipment");
  });

  it("takes a 300-row paste with headers on an empty table as its columns, in one step, and runs on to more Sheets", () => {
    const { doc, id } = withTable();
    const view = gridViewOf(doc, `custom:${id}`);
    const plan = planGridPaste({ view, text: OWNER, anchor: { row: 0, col: 0 } });
    expect(plan.said).toMatch(/^The first row named the 5 columns\. Pasted 300 rows\./);
    const actions = pasteGridActions(view, plan);
    expect(actions).toHaveLength(1);
    const next = run(doc, ...actions);
    const table = customTableOf(next, id)!.table;
    expect(table.columns.map((column) => column.header)).toEqual(["Tag", "Description", "Location", "Qty", "Furnished by"]);
    expect(table.rows).toHaveLength(300);
    const pages = customLayout(next, customTableOf(next, id)!.sheet, table).pages.length;
    expect(pages).toBeGreaterThan(1);
    const sheets = allSheets(next).filter((sheet) => sheet.customTable?.id === id || sheet.customPage?.table === id);
    expect(sheets).toHaveLength(pages);
    // The run reads like every other run in the set: "Cable Schedule 1 of 2" (UI audit 9).
    expect(sheets[0]!.titleBlock.drawingTitle).toBe(`Owner Equipment 1 of ${pages}`);
    expect(sheets[1]!.titleBlock.drawingTitle).toBe(`Owner Equipment 2 of ${pages}`);
    expect(sheets[1]!.name).toBe(`Owner Equipment 2 of ${pages}`);
    // A renamed table renames the whole run.
    const renamed = run(next, { type: "editCustomTable", table: id, title: "Owner Gear" });
    const run2 = allSheets(renamed).filter((sheet) => sheet.customTable?.id === id || sheet.customPage?.table === id);
    expect(run2.map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(Array.from({ length: pages }, (_, i) => `Owner Gear ${i + 1} of ${pages}`));
    // Fewer rows: the extra pages go and the table's Sheet takes its plain name back.
    const short = run(next, { type: "editCustomTable", table: id, deleteRows: Array.from({ length: 290 }, (_, i) => i + 10) });
    expect(allSheets(short).filter((sheet) => sheet.customPage)).toHaveLength(0);
    expect(allSheets(short).find((sheet) => sheet.customTable?.id === id)!.titleBlock.drawingTitle).toBe("Owner Equipment");
  });

  it("types in the blank last row to add a row, and a cleared last row goes", () => {
    const { doc, id } = withTable();
    const kind = `custom:${id}` as const;
    const view = gridViewOf(doc, kind);
    expect(view.ids).toEqual(["#r0"]);
    const typed = run(doc, ...actionsForEdits(view, [{ deviceId: "#r0", key: view.columns[1]!.key, value: "Smart board" }]));
    expect(customTableOf(typed, id)!.table.rows).toEqual([["", "Smart board", "", ""]]);
    const cleared = run(typed, ...actionsForEdits(gridViewOf(typed, kind), [{ deviceId: "#r0", key: view.columns[1]!.key, value: "" }]));
    expect(customTableOf(cleared, id)!.table.rows).toEqual([]);
  });

  it("renames, reorders and removes columns with their cells, and refuses a blank or repeated name", () => {
    const { doc, id } = withTable();
    const filled = run(doc, { type: "editCustomTable", table: id, rows: [["A", "B", "C", "D"]] });
    const cols = customTableOf(filled, id)!.table.columns;
    const moved = run(filled, { type: "editCustomTable", table: id, columns: [cols[2]!, { ...cols[0]!, header: "Tag" }, cols[3]!] });
    const table = customTableOf(moved, id)!.table;
    expect(table.columns.map((column) => column.header)).toEqual(["Location", "Tag", "Notes"]);
    expect(table.rows).toEqual([["C", "A", "D"]]);
    expect(() => run(moved, { type: "editCustomTable", table: id, columns: [{ ...table.columns[0]!, header: "Tag" }, table.columns[1]!] })).toThrow(/already a column called Tag/);
    expect(() => run(moved, { type: "editCustomTable", table: id, columns: [{ ...table.columns[0]!, header: " " }] })).toThrow(/Type a name/);
  });

  it("round-trips through Excel by row number, with Survey's clash rule", () => {
    const { doc, id } = withTable();
    const kind = `custom:${id}` as const;
    const pasted = run(doc, planCustomPaste(customTableOf(doc, id)!.table, OWNER.split("\n").slice(0, 4).join("\n"), { row: 0, col: 0 }).action!);
    const exported = run(pasted, { type: "exportSchedule", kind });
    const file = tableTextRows(exported, kind);
    expect(file[0]).toEqual(["Tag", "Description", "Location", "Qty", "Furnished by"]);
    file[2]![2] = "Gym";
    file.push(["OE-4", "Projector", "Library", "1", "Owner", "Yes"]);
    file[0]!.push("Mounted");
    const table = customTableOf(exported, id)!.table;
    const plan = planCustomImport({ table, rows: file, copy: exported.scheduleCopies.tables?.[kind] });
    expect(plan.report.cells).toBeGreaterThan(1);
    const imported = run(exported, plan.action!);
    const after = customTableOf(imported, id)!.table;
    expect(after.rows[1]![2]).toBe("Gym");
    expect(after.rows).toHaveLength(4);
    expect(after.columns.at(-1)!.header).toBe("Mounted");
    // Both sides change one cell: it stops and asks.
    const mine = run(exported, { type: "editCustomTable", table: id, cells: [{ row: 0, col: table.columns[2]!.key, value: "Office" }] });
    expect(() => planCustomImport({ table: customTableOf(mine, id)!.table, rows: file.map((row, i) => (i === 1 ? row.map((cell, c) => (c === 2 ? "Lobby" : cell)) : row)), copy: exported.scheduleCopies.tables?.[kind] })).toThrow(/both changed/);
  });

  it("saves and reopens, and an old PLT without one opens unchanged", () => {
    const { doc, id } = withTable();
    const back = parsePlot(serializePlot(doc));
    expect(customTableOf(back, id)!.table).toEqual(customTableOf(doc, id)!.table);
    const plain = createProject({ name: "Old" });
    const once = serializePlot(parsePlot(serializePlot(plain)));
    expect(serializePlot(parsePlot(once))).toBe(once);
    expect(once).not.toMatch(/customTable|customPage/);
  });

  it("goes off the set with its pages and back", () => {
    const { doc, id } = withTable();
    const off = run(doc, { type: "setScheduleInSet", kind: `custom:${id}`, on: false });
    expect(customTableOf(off, id)!.sheet.inSet).toBe(false);
    const on = run(off, { type: "setScheduleInSet", kind: `custom:${id}`, on: true });
    expect(customTableOf(on, id)!.sheet.inSet).toBeUndefined();
  });
});
