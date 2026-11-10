import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { panelJob, type PanelBuild } from "../src/document/panel-layout/index.ts";
import { terminationTable } from "../src/document/panel-layout/draw-tables.ts";
import { serializeModelTableXlsx, tableData, tableSpecsOf } from "../src/document/tables/index.ts";
import { planTableImport } from "../src/document/tables/excel.ts";
import { readXlsxSheet } from "../src/document/xlsx.ts";
import { tableEditActions } from "../src/sheet/table-import.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { textWidth } from "../src/document/typical-gen/geometry.ts";
import { PATCHING_XLSX_HEADERS, patchingPagesOf, patchingTableOf } from "../src/document/patching.ts";
import { patchingPrintedColumns } from "../src/document/patching-print.ts";
import { serializeSetScheduleTsv } from "../src/document/set-schedules/excel.ts";
import { parseDelimited } from "../src/document/delimited.ts";
import type { TableView } from "../src/document/schedule-placement.ts";

/**
 * Slice 11 and 12 leftovers: the Termination Schedule as a table in the
 * docked grid, board letters clear of their tags, Patching's print columns,
 * and Excel in each table's print order.
 */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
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
  it("is in the Schedules pane and reads H01's own rows, under each panel's tag", () => {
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
    const moved = run(doc, type(doc, "D-1-02", "position", "b"));
    // Board B, Plot's port number kept (2): CR-1-04 moves off it.
    expect(ports(moved)).toContain("CR-1-02:B2");
    expect(rowOf(moved, "D-1-02").overridden).toEqual(["position", "port"]);
    const byPort = run(doc, type(doc, "D-1-02", "port", "Reader 1"));
    expect(ports(byPort)).toContain("CR-1-02:A1");
    // The same port again is no change.
    expect(type(doc, "D-1-02", "port", "Reader 2")).toEqual([]);
  });

  it("refuses a port the board doesn't have, in the panel's own words", () => {
    const doc = sample();
    expect(() => run(doc, type(doc, "D-1-02", "port", "Reader 3"))).toThrow("Board A is an LP1502. It has Reader 1 and Reader 2.");
    expect(() => run(doc, type(doc, "D-1-02", "position", "Q"))).toThrow("ACP-1-01 has boards A, B and C. Pick one of them.");
    expect(() => run(doc, type(doc, "D-1-02", "port", "spare"))).toThrow("It has Reader 1 and Reader 2.");
  });

  it("puts Plot's port back on a blank cell, and the grid marks the hand-set cells", () => {
    const doc = run(sample(), type(sample(), "D-1-02", "port", "1"));
    const view = gridViewOf(doc, "termination");
    const key = rowOf(doc, "D-1-02").key;
    expect([...(view.overridden ?? [])].filter((item) => item.startsWith(`${key}:`)).length).toBe(2);
    const back = run(doc, actionsForEdits(view, [{ deviceId: key, key: view.columns[4]!.key, value: "" }]));
    expect(ports(back)).toBe(PLOT);
    // A blank on a cell Plot set is no change.
    expect(type(sample(), "D-1-02", "port", "")).toEqual([]);
  });

  it("renames a door from its Door cell", () => {
    const doc = run(sample(), type(sample(), "D-1-02", "door", "North entry"));
    // Plot fills its ports in door order, so a new name may land the door elsewhere, as before.
    expect(rowOf(doc, "North entry")).toBeDefined();
    expect(tableData(doc, "termination").rows.length).toBe(tableData(sample(), "termination").rows.length);
  });

  it("round-trips through Excel: a Position and Port changed on one row make one move", async () => {
    const doc = sample();
    const rows = await readXlsxSheet(serializeModelTableXlsx(doc, "termination"));
    const header = rows.findIndex((row) => row.includes("Door"));
    expect(rows[header]).toEqual(["Panel", "Position", "Board", "Door", "Port", "Typical", "Cables", "Lock Power"].slice(1));
    const at = rows.findIndex((row) => row.includes("D-1-02"));
    const edited = rows.map((row, index) => (index === at ? row.map((cell, col) => (col === 0 ? "C" : col === 3 ? "Reader 1" : cell)) : row));
    const plan = planTableImport({ shown: doc, id: "termination", rows: edited });
    expect(plan.edits.length).toBe(2);
    const actions = tableEditActions(doc, "termination", plan.edits);
    expect(actions).toHaveLength(1);
    expect(ports(run(doc, actions))).toContain("CR-1-02:C1");
  });
});

type Text = { t: "text"; x: number; y: number; s: string; size: number; anchor?: string };
/** A text's box in sheet inches: its caps above the baseline, its advance across. */
const boxOf = (p: Text) => {
  const w = textWidth(p.s, p.size, { font: "arial" });
  const left = p.anchor === "middle" ? p.x - w / 2 : p.anchor === "end" ? p.x - w : p.x;
  return { left, right: left + w, top: p.y - (p.size / 72) * 0.72, bottom: p.y + (p.size / 72) * 0.05 };
};
/** The clear space between two boxes: positive when apart, either way. */
const apart = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);

