import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Blind test set 4 job 01 round 3, New Hanover door locks (KAL-612 fixes 68):
 * /mnt/project-files/blind-test-4/01-new-hanover-door-locks/plot-result-3/gaps.md, with job 02 (Norwood) held level.
 * A controller of wireless lock hubs alone takes no CAT 6 run hour, and neither does the TD53 beside it; a wireless
 * lock door is priced inside; the AC12 hint names the building; a hub's drawn home run is its Cable Schedule route; a
 * bare tag in `pathway add` is the one on its Sheet; a replaced hub's old unit comes off where it hangs.
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f68-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);
const qty = (job: string, rate: string) => laborEstimate(openJob(root, job).document).lines.filter((one) => one.rate === rate).reduce((sum, one) => sum + one.qty, 0);
const lines = (job: string, rate: string) => laborEstimate(openJob(root, job).document).lines.filter((one) => one.rate === rate);

/** One school as New Hanover's: an AC12 in the IDF, a far hub (M18) with AD-400 locks (C1), and a TD53 at the entrance. */
async function school(job: string, sheet: string, building: string): Promise<void> {
  await run("sheet", "building", job, sheet, "--building", building);
  await run("sheet", "own-site", job, sheet);
  await run("sheet", "title", job, sheet, "--field", "site", "--value", building);
  await run("sheet", "scale", job, sheet, "--scale", '1" = 40\'-0"');
  await run("closet", "add", job, "--floor", "1", "--name", "IDF", "--building", building);
  await run("closet", "spot", job, `IDF, ${building}`, "--sheet", sheet, "--at", "2,5");
  await run("device", "add", job, "--block", "ACP", "--sheet", sheet, "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
  await run("device", "add", job, "--block", "GW", "--sheet", sheet, "--at", "12,5", "--location", "Corridor by Rm 40");
  await run("device", "add", job, "--block", "CR", "--sheet", sheet, "--at", "12,7", "--location", "Exterior Door, Corridor C");
  await run("device", "add", job, "--block", "CR", "--sheet", sheet, "--at", "14,7", "--location", "Rm 12");
  await run("device", "add", job, "--block", "IC", "--sheet", sheet, "--at", "4,9", "--location", "Main Entrance", "--typical", "A9", "--lockPower", "at door");
}

async function twoSchools(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "add", job, "--section", "B", "--name", "Second School", "--floor", "1");
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("block", "typical", job, "CR", "--typical", "C1");
  await school(job, "B01", "North ES");
  await school(job, "B02", "South ES");
  await run("riser", "sites", job, "separate");
}

beforeAll(async () => {
  await twoSchools("NH");
}, 240_000);

