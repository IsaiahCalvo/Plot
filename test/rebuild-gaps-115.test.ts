import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** South River HS (hub job 115): wireless lock hubs chained on one RS-485 bus. */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "2", "--name", "IDF 2", "--room", "210");
  await cli.ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--typical", "M4");
});

const cableRows = async (): Promise<Record<string, string>[]> => {
  const cable = await ok("schedule", "show", JOB, "cable");
  return cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
};

describe("a chained gateway runs from the one before it (gap 1)", () => {
  it("measures hub to hub, not each hub home to the closet", async () => {
    await ok("sheet", "scale", JOB, "B02", "--scale", `1" = 20'-0"`);
    await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B02", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "20,5", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "6,8");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B02", "--at", "5,8");
    const rows = (await cableRows()).filter((cells) => /^GW-/.test(cells.From ?? ""));
    expect(rows).toHaveLength(2);
    const [first, second] = rows as [Record<string, string>, Record<string, string>];
    expect(first["Termination Location"]).toMatch(/IDF 2/);
    expect(second["Termination Location"]).toBe(first.From);
    expect(second.To).toBe(first.From);
    expect(second.Pathway).toContain(`chained from ${first.From}`);
    expect(parseInt(second.Length!, 10)).toBeLessThan(parseInt(first.Length!, 10));
  });
});
