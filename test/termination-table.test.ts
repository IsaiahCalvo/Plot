import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { panelJob, type PanelBuild } from "../src/document/panel-layout/index.ts";
import { terminationTable } from "../src/document/panel-layout/draw-tables.ts";
import { serializeModelTableXlsx, tableData, tableSpecsOf } from "../src/document/tables/index.ts";
import { planTableImport } from "../src/document/tables/excel.ts";
import { readXlsxSheet } from "../src/document/xlsx.ts";
import { tableEditActions } from "../src/sheet/table-import.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";

/** Slice 11 and 12 leftovers: the Termination Schedule as a table in the docked grid. */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const acp = (doc: PlotDocument): PanelBuild => panelJob(doc).builds.find((build) => build.panel.tag === "ACP-1-01")!;
const ports = (doc: PlotDocument): string => acp(doc).landings.map((l) => `${l.door.lead.name}:${l.board?.position ?? "-"}${l.port}`).join(" ");
const rowOf = (doc: PlotDocument, door: string) => tableData(doc, "termination").rows.find((row) => row.cells[2] === door)!;
const type = (doc: PlotDocument, door: string, column: string, value: string): PlotAction[] => tableEditActions(doc, "termination", [{ row: rowOf(doc, door).key, column, value }]);
const run = (doc: PlotDocument, actions: readonly PlotAction[]): PlotDocument => actions.reduce((next, action) => applyAction({ document: next, action }), doc);
const PLOT = "CR-1-06:A1 CR-1-02:A2 CR-1-03:B1 CR-1-04:B2 CR-1-05:C1 CR-1-01:C2";

beforeAll(() => {
  sample();
}, 180000);

describe("the Termination Schedule table", { timeout: 60000 }, () => {
  it("is in the Schedules pane and reads H02's own rows, under each panel's tag", () => {
    const doc = sample();
    expect(tableSpecsOf(doc).map((spec) => spec.id)).toContain("termination");
    const data = tableData(doc, "termination");
    const paper = terminationTable(acp(doc), () => null).rows;
    expect(data.groupHeader).toBe("Panel");
    expect(data.rows.map((row) => row.group)).toEqual(paper.map(() => "ACP-1-01"));
    // Typical cells carry the Sheet on paper ("A1 (L01)"); the rest match cell for cell.
    expect(data.rows.map((row) => row.cells.slice(0, 4))).toEqual(paper.map((row) => row.slice(0, 4)));
    expect(data.columns.filter((column) => column.edit).map((column) => column.header)).toEqual(["Position", "Door", "Port"]);
    expect(data.columns.filter((column) => !column.edit).every((column) => column.why)).toBe(true);
  });

  it("moves a door by its Position or Port, as the door's Port field does", () => {
    const doc = sample();
    expect(ports(doc)).toBe(PLOT);
    const moved = run(doc, type(doc, "Exterior door 1", "position", "b"));
    // Board B, Plot's port number kept (2): CR-1-04 moves off it.
    expect(ports(moved)).toContain("CR-1-02:B2");
    expect(rowOf(moved, "Exterior door 1").overridden).toEqual(["position", "port"]);
    const byPort = run(doc, type(doc, "Exterior door 1", "port", "Reader 1"));
    expect(ports(byPort)).toContain("CR-1-02:A1");
    // The same port again is no change.
    expect(type(doc, "Exterior door 1", "port", "Reader 2")).toEqual([]);
  });

  it("refuses a port the board doesn't have, in the panel's own words", () => {
    const doc = sample();
    expect(() => run(doc, type(doc, "Exterior door 1", "port", "Reader 3"))).toThrow("Board A is an LP1502. It has Reader 1 and Reader 2.");
    expect(() => run(doc, type(doc, "Exterior door 1", "position", "Q"))).toThrow("ACP-1-01 has boards A, B and C. Pick one of them.");
    expect(() => run(doc, type(doc, "Exterior door 1", "port", "spare"))).toThrow("It has Reader 1 and Reader 2.");
  });

  it("puts Plot's port back on a blank cell, and the grid marks the hand-set cells", () => {
    const doc = run(sample(), type(sample(), "Exterior door 1", "port", "1"));
    const view = gridViewOf(doc, "termination");
    const key = rowOf(doc, "Exterior door 1").key;
    expect([...(view.overridden ?? [])].filter((item) => item.startsWith(`${key}:`)).length).toBe(2);
    const back = run(doc, actionsForEdits(view, [{ deviceId: key, key: view.columns[4]!.key, value: "" }]));
    expect(ports(back)).toBe(PLOT);
    // A blank on a cell Plot set is no change.
    expect(type(sample(), "Exterior door 1", "port", "")).toEqual([]);
  });

  it("renames a door from its Door cell", () => {
    const doc = run(sample(), type(sample(), "Exterior door 1", "door", "North entry"));
    // Plot fills its ports in door order, so a new name may land the door elsewhere, as before.
    expect(rowOf(doc, "North entry")).toBeDefined();
    expect(tableData(doc, "termination").rows.length).toBe(tableData(sample(), "termination").rows.length);
  });

  it("round-trips through Excel: a Position and Port changed on one row make one move", async () => {
    const doc = sample();
    const rows = await readXlsxSheet(serializeModelTableXlsx(doc, "termination"));
    const header = rows.findIndex((row) => row.includes("Door"));
    expect(rows[header]).toEqual(["Panel", "Position", "Board", "Door", "Port", "Typical", "Cables", "Lock Power"].slice(1));
    const at = rows.findIndex((row) => row.includes("Exterior door 1"));
    const edited = rows.map((row, index) => (index === at ? row.map((cell, col) => (col === 0 ? "C" : col === 3 ? "Reader 1" : cell)) : row));
    const plan = planTableImport({ shown: doc, id: "termination", rows: edited });
    expect(plan.edits.length).toBe(2);
    const actions = tableEditActions(doc, "termination", plan.edits);
    expect(actions).toHaveLength(1);
    expect(ports(run(doc, actions))).toContain("CR-1-02:C1");
  });
});
