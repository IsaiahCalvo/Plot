import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-612 fixes 53 (blind test set 1, Bellmawr round 7): the owner's copper backbone warning from fixes 47.
 * - Where two buildings each have an IDF 2, the warning names the building and its command finds the closet.
 * - Each run warns once.
 * - Not on the owner's backbone measured on a plan marked not to scale: EDC's Bellmawr design (four NTS plans) draws
 *   no backbone and names no cable for the owner's links, so the feet and the copper are Plot's guesses.
 */

const JOB = "Campus";
let root = "";
const run = (...argv: string[]) => runCommand(root, argv);
const plot = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
const backboneWarnings = async (): Promise<string[]> =>
  (((await plot("job", "issue", JOB)).warnings ?? []) as string[]).filter((line) => /backbone from .* copper/.test(line));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f53-"));
  mkdirSync(path.join(root, JOB));
  await plot("job", "new", JOB, "--name", "Two Schools", "--systems", "Video Surveillance");
  await plot("sheet", "add", JOB, "--section", "B", "--name", "South School", "--floor", "1");
  // Two schools, each its own site with its own MDF, as Bellmawr's three.
  await plot("riser", "sites", JOB, "separate");
  for (const [sheet, school] of [["B01", "North School"], ["B02", "South School"]] as const) {
    await plot("sheet", "scale", JOB, sheet, "--scale", "1\" = 100'-0\"");
    await plot("sheet", "building", JOB, sheet, "--building", school);
    for (const name of ["MDF", "IDF 1", "IDF 2"]) await plot("closet", "add", JOB, "--floor", "1", "--building", school, "--name", name);
    await plot("closet", "spot", JOB, `MDF, ${school}`, "--sheet", sheet, "--at", "2,2");
    await plot("closet", "spot", JOB, `IDF 1, ${school}`, "--sheet", sheet, "--at", "3,2");
    // About 460 ft from the MDF: past a copper run.
    await plot("closet", "spot", JOB, `IDF 2, ${school}`, "--sheet", sheet, "--at", "12,2");
    for (const idf of ["IDF 1", "IDF 2"]) await plot("riser", "backbone", "edit", JOB, "--from", `${idf}, ${school}`, "--existing", "on");
  }
}, 120_000);

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("the owner's copper backbone past a copper run", () => {
  it("names each school's closets, once a run, with a command that works", async () => {
    const warned = await backboneWarnings();
    expect(warned).toHaveLength(2);
    expect(warned[0]).toMatch(/^The owner's backbone from IDF 2, North School to MDF, North School is A1, copper, and about \d+ ft/);
    expect(warned[1]).toMatch(/^The owner's backbone from IDF 2, South School to MDF, South School is A1, copper/);
    const command = warned[1]!.match(/plot (riser backbone edit) <job> --from "([^"]+)" --to "([^"]+)" --cables (\S+?)\.$/);
    expect(command).not.toBeNull();
    const reply = await run("riser", "backbone", "edit", JOB, "--from", command![2]!, "--to", command![3]!, "--cables", command![4]!, "--dry-run");
    expect(reply.ok).toBe(true);
  }, 120_000);

  it("says nothing of the owner's backbone on a plan marked not to scale", async () => {
    await plot("sheet", "scale", JOB, "B02", "--nts");
    const warned = await backboneWarnings();
    expect(warned).toHaveLength(1);
    expect(warned[0]).toContain("North School");
    await plot("sheet", "scale", JOB, "B02", "--nts", "off");
  }, 120_000);

  it("still warns of a new copper backbone on a plan marked not to scale", async () => {
    await plot("sheet", "scale", JOB, "B02", "--nts");
    await plot("riser", "backbone", "edit", JOB, "--from", "IDF 2, South School", "--existing", "off");
    const warned = await backboneWarnings();
    expect(warned.some((line) => line.startsWith("The backbone from IDF 2, South School to MDF, South School is A1"))).toBe(true);
  }, 120_000);
});
