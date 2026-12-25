import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { withPlanRoomsCli } from "../src/agent/plan-rooms-cli.ts";
import { deviceField } from "../src/document/device.ts";
import { parsePatchingXlsx, patchingLinesOf, patchingXlsxPathFor } from "../src/document/patching.ts";
import { patchingPrintCell } from "../src/document/patching-print.ts";
import { patchingExcelHoldsEdits, readPlot } from "../src/document/plot-store.ts";

/**
 * Hand-off walk, Nov 10: the Excel beside the job had blank Description and Location cells where the
 * printed Patching Schedule showed the Block name and the room read off the PDF plan's words.
 */

const cli = useJob(async (cli) => {
  await cli.ok("sheet", "plan", JOB, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--fit");
  for (let x = 4; x <= 24; x += 4) for (let y = 4; y <= 16; y += 4) await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${x},${y}`);
});

const excel = async () => parsePatchingXlsx(readFileSync(patchingXlsxPathFor(path.join(cli.root(), FILE))));

/** Each tag's printed Description and Location, as the issued Patching Schedule shows them. */
async function printed(): Promise<Map<string, { description: string; location: string }>> {
  const document = await withPlanRoomsCli(readPlot(path.join(cli.root(), FILE)).document);
  const rows = patchingLinesOf(document).flatMap((line) => (line.kind === "row" ? [line.row] : []));
  return new Map(rows.map((row) => [row.tag, { description: patchingPrintCell(row, "description"), location: row.room }]));
}

describe("the job's Excel shows what the Patching Schedule prints", { timeout: 120_000 }, () => {
  it("writes the Block name for a blank Description and the plan's room for a blank Location", async () => {
    const rows = await excel();
    const paper = await printed();
    expect(rows.length).toBe(paper.size);
    expect([...paper.values()].some((cell) => cell.location !== "")).toBe(true);
    for (const row of rows) {
      expect(row.description, row.tag).toBe(paper.get(row.tag)!.description);
      expect(row.description, row.tag).not.toBe("");
      expect(row.location ?? "", row.tag).toBe(paper.get(row.tag)!.location);
    }
  });

  it("follows a Device moved to another room, and a typed Location", async () => {
    const paper = await printed();
    const rooms = [...paper].filter(([, cell]) => cell.location);
    const [tag, from] = rooms[0]!;
    const [other, to] = rooms.find(([, cell]) => cell.location !== from.location)!;
    const document = readPlot(path.join(cli.root(), FILE)).document;
    const target = document.devices.find((device) => device.name === other)!;
    if (target.placement.kind !== "placed") throw new Error("placed");
    await cli.ok("device", "set", JOB, tag, "--at", `${target.placement.xIn + 0.2},${target.placement.yIn + 0.2}`);
    expect((await excel()).find((row) => row.tag === tag)!.location).toBe((await printed()).get(tag)!.location);
    expect((await printed()).get(tag)!.location).toBe(to.location);
    await cli.ok("device", "set", JOB, other, "--location", "Typed Room");
    expect((await excel()).find((row) => row.tag === other)!.location).toBe("Typed Room");
  });

  it("applying the Excel untouched changes nothing: the room and the Block name are not typed words", async () => {
    const file = path.join(cli.root(), FILE);
    expect(patchingExcelHoldsEdits(file, readPlot(file).document)).toBe(false);
    const reply = await cli.ok("patching", "apply", JOB);
    expect(reply.message).toBe("Imported from Excel. Nothing changed.");
    expect(reply.updated).toEqual([]);
    const document = readPlot(file).document;
    expect(document.devices.filter((device) => device.description !== "")).toEqual([]);
    expect(document.devices.filter((device) => deviceField(device, "location") !== "")).toEqual([]);
  });

  it("schedule export writes the same rooms", async () => {
    const out = path.join(cli.root(), "out.xlsx");
    await cli.ok("schedule", "export", JOB, "patching", "--out", out);
    const rows = await parsePatchingXlsx(readFileSync(out));
    const paper = await printed();
    for (const row of rows) expect(row.location ?? "", row.tag).toBe(paper.get(row.tag)!.location);
    expect(rows.some((row) => row.location)).toBe(true);
  });
});