describe("labor: a controller of hubs alone, and the doors it runs (item 1)", () => {
  it("counts no CAT 6 run hour for an AC12 of hubs alone, nor for the TD53 beside it", () => {
    // Both New Hanover calculators leave C34 empty; East Rockaway's five AC12s of GWEs do too.
    expect(lines("NH", "ac.board.run")).toEqual([]);
  });

  it("prices each wireless lock door inside, even one whose Location says exterior", () => {
    // New Hanover Door Type 2: Murrayville's "exterior door" AD400s are INTERIOR.
    const exterior = lines("NH", "ac.side.exterior").flatMap((one) => one.devices);
    expect(exterior.every((tag) => /IC-1-01$/.test(tag))).toBe(true);
    expect(qty("NH", "ac.side.exterior")).toBe(2);
    expect(qty("NH", "ac.side.interior")).toBe(4);
  });

  it("keeps the CAT 6 run hour for a controller with a wired door, and the TD53's beside it", async () => {
    await run("job", "new", "W", "--name", "W");
    await run("sheet", "scale", "W", "B01", "--scale", '1" = 40\'-0"');
    await run("closet", "add", "W", "--floor", "1", "--name", "IDF");
    await run("device", "add", "W", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC42", "--location", "IDF");
    await run("device", "add", "W", "--block", "CR", "--sheet", "B01", "--at", "8,7", "--location", "Rm 12", "--typical", "A1");
    await run("device", "add", "W", "--block", "IC", "--sheet", "B01", "--at", "4,9", "--location", "Main Entrance", "--typical", "A9");
    const runs = lines("W", "ac.board.run");
    expect(runs.reduce((sum, one) => sum + one.qty, 0)).toBe(2);
    expect(runs.flatMap((one) => one.devices)).toEqual(expect.arrayContaining(["ACP-1-01", "IC-1-01"]));
  }, 120_000);
});

describe("panel list's AC12 hint on a job of two buildings (item 2)", () => {
  it("names the building in its command, as job check's does", async () => {
    await run("device", "set", "NH", "North ES/ACP-1-01", "South ES/ACP-1-01", "--model", "AC42");
    const { panels } = await run("panel", "list", "NH");
    const hints = panels.map((one: { smallerModel?: string }) => one.smallerModel).filter(Boolean);
    expect(hints).toHaveLength(2);
    expect(hints.join(" ")).toContain('plot device set <job> "North ES/ACP-1-01" --model AC12.');
    expect(hints.join(" ")).toContain('plot device set <job> "South ES/ACP-1-01" --model AC12.');
    expect((await run("panel", "show", "NH", "South ES/ACP-1-01")).smallerModel).toContain('"South ES/ACP-1-01"');
    await run("device", "set", "NH", "North ES/ACP-1-01", "South ES/ACP-1-01", "--model", "AC12");
  }, 120_000);
});

describe("a bare tag in pathway add names the one on its Sheet (item 4)", () => {
  it("draws the hub's home run on B01 though B02 holds a GW-1-01 too", async () => {
    await run("pathway", "add", "NH", "--sheet", "B01", "--kind", "homeRun", "--points", "12,5 12,4 2,4 2,5", "--to", "IDF", "--devices", "GW-1-01");
    const list = await run("pathway", "list", "NH");
    const drawn = list.find((one: { sheet: string }) => one.sheet === "B01");
    expect(drawn.devices).toEqual(["GW-1-01"]);
  }, 120_000);

  it("still refuses a tag the Sheet does not hold when two buildings share it", async () => {
    await run("sheet", "add", "NH", "--section", "B", "--name", "Third", "--floor", "2");
    const refused = await reply("pathway", "add", "NH", "--sheet", "B03", "--kind", "homeRun", "--points", "1,1 2,2", "--devices", "GW-1-01");
    expect(refused.ok).toBe(false);
    expect(refused.error).toMatch(/in more than one building/);
  }, 120_000);
});

describe("a hub's drawn home run is its Cable Schedule route (item 3)", () => {
  it("reads the home run drawn to the controller's closet, not a straight estimate", async () => {
    const rows = rowsOf(await run("schedule", "show", "NH", "cable")).filter((row) => row.Building === "North ES" && row.From === "GW-1-01");
    expect(rows.length).toBe(2);
    for (const row of rows) {
      expect(row.Pathway).toBe("Home run to IDF");
      expect(row.Pathway).not.toMatch(/Estimate/);
    }
    // South ES drew no route: its hub keeps the estimate to the controller.
    const south = rowsOf(await run("schedule", "show", "NH", "cable")).filter((row) => row.Building === "South ES" && row.From === "GW-1-01");
    // Its AC12 hangs in the IDF, not at a door (New Hanover SOW Rev B: hubs home-run to the AC12; owner OK 2026-12-02).
    expect(south.map((row) => row.Pathway)).toEqual(["Estimate: no route drawn to the closet", "Estimate: no route drawn to the closet"]);
  }, 120_000);
});

describe("a replaced hub's old unit comes off where it hangs (item 5)", () => {
  it("hints --from when a hub is replaced, and the Demolition List then lists the old spot", async () => {
    const first = await run("device", "status", "NH", "North ES/GW-1-01", "replace");
    expect(first.hint).toBe('The Demolition List takes each old hub off at its new hub\'s spot. If an old one hangs somewhere else, say where: plot device status <job> "North ES/GW-1-01" replace --from "Rm 35".');
    const before = rowsOf(await run("schedule", "show", "NH", "demo")).find((row) => /GW-1-01/.test(row["Block Name"] ?? ""))!;
    expect(before.Location).toBe("Corridor by Rm 40");
    const second = await run("device", "status", "NH", "North ES/GW-1-01", "replace", "--from", "Rm 35");
    expect(second.hint).toBeUndefined();
    const after = rowsOf(await run("schedule", "show", "NH", "demo")).find((row) => /GW-1-01/.test(row["Block Name"] ?? ""))!;
    expect(after.Location).toBe("Rm 35");
    expect(after.Work).toMatch(/^Remove the existing unit in Rm 35 and turn it over to the owner\./);
    // Marking it Replace again keeps the old spot; New drops it.
    await run("device", "status", "NH", "North ES/GW-1-01", "replace");
    expect(rowsOf(await run("schedule", "show", "NH", "demo")).find((row) => /GW-1-01/.test(row["Block Name"] ?? ""))!.Location).toBe("Rm 35");
  }, 120_000);

  it("refuses --from with a status that has no old unit", async () => {
    const refused = await reply("device", "status", "NH", "South ES/GW-1-01", "new", "--from", "Rm 35");
    expect(refused.ok).toBe(false);
    expect(refused.error).toMatch(/Use it with relocate or replace/);
  });
});
