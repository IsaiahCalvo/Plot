import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { findSheet } from "../src/document/sheet.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { cellPlan, nextEditableCell, printedCellAt, printedRows } from "../src/sheet/schedule-cell.ts";

/**
 * Typing on a printed schedule Page (Isaiah, 2026-11-16): the printed cell
 * finds the grid's own cell, and the Camera Schedule's table has the printed
 * columns in the printed order.
 */

const repo = path.resolve(import.meta.dirname, "..");
const doc = sampleSchool(readFileSync(path.join(repo, "scripts/demo/demo-floor-plan.pdf")), readFileSync(path.join(repo, "scripts/demo/demo-aerial.png")));

// Since #706 the Camera Schedule prints on G07 with another schedule, so the first camera row, not row 0 (#843).
function cellIn(sheetId: string, header: string, kind?: string) {
  const sheet = findSheet(doc, sheetId)!;
  const rows = printedRows(doc, sheet);
  const one = (kind ? rows.find((row) => row.kind === kind) : rows[0])!;
  const col = one.columns.findIndex((column) => column.header === header);
  expect(col).toBeGreaterThanOrEqual(0);
  return { sheet, cell: printedCellAt(doc, sheet, one.lefts[col]! + 0.01, one.y + one.h / 2)! };
}

describe("a printed schedule cell finds the grid's cell", () => {
  it("a Camera Schedule Location edits the camera's Location through the grid", () => {
    const { cell } = cellIn("G7", "Location", "camera");
    const plan = cellPlan(doc, cell);
    expect(plan.mode).toBe("edit");
    if (plan.mode !== "edit") return;
    expect(plan.rowKey).toBe(cell.row.deviceIds[0]);
    const actions = actionsForEdits(gridViewOf(doc, "camera"), [{ deviceId: plan.rowKey, key: plan.key, value: "Typed Room" }]);
    expect(actions).toEqual([{ type: "editScheduleField", deviceId: plan.rowKey, field: "location", value: "Typed Room" }]);
  });

  it("a part number Plot works out points at the camera's Typical", () => {
    const { cell } = cellIn("G7", "Manufacturer", "camera");
    const plan = cellPlan(doc, cell);
    expect(plan.mode).toBe("source");
    if (plan.mode !== "source") return;
    expect(plan.go?.kind).toBe("typical");
    expect(plan.words).toBe("Plot reads this from Typical N1. Change it on the Typical.");
  });

  it("Tab skips Plot's own cells", () => {
    const { cell } = cellIn("G7", "Location", "camera");
    expect(nextEditableCell(doc, cell, 1)?.column.header).toBe("Block Description");
  });

  it("a Cable Schedule cell and a shared Access schedule cell find their grid rows", () => {
    for (const [sheet, kind] of [["G1", "access"], ["G4", "cable"], ["G5", "av"], ["G6", "bom"], ["G7", "camera"]] as const) {
      const rows = printedRows(doc, findSheet(doc, sheet)!).filter((row) => row.kind === kind);
      expect(rows.length, `${sheet} ${kind}`).toBeGreaterThan(0);
      const view = gridViewOf(doc, kind);
      const keyed = rows.filter((row) => row.rowKey);
      expect(keyed.every((row) => view.ids.includes(row.rowKey)), `${sheet} ${kind}`).toBe(true);
    }
  });
});

describe("the Camera Schedule's table is the printed one", () => {
  it("leads with N01's columns in N01's order, Plot's own gray", () => {
    const printed = setScheduleOf(doc, "camera").columns;
    const view = gridViewOf(doc, "camera");
    expect(view.columns.slice(0, printed.length).map((column) => column.title)).toEqual(printed.map((column) => column.header));
    const at = (header: string) => view.columns.find((column) => column.title === header)!;
    expect(at("Manufacturer").readOnly).toBe(true);
    expect(at("Location").readOnly).toBe(false);
    expect(at("Camera Part Number").key).toBe("model");
    // The grid's own inputs that never print follow: data rate, FPS, days.
    expect(view.columns.slice(printed.length).map((column) => column.key)).toContain("recordKbps");
  });

  it("its rows come in N01's order, and a blank Model shows the part N01 prints", () => {
    const printed = setScheduleOf(doc, "camera").groups[0]!.rows;
    const view = gridViewOf(doc, "camera");
    expect(view.ids.slice(0, printed.length)).toEqual(printed.map((row) => row.deviceIds[0]));
    const part = view.columns.findIndex((column) => column.key === "model");
    const printedPart = setScheduleOf(doc, "camera").columns.findIndex((column) => column.key === "part");
    expect(view.cells[0]![part]).toBe(printed[0]!.cells[printedPart]);
  });
});
