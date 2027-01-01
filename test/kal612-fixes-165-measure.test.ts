import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { useJob } from "./agent-cli-kit.ts";

/**
 * KAL-612 fixes 165, measuring (blind test set 10, job 02, Anchorage). Its enlarged-plan pages hold several details,
 * each at its own scale (vestibule 101-A at 1/8" on a 1/4" page), and nothing tied a vestibule to its telecom room on
 * the floor plan, so every cable length was typed by hand. A floor area now takes --scale (its printed scale) and
 * --pin x,y --ref B01 --to X,Y (the same spot on the reference floor plan).
 */

const JOB = "Details";

const { ok, fails } = useJob(async (cli) => {
  const plans = mkdtempSync(path.join(tmpdir(), "plot-details-"));
  execFileSync(process.execPath, ["scripts/bughunt-22-plans.mjs", plans]);
  await cli.ok("job", "new", JOB, "--name", "Detail School");
  await cli.ok("sheet", "add", JOB, "--section", "B", "--floor", "1");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  // B01 is the floor plan, B02 a page of enlarged plans.
  await cli.ok("sheet", "plan", JOB, "B01", "--file", path.join(plans, "level-1.pdf"), "--printed", "1/16\" = 1'-0\"");
  await cli.ok("sheet", "plan", JOB, "B02", "--file", path.join(plans, "level-2.pdf"), "--printed", "1/4\" = 1'-0\"");
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B02", "--at", "17,7");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "17.5,8", "--location", "MDF");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--typical", "A1", "--at", "8,7");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--typical", "A1", "--at", "15,7");
});

type Cells = Record<string, string>;
const cells = async (): Promise<Record<string, Cells>> => {
  const shown = (await ok("schedule", "show", JOB, "cable")) as { groups: { rows: { cells: Cells }[] }[] };
  const rows = shown.groups.flatMap((group) => group.rows.map((row) => row.cells)).filter((row) => /^CR-/.test(row.Device ?? row.From ?? ""));
  return Object.fromEntries(rows.map((row) => [row.Device ?? row.From, row]));
};
// Each test starts from a fresh copy of the job: these mark the two details on B02.
const details = async (): Promise<void> => {
  await ok("sheet", "area", "add", JOB, "B02", "--rect", "5,4,7,6", "--name", "Vestibule", "--scale", "1/8\" = 1'-0\"");
  await ok("sheet", "area", "add", JOB, "B02", "--rect", "14,4,6,6", "--name", "Comm Room", "--scale", "1/4\" = 1'-0\"");
};
const feet = (cell: Cells | undefined): number => Number((cell?.Length ?? "").replace(/ ft$/, ""));

describe("item 165: details at their own scale, pinned to the floor plan", { timeout: 300_000 }, () => {
  it("measures across the page before any detail, then not between two details", async () => {
    const before = await cells();
    expect(before["CR-1-01"]!.Pathway).toBe("Estimate: no route drawn");
    expect(feet(before["CR-1-01"])).toBeGreaterThan(60);
    await details();
    const split = await cells();
    // The page between the vestibule and the comm room is no building.
    expect(split["CR-1-01"]!.Length).toBe("");
    // A door in the comm room's detail still measures to its closet there.
    expect(split["CR-1-02"]!.Pathway).toBe("Estimate: no route drawn");
  });

  it("measures a cable inside a detail at that detail's scale", async () => {
    await details();
    const quarter = feet((await cells())["CR-1-02"]);
    await ok("sheet", "area", "set", JOB, "B02", "--area", "2", "--scale", "1/8\" = 1'-0\"");
    const eighth = feet((await cells())["CR-1-02"]);
    // The same 2 in of paper is twice the feet at 1/8".
    expect(eighth).toBeGreaterThan(quarter * 1.5);
    await ok("sheet", "area", "set", JOB, "B02", "--area", "2", "--scale", "1/4\" = 1'-0\"");
    expect(feet((await cells())["CR-1-02"])).toBe(quarter);
  });

  it("measures a home run drawn in a detail at that detail's scale", async () => {
    await details();
    await ok("pathway", "add", JOB, "--sheet", "B02", "--kind", "homeRun", "--points", "15,7 17,7", "--to", "MDF", "--devices", "CR-1-02");
    const quarter = (await cells())["CR-1-02"]!;
    expect(quarter.Pathway).not.toMatch(/^Estimate/);
    await ok("sheet", "area", "set", JOB, "B02", "--area", "2", "--scale", "1/8\" = 1'-0\"");
    expect(feet((await cells())["CR-1-02"])).toBeGreaterThan(feet(quarter) * 1.5);
  });

  it("runs from a vestibule detail across the floor plan to the comm room's detail", async () => {
    await details();
    await ok("sheet", "area", "set", JOB, "B02", "--area", "1", "--pin", "8,7", "--ref", "B01", "--to", "10,10");
    await ok("sheet", "area", "set", JOB, "B02", "--area", "2", "--pin", "17,7", "--ref", "B01", "--to", "12,10");
    const listed = (await ok("sheet", "area", "list", JOB, "--sheet", "B02")) as { areas: { pin?: unknown; scale?: string }[] }[];
    expect(listed[0]!.areas[0]).toMatchObject({ scale: "1/8\" = 1'-0\"", pin: { at: [8, 7], ref: "B01", to: [10, 10] } });
    const row = (await cells())["CR-1-01"]!;
    expect(row.Pathway).toBe("Estimate: no route drawn, across B01");
    // 2 in across B01, whose 1/16" plan is shrunk to fit its Sheet: about 58 ft, then the schedule's slack.
    expect(feet(row)).toBeGreaterThanOrEqual(55);
    expect(feet(row)).toBeLessThan(75);
    // --pin none takes the pin off: no route again.
    await ok("sheet", "area", "set", JOB, "B02", "--area", "1", "--pin", "none");
    expect((await cells())["CR-1-01"]!.Length).toBe("");
  });

  it("says what is wrong with a bad scale or pin", async () => {
    await details();
    expect((await fails("sheet", "area", "set", JOB, "B02", "--area", "1", "--scale", "big")).error).toMatch(/can't read "big" as a scale/);
    expect((await fails("sheet", "area", "set", JOB, "B02", "--area", "1", "--pin", "8,7", "--to", "1,1")).error).toMatch(/--ref/);
    expect((await fails("sheet", "area", "set", JOB, "B02", "--area", "1", "--pin", "8,7", "--ref", "B02", "--to", "1,1")).error).toMatch(/another plan Sheet/);
    await ok("sheet", "add", JOB, "--section", "B", "--floor", "2");
    expect((await fails("sheet", "area", "add", JOB, "B03", "--rect", "1,1,2,2", "--scale", "1/8\" = 1'-0\"")).error).toMatch(/no printed scale/);
  });
});
