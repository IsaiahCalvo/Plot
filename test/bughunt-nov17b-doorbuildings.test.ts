import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Campus bughunt, Nov 17: tags restart in each Building, so North Hall and the Gym each have a CR-1-01 and a
 * C-1-01. Two reads still took a tag as one Device for the job:
 * - the Access Control Point Schedule looked a door's reader up by tag alone, so North Hall's door 100A took the
 *   Gym's CR-1-01 as a second member;
 * - every schedule's sync line read "Out of step in 17 places. First: Two Blocks are named C-1-01."
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("sheet", "add", JOB, "--section", "B", "--name", "Gym", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", "North Hall");
  await cli.ok("sheet", "building", JOB, "B02", "--building", "North Hall");
  await cli.ok("sheet", "building", JOB, "B03", "--building", "Gym");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "North Hall");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "Gym");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,10");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B03", "--at", "3,10");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,9", "--door", "100A");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B03", "--at", "5,9", "--door", "G1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,4");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "8,4");
});

describe("one tag in two Buildings", () => {
  it("keeps each door's members in its own Building", async () => {
    const table = await ok("schedule", "show", JOB, "access");
    const rows = table.groups.flatMap((group: any) => group.rows);
    const door = (name: string) => rows.find((row: any) => row.cells["Point Name"] === name);
    expect(door("100A").devices).toEqual(["CR-1-01"]);
    expect(door("G1").devices).toEqual(["CR-1-01"]);
  });

  it("is no sync problem on any schedule", async () => {
    const lines = (await ok("schedule", "list", JOB)).map((table: any) => table.sync).filter(Boolean);
    expect(lines.filter((line: string) => /are named/.test(line))).toEqual([]);
  });
});
