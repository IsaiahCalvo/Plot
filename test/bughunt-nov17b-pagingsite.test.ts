import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Campus bughunt, Nov 17: North Hall's first floor plan has its own site and address (`sheet own-site`); its second
 * floor plan, same building, does not. The amplifier on the first floor lists Zones 1 and 2, but the second floor's
 * Zone 2 speakers read as another site's zone: the Cable Schedule left their To cell blank and Issue said "Feed
 * Zone 2 from an amplifier". A plan of a building whose other plan has its own site is at that site.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("sheet", "add", JOB, "--section", "B", "--name", "Gym", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", "North Hall");
  await cli.ok("sheet", "building", JOB, "B02", "--building", "North Hall");
  await cli.ok("sheet", "building", JOB, "B03", "--building", "Gym");
  await cli.ok("sheet", "own-site", JOB, "B01");
  await cli.ok("sheet", "own-site", JOB, "B03");
  await cli.ok("sheet", "title", JOB, "B03", "--field", "address", "--value", "2 Gym Road");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "4,14");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "5,14", "--zone", "1,2");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,6", "--zone", "1");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B02", "--at", "6,6", "--at", "10,6", "--zone", "2");
});

describe("paging zones across a building's floors", () => {
  it("feed the second floor's zone from the first floor's amplifier", async () => {
    const issue = await ok("job", "issue", JOB);
    expect(issue.warnings.join("\n")).not.toMatch(/Feed Zone 2/);
    const table = await ok("schedule", "show", JOB, "cable");
    const rows = table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
    expect(rows.find((cells: any) => cells.From === "SPK-2-01").To).toBe("AMP-1-01, Ch 2");
  });

  it("keeps another site's zone 2 apart", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B03", "--at", "6,6", "--zone", "2");
    const issue = await ok("job", "issue", JOB);
    expect(issue.warnings.join("\n")).toMatch(/Feed Zone 2 from an amplifier/);
  });
});
