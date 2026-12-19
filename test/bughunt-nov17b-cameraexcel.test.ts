import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";
import { readFileSync, writeFileSync } from "node:fs";

/**
 * Campus bughunt, Nov 17: the Camera Schedule's Excel fills a blank Surface, Ceiling type and Wall type with the
 * words N01 reads off the mount ("Ceiling", "Acoustical", "N/A"). Importing that file back untouched said "Updated
 * 3 Blocks" and typed those words into every camera, so they stuck when a camera's Typical changed later. Those
 * words coming back are no edit now; a cell he really changes still comes in.
 */

const cli = useJob(async (job) => {
  await job.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,4", "--at", "8,4");
  await job.ok("device", "add", JOB, "--block", "Verkada CD53", "--sheet", "B01", "--at", "12,4");
});

const exportFile = async (): Promise<string> => {
  const file = path.join(cli.root(), "cameras.xlsx");
  await cli.ok("schedule", "export", JOB, "camera-grid", "--out", file);
  return file;
};

const fieldsOf = async (tag: string) => (await cli.ok("device", "list", JOB)).find((d: any) => d.device === tag).fields;

describe("a Camera Schedule round trip", () => {
  it("changes nothing when the file comes back untouched", async () => {
    const file = await exportFile();
    const reply = await cli.ok("schedule", "import", JOB, "camera-grid", "--file", file);
    expect(reply.updated).toEqual([]);
    expect(await fieldsOf("C-1-03")).not.toHaveProperty("surface");
    expect(await fieldsOf("C-1-03")).not.toHaveProperty("ceilingType");
  });

  it("still takes a Surface he changed", async () => {
    const file = await exportFile();
    const rows = (await readXlsxSheet(readFileSync(file))).map((row) => [...row]);
    const surface = rows[0]!.indexOf("Surface");
    const tag = rows[0]!.indexOf("Block Name");
    const row = rows.find((cells) => cells[tag] === "C-1-02")!;
    row[surface] = "Wall";
    writeFileSync(file, writeXlsxSheet({ sheetName: "Camera Schedule", rows }));
    const reply = await cli.ok("schedule", "import", JOB, "camera-grid", "--file", file);
    expect(reply.updated).toEqual(["C-1-02"]);
    expect((await fieldsOf("C-1-02")).surface).toBe("Wall");
  });
});
