import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { OPEN_SCHEDULE_KINDS } from "../src/document/schedule.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { serializeSetScheduleTsv } from "../src/document/set-schedules/excel.ts";
import { MODEL_SET_KINDS, TABLE_SPECS, serializeModelTableTsv, tableData, tableFileName, tableSpec, tableTextRows } from "../src/document/tables/index.ts";
import { enclosureScheduleRows } from "../src/document/wall-fields/sheets.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { renderScheduleHtml, renderSchedulesListHtml } from "../src/sheet/schedule-ui.ts";

/**
 * BUILD-PLAN slice 5: one TableSpec for every table. The Schedules pane, the
 * grid and the export read the specs; the Enclosure and Board schedules open
 * in the grid; gray cells say why; the printed rows stay the printed rows.
 */

let doc: PlotDocument;

beforeAll(async () => {
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120000);

describe("the table specs", () => {
  it("has one spec for every table the pane opens, 21 in all", () => {
    expect(TABLE_SPECS.map((spec) => spec.id)).toEqual([...OPEN_SCHEDULE_KINDS]);
    // #706 added the RF schedule (#843).
    expect(TABLE_SPECS).toHaveLength(21);
    expect(new Set(TABLE_SPECS.map((spec) => spec.title)).size).toBe(21);
    expect(TABLE_SPECS.map((spec) => spec.title)).toContain("RF / Cellular / DAS Schedule");
    for (const spec of TABLE_SPECS) expect(spec.sheetName.length).toBeLessThanOrEqual(31);
  });

  it("gives every row one cell per column and every gray column a reason", () => {
    for (const spec of TABLE_SPECS) {
      const data = tableData(doc, spec.id);
      for (const row of data.rows) expect(row.cells, `${spec.id} ${row.key}`).toHaveLength(data.columns.length);
      expect(new Set(data.rows.map((row) => row.key)).size, spec.id).toBe(data.rows.length);
      for (const column of data.columns) if (!column.edit) expect(column.why, `${spec.id} ${column.header}`).toMatch(/^Plot /);
    }
  });

  it("reads the set schedules' rows exactly as their printed Sheets do", () => {
    for (const kind of MODEL_SET_KINDS) {
      const printed = setScheduleOf(doc, kind).groups.flatMap((group) => group.rows.map((row) => row.cells));
      expect(tableData(doc, kind).rows.map((row) => row.cells), kind).toEqual(printed);
      expect(serializeModelTableTsv(doc, kind)).toBe(serializeSetScheduleTsv(doc, kind));
    }
  });

  it("reads the Enclosure Schedule G01 prints, and the Board schedules H01 prints", () => {
    const g01 = enclosureScheduleRows(doc as never);
    const enclosure = tableData(doc, "enclosure");
    expect(g01.length).toBeGreaterThan(0);
    expect(enclosure.rows.map((row) => row.cells[2])).toEqual(g01.map((row) => row.name));
    const board = tableData(doc, "board");
    expect(board.rows.length).toBeGreaterThan(0);
    expect(board.rows[0]!.group).toBe("Board");
    expect(board.rows.some((row) => row.group === "Power supply")).toBe(true);
    expect(tableTextRows(doc, "enclosure")[0]).toEqual(enclosure.columns.map((column) => column.header));
    expect(tableFileName("Sample School", "board")).toBe("Sample School Board and Power Supply Schedule.xlsx");
  });
});

describe("the Schedules pane and the grid", () => {
  it("lists 21 tables on the Sample School, Enclosure and Board among them", () => {
    const html = renderSchedulesListHtml({ document: doc, open: null });
    // #706 added the RF schedule (#843).
    expect(html.match(/data-open-schedule="/g)).toHaveLength(21);
    expect(html).toContain('data-open-schedule="rf"');
    expect(html).toContain('data-open-schedule="enclosure"');
    expect(html).toContain("Enclosure Schedule");
    expect(html).toContain("Board and Power Supply");
    expect(html).toContain("Block Count and BOM");
  });

  it("opens the Enclosure and Board schedules in the grid, gray, saying why, a row finding its panel", () => {
    const acp = doc.devices.find((device) => /^ACP/.test(device.name) || device.blockId.includes("acp"));
    for (const kind of ["enclosure", "board"] as const) {
      const view = gridViewOf(doc, kind);
      expect(view.ids.length).toBe(tableData(doc, kind).rows.length);
      expect(view.columns.every((column) => column.readOnly && column.why)).toBe(true);
      expect(view.targets?.size).toBe(0);
      const first = view.ids[0]!;
      expect(view.picks?.get(first)).toBeTruthy();
      if (acp) expect([...view.picks!.values()]).toContain(acp.id);
      // Typing changes nothing: Plot owns every cell.
      expect(actionsForEdits(view, [{ deviceId: first, key: view.columns[1]!.key, value: "Typed" }])).toEqual([]);
      const card = renderScheduleHtml({ document: doc, kind, selectedDeviceId: null });
      expect(card).toContain(`data-schedule="${kind}"`);
      expect(card).toContain(tableSpec(kind).title);
      expect(card).toContain("Go to its Page");
      expect(card).not.toContain("data-import-pick");
      expect(card).toContain("data-schedule-grid-slot");
    }
  });

  it("draws Camera, Door and Patching from their specs, gray columns saying why", () => {
    for (const kind of ["camera", "door", "patching"] as const) {
      const view = gridViewOf(doc, kind);
      const data = tableData(doc, kind);
      // The Camera Schedule's grid leads with the printed N01 columns, then its own inputs (2026-11-16); the others are their specs.
      if (kind === "camera") expect(view.columns.slice(0, setScheduleOf(doc, "camera").columns.length).map((column) => column.title)).toEqual(setScheduleOf(doc, "camera").columns.map((column) => column.header));
      else expect(view.columns.map((column) => column.title)).toEqual(data.columns.map((column) => column.header));
      expect(view.cells).toHaveLength(data.rows.length);
      for (const column of view.columns) expect(column.readOnly ? Boolean(column.why) : true, `${kind} ${column.title}`).toBe(true);
    }
    const camera = gridViewOf(doc, "camera");
    expect(camera.columns.find((column) => column.key === "cableLength")?.why).toBe("Plot measures this along the Pathways on the plan.");
  });

  it("keeps the set schedules' white cells typed through the model", () => {
    const view = gridViewOf(doc, "cable");
    const tag = view.columns.findIndex((column) => column.title === "Cable Tag");
    expect(view.columns[tag]!.readOnly).toBe(false);
    const row = view.ids.find((id) => view.targets?.get(id)?.runId);
    expect(row).toBeTruthy();
    const actions = actionsForEdits(view, [{ deviceId: row!, key: view.columns[tag]!.key, value: "C-TEST-01" }]);
    expect(actions[0]).toMatchObject({ type: "setRunLabel", label: "C-TEST-01" });
    // Length takes a typed length for that one cable (hub fault list, Nov 10); Pathway stays Plot's.
    const length = view.columns.find((column) => column.title === "Length");
    expect(length?.readOnly).toBe(false);
    expect(actionsForEdits(view, [{ deviceId: row!, key: length!.key, value: "85" }])[0]).toMatchObject({ type: "setRunLength", lengthFt: 85 });
    const gray = view.columns.find((column) => column.title === "Pathway");
    expect(gray?.readOnly).toBe(true);
    expect(gray?.why).toBe("Plot reads this from the Pathways on the plan.");
  });
});
