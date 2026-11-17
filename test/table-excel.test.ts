import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { createHistory } from "../src/document/history.ts";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { serializeModelTableXlsx, tableData } from "../src/document/tables/index.ts";
import { readXlsxSheet } from "../src/document/xlsx.ts";
import { pastedWords } from "../src/sheet/schedule-grid-commit.ts";
import { gridViewOf, planGridPaste } from "../src/sheet/schedule-grid-map.ts";
import { importTableRows } from "../src/sheet/table-import.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Slice 6 (BUILD-PLAN.md): the Excel round trip and the command line on every
 * table. A Cable Schedule exported, edited in Excel and imported changes those
 * runs in one undo step; a cell changed on both sides stops; --keep settles it.
 */

const { ok, fails, revision, root } = useJob(async (cli) => {
  await cli.ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "N1", "--location", "Lobby");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "9,5", "--typical", "N1", "--location", "Gym");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "5,5", "--typical", "N1", "--location", "Library");
});

/** Read a workbook's first tab as text rows, change it, and write it back, as Excel would. */
function editBook(file: string, edit: (rows: string[][]) => void): void {
  const book = XLSX.read(readFileSync(file));
  const sheet = book.Sheets[book.SheetNames[0]!]!;
  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: "", raw: false });
  edit(rows);
  book.Sheets[book.SheetNames[0]!] = XLSX.utils.aoa_to_sheet(rows);
  writeFileSync(file, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
}

/** Set a cell by row key (first column match) and column header. */
function setCell(rows: string[][], key: string, header: string, value: string): void {
  const head = rows.findIndex((row) => row.includes(header));
  const col = rows[head]!.indexOf(header);
  const keyCol = 0;
  const row = rows.find((item, at) => at > head && item[keyCol] === key);
  if (!row) throw new Error(`No row ${key}`);
  row[col] = value;
}

async function cableRows(): Promise<Record<string, string>[]> {
  const cable = await ok("schedule", "show", JOB, "cable");
  return cable.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
}

describe("plot schedule list", () => {
  it("lists all 20 tables, the Wi-Fi, Enclosure, Board and Termination schedules and Cable Types too", async () => {
    const list = await ok("schedule", "list", JOB);
    expect(list.map((s: any) => s.schedule)).toEqual(["camera-grid", "door", "patching", "access", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "storage", "demo", "wifi", "enclosure", "board", "termination", "cableTypes"]);
    expect(list.find((s: any) => s.schedule === "cable")).toMatchObject({ key: "Cable Tag", white: ["Cable Tag", "Location", "Length"], import: true });
    expect(list.find((s: any) => s.schedule === "board")).toMatchObject({ title: "Board and Power Supply Schedule", import: false, white: [] });
  });
});

