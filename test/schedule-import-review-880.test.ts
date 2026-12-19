import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { deviceField } from "../src/document/device.ts";
import { autoRoomsFor, withAutoLocations } from "../src/document/auto-location.ts";
import { applyScheduleExcelOn, parseScheduleXlsx, serializeScheduleXlsx, skippedScheduleColumns } from "../src/document/schedule.ts";
import { skippedColumnsLine } from "../src/document/excel-import.ts";
import { tableImportSummary } from "../src/document/tables/excel.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { importPreviewOf, renderImportPreviewHtml } from "../src/sheet/import-preview.ts";

/** Tester, PR 880 (issue 783): a "Foreman" column was skipped with no word, and an untouched export listed false Location changes. */
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

/** A room named Library 103 with one camera in it, its Location typed as that same room. */
function job(): PlotDocument {
  let doc = apply(
    createProject({ name: "Review" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
    { type: "drawZone", sheetId: S, at: P(5, 5), name: "Library 103" },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 5, yIn: 5 },
    { type: "openSchedule", kind: "camera" },
  );
  doc = apply(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "location", value: "Library 103" });
  return apply(doc, { type: "exportSchedule", kind: "camera" });
}

async function exported(doc: PlotDocument): Promise<string[][]> {
  const { readXlsxSheet } = await import("../src/document/xlsx.ts");
  return readXlsxSheet(serializeScheduleXlsx(withAutoLocations(doc, autoRoomsFor(doc)), "camera"));
}

function preview(doc: PlotDocument, rows: Awaited<ReturnType<typeof parseScheduleXlsx>>) {
  const rooms = autoRoomsFor(doc);
  const report = applyScheduleExcelOn({ document: doc, kind: "camera", rows, rooms }).report;
  const after = applyAction({ document: doc, action: { type: "applyScheduleExcel", kind: "camera", rows, rooms } });
  return importPreviewOf(doc, after, "camera", rows, report, rooms);
}

describe("the Camera Schedule import review (tester, PR 880)", () => {
  it("lists no change for Plot's own untouched export", async () => {
    const doc = job();
    expect(deviceField(doc.devices[0]!, "location")).toBe("Library 103");
    const rows = await parseScheduleXlsx(serializeScheduleXlsx(withAutoLocations(doc, autoRoomsFor(doc)), "camera"));
    const seen = preview(doc, rows);
    expect(seen.changes).toEqual([]);
    expect(seen.ignored).toBeUndefined();
  });

  it("names a column Plot reads nothing from, and only that one", async () => {
    const doc = job();
    const table = await exported(doc);
    const withForeman = [["North Wing cameras"], [...table[0]!, "Foreman"], ...table.slice(1).map((row) => [...row, "Sam"])];
    const rows = await parseScheduleXlsx(writeXlsxSheet({ sheetName: "Cameras", rows: withForeman }));
    expect(skippedScheduleColumns(doc, "camera", rows)).toEqual(["Foreman"]);
    const seen = preview(doc, rows);
    expect(seen.ignored).toEqual(["Foreman"]);
    expect(renderImportPreviewHtml({ ...seen, changes: [{ tag: "C-1-01", header: "Location", from: "a", to: "b" }] }, "gc.xlsx")).toContain(
      "This schedule has no column named &quot;Foreman&quot;, so Plot skipped it.",
    );
  });

  it("says it the same way as the other tables' imports", () => {
    expect(skippedColumnsLine(["Foreman", "Supplier"])).toBe('This schedule has no columns named "Foreman", "Supplier", so Plot skipped them.');
    expect(tableImportSummary({ changed: [], cells: 0, kept: 0, notImported: [], ignored: ["Foreman"] }, "cable")).toBe(
      'Nothing changed. This schedule has no column named "Foreman", so Plot skipped it.',
    );
    expect(skippedColumnsLine([])).toBe("");
  });
});