describe("board letters on a panel with a door backplate", { timeout: 60000 }, () => {
  it("keep clear of each board's tag and model, measured on H01", () => {
    let doc = sample();
    const panelId = acp(doc).panel.device.id;
    for (let i = 0; i < 2; i += 1) doc = applyAction({ document: doc, action: { type: "addPanelBoard", panelId, model: "MR52" } });
    expect(acp(doc).boards.filter((board) => board.where === "door").map((board) => board.position)).toEqual(["D", "E"]);
    const h2 = doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === "H1")!;
    const prims = panelSheetColumn(doc, h2, () => null)!.drawing.prims as readonly { t: string }[];
    const gaps: number[] = [];
    prims.forEach((prim, at) => {
      const letter = prim as Text;
      if (prim.t !== "text" || letter.size !== 13 || !/^[A-Z]$/.test(letter.s)) return;
      // The words under the letter run until the board's balloon.
      for (let k = at + 1; k < prims.length && prims[k]!.t === "text"; k += 1) gaps.push(apart(boxOf(letter), boxOf(prims[k] as Text)));
    });
    expect(gaps.length).toBe(10);
    // 0.04 in is about 3 pt of white between the letter and its tag.
    expect(Math.min(...gaps)).toBeGreaterThan(0.04);
  });
});

const view = (doc: PlotDocument, kind: string, next: TableView | null): PlotDocument => applyAction({ document: doc, action: { type: "setTableView", kind, view: next } });

describe("the Patching Schedule's print columns", { timeout: 60000 }, () => {
  it("prints every column in Schneider's order until he picks", () => {
    expect(patchingPrintedColumns(sample()).map((column) => column.header)).toEqual(["Tag", "Description", "Location", "Switch", "Switch port", "Patch-panel port", "VLAN", "IP", "Subnet mask", "Gateway", "MAC", "Typical", "Sheet"]); // Typical and Sheet always close the row (look pass six)
    expect(patchingTableOf(sample())[0]).toEqual([...PATCHING_XLSX_HEADERS]);
  });

  it("prints the columns he picks, in his order, sorted, and Tag always", () => {
    const doc = view(sample(), "patching", { printColumns: ["ip", "switch", "switchPort"], order: ["ip", "switch"], sort: { col: "tag", dir: "desc" } });
    expect(patchingPrintedColumns(doc).map((column) => column.header)).toEqual(["IP", "Switch", "Tag", "Switch port", "Typical", "Sheet"]);
    // Inside each closet, last to first.
    const lines = patchingPagesOf(doc).flat();
    const runs: string[][] = [[]];
    for (const line of lines) {
      if (line.kind === "row") runs.at(-1)!.push(line.row.tag);
      else runs.push([]);
    }
    expect(runs.some((run) => run.length > 2)).toBe(true);
    for (const run of runs) expect(run).toEqual([...run].sort((a, b) => b.localeCompare(a, "en", { numeric: true, sensitivity: "base" })));
    // Plot's columns back.
    expect(patchingPrintedColumns(view(doc, "patching", null))).toHaveLength(13); // his 11, then Typical and Sheet
  });

  it("writes Excel in the print order, every column kept, the unprinted ones after", () => {
    const doc = view(sample(), "patching", { printColumns: ["tag", "ip", "switch"], order: ["ip", "tag"] });
    const rows = patchingTableOf(doc);
    expect(rows[0]).toEqual(["IP", "Tag", "Switch", "Description", "Sheet", "Location", "Switch port", "Patch-panel port", "VLAN", "Subnet mask", "Gateway", "MAC"]);
    // A closet heading stays under Tag, where an import looks for it.
    const band = rows.slice(1).find((row) => row.filter(Boolean).length === 1);
    if (band) expect(band[1]).not.toBe("");
  });
});

describe("Excel in each table's print order", { timeout: 60000 }, () => {
  it("writes the Cable Schedule's printed columns first, in order, then the rest; Plot's order without a view", () => {
    const plain = parseDelimited(serializeSetScheduleTsv(sample(), "cable"))[0]!;
    expect(plain.slice(0, 3)).toEqual(["Cable Tag", "Cable", "Cable Type"]);
    const doc = view(sample(), "cable", { printColumns: ["tag", "length", "from"], order: ["tag", "length"], sort: { col: "length", dir: "asc" } });
    const head = parseDelimited(serializeSetScheduleTsv(doc, "cable"))[0]!;
    expect(head.slice(0, 3)).toEqual(["Cable Tag", "Length", "From"]);
    expect([...head].sort()).toEqual([...plain].sort());
  });
});
