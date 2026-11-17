import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { patchingTableOf, patchingXlsxPathFor } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * Bughunt Nov 17: the job's Excel Plot writes beside the PLT. After Land all filled the switch ports, IT's
 * port changed in that workbook stopped `plot patching apply` with "changed in Plot and in Excel since the
 * last copy", though Plot had not touched it: the base copy was the last export (none), not the workbook
 * Plot wrote. The same went for a Location he corrected.
 */

const JOB = "Excel Base";
const FILE = "Excel Base/Excel Base.plt";
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : reply.error;
}
const doc = (): PlotDocument => readPlot(path.join(root, FILE)).document;
const device = (tag: string) => doc().devices.find((d) => d.name === tag)!;

/** He types into the job's Excel: each row's cells by header. */
function editExcel(edit: (cells: string[], headers: string[]) => string[]): void {
  const table = patchingTableOf(doc()).map((r) => [...r]);
  const headers = table[0]!;
  writeFileSync(patchingXlsxPathFor(path.join(root, FILE)), writeXlsxSheet({ sheetName: "Patching Schedule", rows: [headers, ...table.slice(1).map((cells) => edit(cells, headers))] }));
}
const setCell = (tag: string, name: string, value: string) => (cells: string[], headers: string[]) =>
  cells[0] === tag ? cells.map((c, i) => (headers[i]!.toLowerCase() === name.toLowerCase() ? value : c)) : cells;

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bughunt-nov17-excel-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "108");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--location", "Lobby");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "9,3", "--location", "Hall");
  await ok("closet", "land-all", JOB);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("the job's Excel weighs his edits against what Plot wrote", () => {
  it("takes a port and a room only he changed, with no clash", async () => {
    expect(device("C-1-01").patch.switchPort).toBe("1");
    editExcel((cells, headers) => setCell("C-1-01", "Location", "Lobby East")(setCell("C-1-01", "Switch port", "7")(cells, headers), headers));
    const result = await ok("patching", "apply", JOB);
    expect(result.message).toBe("Imported from Excel. Updated 1 Block.");
    expect(device("C-1-01").patch.switchPort).toBe("7");
    expect(device("C-1-01").fields?.location).toBe("Lobby East");
  });

  it("still stops on a cell changed in Plot and in Excel", async () => {
    editExcel(setCell("C-1-02", "Switch port", "9"));
    await ok("device", "set", JOB, "C-1-02", "--switchPort", "5");
    const error = await fails("patching", "apply", JOB);
    expect(error).toContain("- C-1-02 Switch port: Plot 5, Excel 9");
    expect(device("C-1-02").patch.switchPort).toBe("5");
  });
});