describe("a Cable Schedule through Excel and back", () => {
  it("imports two Locations as one undo step, and undo takes both back", async () => {
    const file = path.join(root(), "cable.xlsx");
    const exported = await ok("schedule", "export", JOB, "cable", "--out", file);
    expect(exported.rows).toBe(3);
    const before = await cableRows();
    const tagOf = (from: string) => before.find((row) => row.From === from)!["Cable Tag"]!;
    editBook(file, (rows) => {
      setCell(rows, tagOf("C-1-01"), "Location", "Corridor 104");
      setCell(rows, tagOf("C-2-01"), "Location", "Room 210");
    });
    const step = await ok("schedule", "import", JOB, "cable", "--file", file);
    expect(step.label).toBe("Import 2 cells into Cable Schedule");
    expect(step.message).toBe("Imported from Excel. Changed 2 cells on 2 cables.");
    expect((await cableRows()).map((row) => row.Location)).toEqual(["Corridor 104", "Gym", "Room 210"]);
    await ok("undo", JOB);
    expect((await cableRows()).map((row) => row.Location)).toEqual(["Lobby", "Gym", "Library"]);
  });

  it("stops on a cell changed in Plot and in Excel, writes nothing, and --keep excel settles it", async () => {
    const file = path.join(root(), "cable.xlsx");
    await ok("schedule", "export", JOB, "cable", "--out", file);
    const tag = (await cableRows()).find((row) => row.From === "C-1-01")!["Cable Tag"]!;
    await ok("schedule", "set", JOB, "cable", "--row", tag, "--col", "Location", "--value", "Main Office");
    editBook(file, (rows) => {
      setCell(rows, tag, "Location", "Corridor 104");
      setCell(rows, (rows.find((row) => row.includes("C-1-02")) ?? [])[0]!, "Location", "Gym East");
    });
    const before = revision();
    const stop = await fails("schedule", "import", JOB, "cable", "--file", file);
    expect(stop.error).toContain("Plot and Excel disagree on 1 cell.");
    expect(stop.error).toContain(`- ${tag} Location: Plot Main Office, Excel Corridor 104`);
    expect(revision()).toBe(before);
    const mine = await ok("schedule", "import", JOB, "cable", "--file", file, "--keep", "mine", "--dry-run");
    expect(mine.cells).toBe(1);
    const step = await ok("schedule", "import", JOB, "cable", "--file", file, "--keep", "excel");
    expect(step.cells).toBe(2);
    expect((await cableRows()).map((row) => row.Location)).toEqual(["Corridor 104", "Gym East", "Library"]);
  });

  it("leaves Plot's own cells as they are and counts them, and lists rows it can't match", async () => {
    const file = path.join(root(), "cable.xlsx");
    await ok("schedule", "export", JOB, "cable", "--out", file);
    const tag = (await cableRows()).find((row) => row.From === "C-1-01")!["Cable Tag"]!;
    editBook(file, (rows) => {
      setCell(rows, tag, "Cable Type", "Something else");
      rows.push(["X-9-99", "", "", "", "Nowhere"]);
    });
    const step = await ok("schedule", "import", JOB, "cable", "--file", file);
    expect(step.message).toBe("Imported from Excel. Nothing changed. 1 cell was Plot's own value and stayed. Plot could not match 1 row: X-9-99.");
    expect(step.notImported).toEqual([{ tag: "X-9-99", why: "No row in Plot has this Cable Tag. Add it on the plan." }]);
  });

  it("refuses a gray cell with why, and types a white one as the grid does", async () => {
    const tag = (await cableRows()).find((row) => row.From === "C-2-01")!["Cable Tag"]!;
    expect((await fails("schedule", "set", JOB, "cable", "--row", tag, "--col", "Cable Type", "--value", "Cat 6")).error).toBe("Cable Type is Plot's own value, so you can't type in it. Plot reads this from the Cable Type or the Block's Typical.");
    const step = await ok("schedule", "set", JOB, "cable", "--row", tag, "--col", "location", "--value", "Room 210");
    expect(step.label).toContain("C-2-01");
    expect((await cableRows())[2]!.Location).toBe("Room 210");
    await ok("schedule", "set", JOB, "cable", "--row", tag, "--col", "Location", "--reset");
    expect((await cableRows())[2]!.Location).toBe("");
  });
});

