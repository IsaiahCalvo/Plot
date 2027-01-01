import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as sheetjs from "xlsx";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { PATCHING_TITLE, patchingTableOf } from "../src/document/patching.ts";
import { boxesText } from "../src/document/set-schedules/bom.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { serializeAllSchedulesBook } from "../src/document/tables/index.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";

/**
 * Codex hunt r4 (Dec 2):
 * - #665: the Bill of Materials bought boxes by the total feet. Seven 280 ft runs (1,960 ft) ordered 2 boxes, but a box
 *   gives three 280 ft runs and 160 ft left over, and no run is spliced: it takes 3.
 * - #666: a length worked out on a plan marked not to scale ("±150 ft") went into Excel as text, so SUM skipped it.
 * - #667: Export every schedule to one Excel file left out the Patching Schedule.
 * - #668 (Grok r4): the Storage table's figures with a thousands comma or a last 0 ("36,640.51", "3.00") went in as text.
 */

const CAT6 = "Ethernet, Data (CAT 6) 23AWG – 4P";

describe("boxes enough to pull every run in one piece (#665)", () => {
  it("orders 3 boxes for seven 280 ft runs", () => {
    expect(boxesText({ runs: 7, feet: 1960, measured: 7, pieces: Array(7).fill(280) }, CAT6)).toBe("; order 3 boxes of 1000 ft");
  });

  it("still orders by the total when the runs pack tight", () => {
    // 150 ft runs: six to a box with 100 ft over, so 12 runs take 2 boxes, as 1,800 ft does.
    expect(boxesText({ runs: 12, feet: 1800, measured: 12, pieces: Array(12).fill(150) }, CAT6)).toBe("; order 2 boxes of 1000 ft");
    // Long and short runs share boxes: 700 + 300 and 600 + 400 fill two boxes.
    expect(boxesText({ runs: 4, feet: 2000, measured: 4, pieces: [300, 700, 400, 600] }, CAT6)).toBe("; order 2 boxes of 1000 ft");
  });

  it("packs a maker's spool the same way", () => {
    expect(boxesText({ runs: 3, feet: 600, measured: 3, pieces: [200, 200, 200] }, "1/2 in Plenum, 500 ft spool")).toBe("; order 2 spools of 500 ft");
    expect(boxesText({ runs: 2, feet: 600, measured: 2, pieces: [300, 300] }, "1/2 in Plenum, 500 ft spool")).toBe("; order 2 spools of 500 ft");
  });
});

describe("± lengths add up in Excel (#666)", () => {
  it("writes ±150 ft as the number 150 shown with its ±", () => {
    const bytes = writeXlsxSheet({ sheetName: "Cable Schedule", rows: [["Length"], ["20 ft"], ["±10 ft"], ["±150 ft"], ["±12.5 ft"]] });
    const sheet = sheetjs.read(bytes, { type: "array", cellNF: true, cellText: true }).Sheets["Cable Schedule"]!;
    expect(["A2", "A3", "A4", "A5"].map((ref) => sheet[ref]?.t)).toEqual(["n", "n", "n", "n"]);
    expect(["A2", "A3", "A4", "A5"].map((ref) => sheet[ref]?.v)).toEqual([20, 10, 150, 12.5]);
    expect(["A3", "A4", "A5"].map((ref) => sheet[ref]?.w)).toEqual(["±10 ft", "±150 ft", "±12.5 ft"]);
  });
});

describe("figures with a comma or a last 0 add up in Excel (#668)", () => {
  it("writes them as numbers that look as printed, and keeps a leading zero as text", () => {
    const values = ["36,640.51", "1,560.38", "3.00", "972.00", "975.24", "1,560", "12.5"];
    const bytes = writeXlsxSheet({ sheetName: "Storage", rows: [["Storage (GB)"], ...values.map((value) => [value]), ["01"]] });
    const sheet = sheetjs.read(bytes, { type: "array", cellNF: true, cellText: true }).Sheets.Storage!;
    const refs = values.map((_value, i) => `A${i + 2}`);
    expect(refs.map((ref) => sheet[ref]?.t)).toEqual(values.map(() => "n"));
    expect(refs.map((ref) => sheet[ref]?.v)).toEqual([36640.51, 1560.38, 3, 972, 975.24, 1560, 12.5]);
    expect(refs.map((ref) => sheet[ref]?.w)).toEqual(values);
    expect(sheet[`A${values.length + 2}`]?.t).toBe("s");
  });
});

describe("a job's seven 280 ft camera runs on the BOM and in the combined workbook (#665, #667)", { timeout: 300_000 }, () => {
  const JOB = "Boxes";
  let root = "";
  const ok = async (...argv: string[]): Promise<any> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  };
  const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-t665-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", ...[2, 3, 4, 5, 6, 7, 8].flatMap((x) => ["--at", `${x},2`]));
    for (let i = 1; i <= 7; i += 1) await ok("device", "set", JOB, `C-1-0${i}`, "--cableLength", "280 ft");
  }, 300_000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("buys 3 boxes of CAT 6 for the seven runs", () => {
    const row = setScheduleOf(doc() as never, "bom").groups.flatMap((group) => group.rows).find((one) => one.cells[0] === "A1");
    expect(row?.cells.at(-1)).toMatch(/7 runs, 1,960 ft; order 3 boxes of 1000 ft/);
  });

  it("puts the Patching Schedule in the combined workbook with its own export's rows", () => {
    const plot = doc();
    // #816 made both exports use the grid rows (#843): Cable and Typical last, Description left blank where none was typed.
    const rows = patchingTableOf(plot, "grid");
    expect(rows.length).toBeGreaterThan(1);
    expect(rows[0]!.slice(-2)).toEqual(["Cable", "Typical"]);
    const book = sheetjs.read(serializeAllSchedulesBook(plot), { type: "array" });
    expect(book.SheetNames).toContain(PATCHING_TITLE);
    const shown = sheetjs.utils.sheet_to_json<string[]>(book.Sheets[PATCHING_TITLE]!, { header: 1, raw: false, defval: "" });
    expect(shown.map((line) => line.map(String))).toEqual(rows.map((line) => line.map(String)));
  });
});
