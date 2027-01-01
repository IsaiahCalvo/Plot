import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { scheduleTableOf } from "../src/document/schedule.ts";
import { customTablesOf } from "../src/document/tables/custom.ts";
import { serializeAllSchedulesBook } from "../src/document/tables/index.ts";

/** Export Excel (.xlsx) left out the Door Schedule and his own tables, though Schedules lists both with their rows (KAL-1016). */
const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));

async function tabs(document: PlotDocument): Promise<Map<string, string[][]>> {
  const sheetjs = await import("xlsx");
  const book = sheetjs.read(serializeAllSchedulesBook(document), { type: "array" });
  return new Map(book.SheetNames.map((name) => [name, sheetjs.utils.sheet_to_json<string[]>(book.Sheets[name]!, { header: 1, raw: false, defval: "" }).map((row) => row.map(String))]));
}

describe("the combined Excel workbook", () => {
  it("has the Door Schedule, with the rows its own file has", async () => {
    const plot = demo();
    const rows = scheduleTableOf(plot, "door");
    expect(rows.length).toBeGreaterThan(1);
    expect((await tabs(plot)).get("Door Schedule")).toEqual(rows.map((row) => row.map(String)));
  });

  it("has a table he made once it holds a row", async () => {
    const made = applyAction({ document: demo(), action: { type: "addCustomTable", section: "G", title: "Owner Gear" } });
    const { table } = customTablesOf(made)[0]!;
    expect((await tabs(made)).has("Owner Gear")).toBe(false);
    const filled = applyAction({ document: made, action: { type: "editCustomTable", table: table.id, rows: [table.columns.map((_, at) => `cell ${at}`)] } });
    expect((await tabs(filled)).get("Owner Gear")?.at(-1)).toEqual(table.columns.map((_, at) => `cell ${at}`));
  });

  it("has no Door Schedule on a job with no doors", async () => {
    const plot = { ...demo(), devices: [] };
    expect((await tabs(plot)).has("Door Schedule")).toBe(false);
  });
});
