import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { useJob } from "./agent-cli-kit.ts";

/**
 * KAL-612 fixes 177, item 1 (blind test set 11, job 02, bug B5). The engineers' floor plan pages 3 and 4 each draw one
 * Grafton Street building's basement and floors side by side. A floor area could only be pinned to another Sheet, so
 * `sheet area set B03 --area 2 --pin ... --ref B03 --to ...` was refused and every run from those areas was typed by
 * hand. A floor area now pins to the plan beside it on its own page, and the run rides the riser from its own floor.
 */

const JOB = "Two Floors";

const { ok, fails } = useJob(async (cli) => {
  const plans = mkdtempSync(path.join(tmpdir(), "plot-one-page-"));
  execFileSync(process.execPath, ["scripts/bughunt-22-plans.mjs", plans]);
  await cli.ok("job", "new", JOB, "--name", "One Page School");
  await cli.ok("sheet", "add", JOB, "--section", "B", "--floor", "1");
  await cli.ok("sheet", "add", JOB, "--section", "B", "--floor", "2");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  // B01 is one page: the first floor plan on the right, the basement plan in a box on the left.
  await cli.ok("sheet", "plan", JOB, "B01", "--file", path.join(plans, "level-1.pdf"), "--printed", "1/16\" = 1'-0\"");
  await cli.ok("sheet", "plan", JOB, "B02", "--file", path.join(plans, "level-2.pdf"), "--printed", "1/16\" = 1'-0\"");
  await cli.ok("sheet", "area", "add", JOB, "B01", "--rect", "3,3,6,6", "--floor", "P1", "--name", "Basement Plan");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17,7");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--typical", "A1", "--at", "5,5");
});

type Cells = Record<string, string>;
const row = async (tag: string): Promise<Cells> => {
  const shown = (await ok("schedule", "show", JOB, "cable")) as { groups: { rows: { cells: Cells }[] }[] };
  return shown.groups.flatMap((group) => group.rows.map((one) => one.cells)).find((one) => (one.Device ?? one.From) === tag)!;
};
const feet = (cell: Cells | undefined): number => Number((cell?.Length ?? "").replace(/ ft$/, ""));

describe("item 177.1: a floor area pinned to the plan beside it on its own page", { timeout: 300_000 }, () => {
  it("measures the basement run across the first floor plan and up the riser", async () => {
    await ok("sheet", "area", "set", JOB, "B01", "--area", "1", "--pin", "5,5", "--ref", "B01", "--to", "15,7");
    const listed = (await ok("sheet", "area", "list", JOB, "--sheet", "B01")) as { areas: { pin?: unknown }[] }[];
    expect(listed[0]!.areas[0]).toMatchObject({ pin: { at: [5, 5], ref: "B01", to: [15, 7] } });
    const cell = await row("CR-P1-01");
    expect(cell.Pathway).toBe("Estimate: no route drawn, across B01, up 1 floor");
    // 2 in across the shrunk 1/16" plan (about 58 ft, as fixes 165 measures it), a floor of riser, then slack.
    expect(feet(cell)).toBeGreaterThanOrEqual(70);
    expect(feet(cell)).toBeLessThan(100);
  });

  it("refuses a spot inside the same area, or on a detail at its own scale", async () => {
    expect((await fails("sheet", "area", "set", JOB, "B01", "--area", "1", "--pin", "5,5", "--ref", "B01", "--to", "6,6")).error).toMatch(/inside this same area/);
    await ok("sheet", "area", "add", JOB, "B01", "--rect", "12,12,3,3", "--name", "Vestibule", "--scale", "1/8\" = 1'-0\"");
    expect((await fails("sheet", "area", "set", JOB, "B01", "--area", "1", "--pin", "5,5", "--ref", "B01", "--to", "13,13")).error).toMatch(/on no floor plan of B01/);
  });

  it("rides the riser from the area's own floor when it pins to another floor's Sheet", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--typical", "A1", "--at", "5,5");
    await ok("sheet", "area", "add", JOB, "B02", "--rect", "3,3,6,6", "--floor", "2", "--name", "Second Floor Wing", "--pin", "5,5", "--ref", "B01", "--to", "15,7");
    const cell = await row("CR-2-01");
    // B01 shows the first floor; the wing is on the second, so the run goes down a floor to the MDF.
    expect(cell.Pathway).toBe("Estimate: no route drawn, across B01, down 1 floor");
    expect(feet(cell)).toBeGreaterThanOrEqual(70);
  });
});
