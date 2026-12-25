import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Campus bughunt, Nov 17: Device tags restart in each Building (C-1-01 in North Hall and in the Gym), but the cable
 * tag numbers were made unique across the whole job, so the Gym's C-1-01 ran cable C-01-09, its C-1-02 C-01-11,
 * and every Building after the first printed cable tags that matched none of its Devices. And each building's
 * ACP-1-01 network cable read as a clash: "Three cables share tag ACP-1-01". Cable tags now repeat across
 * Buildings, as Device tags do.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("sheet", "add", JOB, "--section", "B", "--name", "Gym", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", "North Hall");
  await cli.ok("sheet", "building", JOB, "B02", "--building", "North Hall");
  await cli.ok("sheet", "building", JOB, "B03", "--building", "Gym");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "North Hall");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "Gym");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,4", "--at", "8,4");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "4,4", "--at", "8,4", "--at", "12,4");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,10");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B03", "--at", "3,10");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,9", "--door", "100");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B03", "--at", "5,9", "--door", "G1");
});

const cableRows = async (): Promise<string[]> => {
  const table = await ok("schedule", "show", JOB, "cable");
  return table.groups.flatMap((group: any) => group.rows.map((row: any) => `${row.cells.Building} ${row.cells.From} ${row.cells["Cable Tag"]}`));
};

describe("cable tags on a campus", () => {
  it("restart in each Building with the Device tags", async () => {
    const rows = await cableRows();
    expect(rows).toContain("North Hall C-1-01 C-01-01");
    expect(rows).toContain("Gym C-1-01 C-01-01");
    expect(rows).toContain("Gym C-1-02 C-01-02");
    expect(rows).toContain("Gym C-1-03 C-01-03");
    expect(rows).toContain("Gym CR-1-01 CR-D-01-01");
    expect(rows).toContain("North Hall CR-1-01 CR-D-01-01");
  });

  it("does not call one tag in two Buildings a clash", async () => {
    const issue = await ok("job", "issue", JOB);
    expect(issue.warnings.join("\n")).not.toMatch(/cables share tag/);
  });

  it("still moves a clash inside one Building", async () => {
    await ok("device", "set", JOB, "Gym/C-1-03", "--tag", "C-1-02X");
    await ok("device", "set", JOB, "Gym/C-1-02X", "--tag", "C-1-2");
    const rows = await cableRows();
    expect(rows.filter((row) => row.startsWith("Gym") && row.endsWith(" C-01-02"))).toHaveLength(1);
  });
});
