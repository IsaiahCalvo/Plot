import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Blind test set 4 job 01, New Hanover door locks, round 2 (KAL-612 fixes 63):
 * /mnt/project-files/blind-test-4/01-new-hanover-door-locks/plot-result-2/gaps.md. `gateway place` hangs a hub
 * central to its locks when its door spot leaves one near the edge (Bradley Creek PIM-1, design PDF p.1), `device
 * range` keeps a hub's own gaps apart from the Sheet's, a supply at the door names that door in the Cable Schedule,
 * controllers are counted a site, and an AC42 of hubs alone gets an AC12 hint.
 */

type Row = Record<string, string>;
const root = mkdtempSync(path.join(tmpdir(), "f63-"));
const run = async (...a: string[]): Promise<any> => {
  const reply = await runCommand(root, a);
  if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
  return reply.result;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

/** A job with Verkada hubs (M18) and AD-400 locks (C1) on a Sheet with no plan at 1" = 40'-0": 18.33 ft a Viewport inch. */
async function lockJob(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("block", "typical", job, "CR", "--typical", "C1");
}
const lock = (job: string, at: string, sheet = "B01") => run("device", "add", job, "--block", "CR", "--sheet", sheet, "--at", at);

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("gateway place hangs a hub central to its locks (gap 1)", () => {
  it("moves off the door to the corridor run between the doors when the door leaves a lock past 150 ft", async () => {
    // Bradley Creek's shape: two doors by one corridor and one far down the next, 170 ft from the door spot.
    await lockJob("C");
    for (const at of ["3,7", "3.8,8.5", "13,7.5"]) await lock("C", at);
    const [hub] = (await run("gateway", "place", "C", "--dry-run")).gateways;
    const [x, y] = (hub.at as string).split(",").map(Number);
    // The run between CR-1-01 and CR-1-03, halfway: about 92 ft from each.
    expect(x).toBeCloseTo(8, 0);
    expect(y! + 0.3).toBeCloseTo(7.25, 1);
    expect(hub.locks).toHaveLength(3);
  }, 120_000);

  it("keeps the door spot when every lock is in easy reach of it", async () => {
    await lockJob("K");
    for (const at of ["3,7", "3.8,8.5", "7,7.5"]) await lock("K", at);
    const [hub] = (await run("gateway", "place", "K", "--dry-run")).gateways;
    expect(hub.at).toBe("3.8,8.2");
  }, 120_000);
});

describe("device range on a second hub (gap 3, bug 1)", () => {
  it("lists its own gaps under gaps and the Sheet's others under sheetGaps", async () => {
    await lockJob("R");
    // Coverage gaps measure on a floor plan: this one at 20 ft a Viewport inch.
    await run("sheet", "plan", "R", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"));
    await run("sheet", "scale", "R", "B01", "--from", "1,20", "--to", "11,20", "--length", "200'");
    await run("device", "add", "R", "--block", "GW", "--sheet", "B01", "--at", "3,5");
    await run("device", "add", "R", "--block", "GW", "--sheet", "B01", "--at", "30,5");
    // 280 ft from GW-1-01 and 260 ft from GW-1-02: out of both, nearest GW-1-02.
    await lock("R", "17,5");
    const second = await run("device", "range", "R", "GW-1-02");
    expect(second.gaps).toEqual([expect.stringMatching(/^Lock CR-1-01 is 2\d\d ft from its nearest gateway, GW-1-02/)]);
    expect(second.sheetGaps).toEqual([]);
    const first = await run("device", "range", "R", "GW-1-01");
    expect(first.gaps).toEqual([]);
    expect(first.sheetGaps).toEqual(second.gaps);
    expect((await run("device", "range", "R", "CR-1-01")).gaps).toEqual(second.gaps);
  }, 120_000);
});

describe("a lock supply set at the door (gap 3, bug 2)", () => {
  it("names that door's supply in the Cable Schedule's To, as its Termination Location does", async () => {
    await run("job", "new", "T", "--name", "T");
    await run("closet", "add", "T", "--floor", "1", "--name", "IDF");
    await run("device", "add", "T", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC42", "--location", "IDF");
    await run("device", "add", "T", "--block", "IC", "--sheet", "B01", "--at", "20,10", "--typical", "A9", "--lockPower", "at door");
    const rows = rowsOf(await run("schedule", "show", "T", "cable")).filter((row) => row.From === "IC-1-01" && /^Lock power supply at/.test(row["Termination Location"] ?? ""));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.To).toBe("Lock Power Supply at IC-1-01");
  }, 120_000);
});

describe("controllers counted a site (gap 3)", () => {
  it("counts each separate site's gateways on its own", async () => {
    await run("job", "new", "S", "--name", "S");
    await run("sheet", "add", "S", "--section", "B", "--name", "Second School", "--floor", "1");
    await run("block", "typical", "S", "GW", "--typical", "M18");
    await run("block", "typical", "S", "CR", "--typical", "C1");
    for (const [sheet, building, hubs] of [["B01", "North ES", 1], ["B02", "South ES", 3]] as const) {
      await run("sheet", "building", "S", sheet, "--building", building);
      await run("sheet", "own-site", "S", sheet);
      await run("sheet", "title", "S", sheet, "--field", "site", "--value", building);
      await run("sheet", "scale", "S", sheet, "--scale", '1" = 40\'-0"');
      await run("closet", "add", "S", "--floor", "1", "--name", "IDF", "--building", building);
      await run("device", "add", "S", "--block", "ACP", "--sheet", sheet, "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
      for (let i = 0; i < hubs; i += 1) {
        await run("device", "add", "S", "--block", "GW", "--sheet", sheet, "--at", `${3 + 8 * i},5`);
        await lock("S", `${3 + 8 * i},7`, sheet);
      }
    }
    await run("riser", "sites", "S", "separate");
    const { panels } = await run("gateway", "place", "S", "--dry-run");
    expect(panels).toEqual([
      "Verkada at North ES: each AC12 or AC42 takes 4 gateways and 16 wireless locks (Verkada AD Series setup), so 1 gateway needs at least 1 controller.",
      "Verkada at South ES: each AC12 or AC42 takes 4 gateways and 16 wireless locks (Verkada AD Series setup), so 3 gateways need at least 1 controller.",
    ]);
    // Both schools have an ACP-1-01: the AC12 hint names the one it means with its building.
    await run("device", "set", "S", "North ES/ACP-1-01", "--model", "AC42");
    expect((await run("job", "check", "S")).checks.wirelessPanel.hint).toMatch(/^North ES\/ACP-1-01 runs only 1 wireless lock hub .* plot device set <job> "North ES\/ACP-1-01" --model AC12\.$/);
  }, 120_000);
});

describe("an AC42 that runs only wireless lock hubs (design call, row 4)", () => {
  const hubPanel = async (job: string, model: string) => {
    await lockJob(job);
    await run("closet", "add", job, "--floor", "1", "--name", "IDF");
    await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", model, "--location", "IDF");
    for (const x of [3, 11]) {
      await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${x},5`);
      await lock(job, `${x},7`);
    }
  };
  const hint = async (job: string) => (await run("panel", "list", job)).panels[0].smallerModel;

  it("points to the AC12 in panel list and job check, as a hint", async () => {
    await hubPanel("A", "AC42");
    expect(await hint("A")).toBe("ACP-1-01 runs only 2 wireless lock hubs (2 locks), so an AC12 does the job: it takes 4 hubs and 16 wireless locks on Reader 1. On the AC42, Doors 2 to 4 sit empty. Unless you plan wired doors there, set its Model to AC12: plot device set <job> ACP-1-01 --model AC12.");
    const check = await run("job", "check", "A");
    expect(check.checks.wirelessPanel).toEqual({ ok: true, hint: expect.stringContaining("an AC12 does the job") });
  }, 180_000);

  it("says nothing on an AC12, or on an AC42 with a wired door", async () => {
    await hubPanel("B", "AC12");
    expect(await hint("B")).toBeUndefined();
    await hubPanel("W", "AC42");
    await run("device", "add", "W", "--block", "CR", "--sheet", "B01", "--at", "6,9", "--typical", "A1");
    expect(await hint("W")).toBeUndefined();
  }, 180_000);
});