describe("the desk's Import and paste on a table read off the model", () => {
  const job = () => readPlot(path.join(root(), FILE)).document;
  const locations = (document: PlotDocument) => tableData(document, "cable").rows.map((row) => row.cells[4]);

  it("applies the cells as one undo step, and a clash comes back for the dialog with nothing applied", async () => {
    const history = createHistory();
    const start = applyAction({ document: job(), action: { type: "exportSchedule", kind: "cable" } });
    history.reset(start);
    const rows = await readXlsxSheet(serializeModelTableXlsx(start, "cable"));
    const tags = tableData(start, "cable").rows.map((row) => row.cells[0]!);
    setCell(rows, tags[0]!, "Location", "Corridor 104");
    setCell(rows, tags[2]!, "Location", "Room 210");
    const done = importTableRows({ document: start, id: "cable", rows, history });
    if (done.kind !== "done") throw new Error("expected the import to apply");
    expect(done.message).toBe("Imported from Excel. Changed 2 cells on 2 cables.");
    expect(locations(done.document)).toEqual(["Corridor 104", "Gym", "Room 210"]);
    expect(history.undoLabel()).toBe("Import 2 cells into Cable Schedule");
    expect(locations(history.undo()!.document)).toEqual(["Lobby", "Gym", "Library"]);
    // Plot changed one of those cells since the export: Excel and Plot disagree.
    const mine = applyAction({ document: start, action: { type: "editScheduleField", deviceId: tableData(start, "cable").rows[0]!.refs[0]!, field: "location", value: "Main Office" } });
    const clash = importTableRows({ document: mine, id: "cable", rows, history: createHistory() });
    expect(clash).toEqual({ kind: "clash", clashes: [{ tag: tags[0], field: "Location", mine: "Main Office", excel: "Corridor 104" }], others: 1 });
    const kept = importTableRows({ document: mine, id: "cable", rows, history: createHistory(), resolutions: [{ tag: tags[0]!, field: "Location", choice: "take-excel" }] });
    expect(kept.kind === "done" && locations(kept.document)).toEqual(["Corridor 104", "Gym", "Room 210"]);
  });

  it("counts pasted cells that fall on Plot's own values, and takes a block with the key header by key", () => {
    const document = job();
    const view = gridViewOf(document, "cable");
    const location = view.columns.findIndex((column) => column.title === "Location");
    // Termination Location (gray) sits right of Location: one cell takes the paste, one stays.
    const plan = planGridPaste({ view, text: "Corridor 104\tMDF", anchor: { row: 1, col: location } });
    expect(plan.edits.length).toBe(1);
    expect(plan.kept).toBe(1);
    expect(pastedWords(plan)).toBe("Pasted 1 cell. 1 was Plot's own value and stayed.");
    expect(pastedWords({ ...plan, edits: [] })).toBe("Nothing pasted. 1 cell was Plot's own value and stayed.");
    const keyed = planGridPaste({ view, text: "Cable Tag\tLocation\nX\tY", anchor: { row: 0, col: 0 } });
    expect(keyed.tableRows).toEqual([["Cable Tag", "Location"], ["X", "Y"]]);
  });
});

describe("the Device tables and the rest through the command line", () => {
  it("imports the Camera grid from a CSV by Tag, and stops on a clash the same way", async () => {
    const csv = path.join(root(), "cams.csv");
    writeFileSync(csv, "Tag,Location\nC-1-01,Front Door\n");
    await ok("schedule", "export", JOB, "camera-grid", "--out", path.join(root(), "first.xlsx"));
    const step = await ok("schedule", "import", JOB, "camera-grid", "--file", csv);
    expect(step.updated).toEqual(["C-1-01"]);
    expect((await ok("schedule", "show", JOB, "camera-grid")).rows[0]).toMatchObject({ Tag: "C-1-01", Location: "Front Door" });
    const file = path.join(root(), "cams.xlsx");
    await ok("schedule", "export", JOB, "camera-grid", "--out", file);
    await ok("schedule", "set", JOB, "camera-grid", "--row", "C-1-01", "--col", "Location", "--value", "Back Door");
    editBook(file, (rows) => setCell(rows, "C-1-01", "Location", "Side Door"));
    expect((await fails("schedule", "import", JOB, "camera-grid", "--file", file)).error).toContain("Plot and Excel disagree on 1 cell.");
    await ok("schedule", "import", JOB, "camera-grid", "--file", file, "--keep", "excel");
    expect((await ok("schedule", "show", JOB, "camera-grid")).rows[0].Location).toBe("Side Door");
  });

  it("exports the Enclosure and Board schedules, and says they take no import", async () => {
    const file = path.join(root(), "board.xlsx");
    expect((await ok("schedule", "export", JOB, "board", "--out", file)).file).toBe(file);
    expect((await fails("schedule", "import", JOB, "board", "--file", file)).error).toContain("nothing to import");
    expect((await fails("schedule", "sheets", JOB, "enclosure")).error).toContain("G01");
  });
});
