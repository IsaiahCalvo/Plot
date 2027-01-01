import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";

/**
 * Campus bughunt, Nov 17: tags restart in each Building, so a campus has a C-1-01 in North Hall and in the Gym.
 * The Camera Schedule's Excel writes a Building column and the Door Schedule's a Page column, yet importing either
 * skipped every tag two Buildings share ("Plot can't tell which one the row means"), so a Location typed in Excel
 * for the Gym's cameras never came in. The row's Building, else its Page, now names the Device.
 */

const cli = useJob(async (job) => {
  await job.ok("sheet", "add", JOB, "--section", "B", "--name", "Gym", "--floor", "1");
  await job.ok("sheet", "building", JOB, "B01", "--building", "North Hall");
  await job.ok("sheet", "building", JOB, "B02", "--building", "North Hall");
  await job.ok("sheet", "building", JOB, "B03", "--building", "Gym");
  await job.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,4", "--location", "Lobby");
  await job.ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "4,4", "--location", "Gym Lobby");
  await job.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,9", "--door", "100", "--location", "Office");
  await job.ok("device", "add", JOB, "--block", "CR", "--sheet", "B03", "--at", "5,9", "--door", "G1", "--location", "Gym Entry");
});

/** Export a schedule, set one row's Location (picked by the column and value given), and write it back. */
const editedExport = async (schedule: string, where: string, value: string, location: string): Promise<string> => {
  const file = path.join(cli.root(), `${schedule}.xlsx`);
  await cli.ok("schedule", "export", JOB, schedule, "--out", file);
  const rows = (await readXlsxSheet(readFileSync(file))).map((row) => [...row]);
  const at = rows[0]!.indexOf(where);
  const loc = rows[0]!.indexOf("Location");
  rows.find((cells, index) => index > 0 && String(cells[at]) === value)![loc] = location;
  writeFileSync(file, writeXlsxSheet({ sheetName: schedule, rows }));
  return file;
};

const locations = async (tag: string): Promise<Record<string, string>> =>
  Object.fromEntries((await cli.ok("device", "list", JOB)).filter((d: any) => d.device === tag).map((d: any) => [d.sheet, d.fields.location]));

describe("Excel on a campus", () => {
  it("brings a camera row in by its Building", async () => {
    const file = await editedExport("camera-grid", "Location", "Gym Lobby", "Gym Lobby East");
    const reply = await cli.ok("schedule", "import", JOB, "camera-grid", "--file", file);
    expect(reply.updated).toEqual(["C-1-01"]);
    expect(await locations("C-1-01")).toEqual({ B01: "Lobby", B03: "Gym Lobby East" });
  });

  it("brings a door row in by its Page, and keeps a later Plot edit over a stale cell", async () => {
    const file = await editedExport("door", "Location", "Gym Entry", "Gym Main Entry");
    await cli.ok("device", "set", JOB, "North Hall/CR-1-01", "--location", "Front Office");
    const reply = await cli.ok("schedule", "import", JOB, "door", "--file", file);
    expect(reply.updated).toEqual(["CR-1-01"]);
    expect(await locations("CR-1-01")).toEqual({ B01: "Front Office", B03: "Gym Main Entry" });
  });
});
