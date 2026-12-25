import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Campus bughunt, Nov 17: the fiber from the Gym's IDF to the main building's MDF crosses between buildings that no
 * plan shows together. The Cable Schedule printed its Length blank and the BOM bought "2 runs" of fiber with no
 * feet, and Issue said nothing. Issue now names each backbone with no length and how to type one.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("sheet", "add", JOB, "--section", "B", "--name", "Gym", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", "Main");
  await cli.ok("sheet", "building", JOB, "B02", "--building", "Main");
  await cli.ok("sheet", "building", JOB, "B03", "--building", "Gym");
  await cli.ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 20'-0\"");
  await cli.ok("sheet", "scale", JOB, "B03", "--scale", "1\" = 20'-0\"");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "Main");
  await cli.ok("closet", "add", JOB, "--floor", "2", "--building", "Main");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "Gym");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "3,3");
  await cli.ok("closet", "spot", JOB, "IDF 1, Gym", "--sheet", "B03", "--at", "3,3");
});

const backboneWarnings = async (): Promise<string[]> => (await ok("job", "issue", JOB)).warnings.filter((line: string) => /backbone/i.test(line));

describe("a backbone between buildings with no length", () => {
  it("is named at Issue with the command that types its length", async () => {
    const lines = await backboneWarnings();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("The backbone from IDF 1, Gym to MDF has no length");
    expect(lines[0]).toContain('plot riser backbone edit <job> --from "IDF 1, Gym" --to "MDF" --length');
  });

  it("goes once he types the length, which the Cable Schedule then prints", async () => {
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1, Gym", "--to", "MDF", "--length", "420");
    expect(await backboneWarnings()).toEqual([]);
    const table = await ok("schedule", "show", JOB, "cable");
    const fiber = table.groups.flatMap((group: any) => group.rows).find((row: any) => row.cells.Cable === "N1");
    expect(fiber.cells.Length).toBe("420 ft");
  });

  it("asks nothing of the owner's existing fiber", async () => {
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1, Gym", "--to", "MDF", "--existing", "on");
    expect(await backboneWarnings()).toEqual([]);
  });
});
