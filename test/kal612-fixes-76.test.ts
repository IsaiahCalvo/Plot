import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { budgetTable } from "../src/document/panel-layout/draw-tables.ts";

/**
 * Blind test set 5 job 02 round 3, South River ES wireless locks, with set 4 job 01 round 4, New Hanover (KAL-612 fixes 76):
 * /mnt/project-files/blind-test-5/round-3-summary.md, "Wireless locks". A lock the 150 ft plan leaves alone joins a hub that
 * reaches it inside the maker's 200 ft (Murrayville: 4 hubs, 1 controller, as EDC drew); a first hub out in the corridor
 * runs to its controller's closet; a shared H01 lists every panel's hub supplies; panels in one closet share its route;
 * `device list --block`; L7 names a part; a one-board Verkada panel prints once on the BOM.
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f76-"));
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
const bom = async (job: string) => rowsOf(await run("schedule", "show", job, "bom"));
const cable = async (job: string) => rowsOf(await run("schedule", "show", job, "cable"));

/** A plan at 1" = 40'-0" (18.33 ft a Viewport inch) with a closet IDF at 14,10, M18 hubs and C1 (AD-400) locks. */
async function lockJob(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("block", "typical", job, "CR", "--typical", "C1");
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "14,10");
}

describe("gateway place: a lock the 150 ft plan leaves alone (item 1)", () => {
  beforeAll(async () => {
    await lockJob("G");
    // One lock by the closet, one 190 ft west of it (10.37 in), and two more 220 ft and more east.
    for (const at of ["15,10", "3.63,10", "27,10", "27.5,10.5"]) await run("device", "add", "G", "--block", "CR", "--sheet", "B01", "--at", at);
  }, 120_000);

  it("joins the closet's hub inside the maker's 200 ft, and says to test the radio", async () => {
    const plan = await run("gateway", "place", "G", "--dry-run");
    expect(plan.gateways).toHaveLength(2);
    const closet = plan.gateways.find((g: { location?: string }) => g.location === "IDF");
    expect([...closet.locks].sort()).toEqual(["CR-1-01", "CR-1-02"]);
    const note = (plan.notes ?? []).find((one: string) => /^CR-1-02 joins the hub in IDF/.test(one));
    expect(note).toMatch(/past the 150 ft you plan on, inside the maker's 200 ft/);
    expect(note).toMatch(/Test the radio from the door on site/);
  }, 60_000);

  it("leaves a lock past the maker's 200 ft on a hub of its own", async () => {
    await lockJob("F");
    for (const at of ["15,10", "2,10", "27,10", "27.5,10.5"]) await run("device", "add", "F", "--block", "CR", "--sheet", "B01", "--at", at);
    const plan = await run("gateway", "place", "F", "--dry-run");
    expect(plan.gateways).toHaveLength(3);
    expect((plan.notes ?? []).some((one: string) => / joins the hub/.test(one))).toBe(false);
  }, 60_000);
});

/** An AC12 in the IDF at 2,5 and three M18 hubs out in the corridor, first at 8,5, at 1" = 40'-0". */
async function hubJob(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "2,5");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
  for (const x of [8, 13, 18]) await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${x},5`, "--location", `Corridor by Rm ${x}`);
}

describe("a first hub out in the corridor runs to its controller's closet (item 3)", () => {
  it("reads along the drawn route to the closet when the route takes both ends", async () => {
    await hubJob("R");
    await run("pathway", "add", "R", "--sheet", "B01", "--kind", "jHooks", "--points", "20,5.2 2.2,5.2");
    const rows = (await cable("R")).filter((row) => row.From === "GW-1-01");
    expect(rows.length).toBe(2);
    for (const row of rows) {
      expect(row.Pathway).toBe("Estimate: along the drawn route to the closet");
      expect(row.Pathway).not.toMatch(/at the door/);
    }
  }, 120_000);

  it("says no route reaches it when the plan has a route that misses the hub", async () => {
    await hubJob("N");
    await run("pathway", "add", "N", "--sheet", "B01", "--kind", "jHooks", "--points", "20,12 12,12");
    const rows = (await cable("N")).filter((row) => row.From === "GW-1-01");
    expect(rows.map((row) => row.Pathway)).toEqual(["Estimate: no route drawn to the closet", "Estimate: no route drawn to the closet"]);
  }, 120_000);
});

describe("a shared panel page lists every panel's hub supplies (item 4)", () => {
  it("gives each hub past the first a row, whichever panel it is on", async () => {
    await hubJob("P");
    await run("device", "add", "P", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5.5", "--model", "AC12", "--location", "IDF");
    for (const x of [8, 13]) await run("device", "add", "P", "--block", "GW", "--sheet", "B01", "--at", `${x},9`, "--location", `Corridor by Rm ${x + 100}`);
    await run("panel", "assign", "P", "GW-1-04", "GW-1-05", "--panel", "ACP-1-02");
    const builds = panelJob(openJob(root, "P").document as never).builds;
    expect(builds).toHaveLength(2);
    // The PIM hubs past the first share the closet's AL600, one output each (South River ES design p.1, p.2; owner OK 2026-12-02).
    const supplies = (table: { rows: readonly (readonly string[])[] }) => table.rows.map((row) => row[0]!).filter((name) => /^Hub Supply in /.test(name));
    // Each panel alone: its own hubs past the first.
    expect(supplies(budgetTable(builds[0]!)).length + supplies(budgetTable(builds[1]!)).length).toBe(2);
    // The page that stands for both lists all three.
    expect(supplies(budgetTable(builds[0]!, builds)).sort()).toEqual(["Hub Supply in IDF"]);
    expect(budgetTable(builds[0]!, builds).rows.find((row) => row[0] === "Hub Supply in IDF")?.[2]).toBe("3 hubs");
  }, 120_000);
});

describe("panels in one closet share the route drawn to it (item 5)", () => {
  it("measures the panel past the route's reach along it, as the one beside it", async () => {
    await run("job", "new", "C", "--name", "C");
    await run("sheet", "scale", "C", "B01", "--scale", '1" = 20\'-0"');
    await run("closet", "add", "C", "--floor", "1", "--name", "MDF");
    await run("closet", "spot", "C", "MDF", "--sheet", "B01", "--at", "20,5");
    await run("device", "add", "C", "--block", "ACP", "--sheet", "B01", "--at", "19.8,5.3", "--at", "19.8,5.8", "--model", "AC12", "--location", "MDF");
    await run("pathway", "add", "C", "--sheet", "B01", "--kind", "jHooks", "--points", "5,5.3 20,5.3 20,5.1");
    const rows = (await cable("C")).filter((row) => /^ACP-1-0[12]$/.test(row.From ?? ""));
    expect(rows.map((row) => row.Pathway)).toEqual(["J-hooks every 4 ft", "J-hooks every 4 ft"]);
  }, 120_000);
});

describe("device list --block (item 6)", () => {
  it("lists the Devices of the Blocks named, and names the Blocks when one is wrong", async () => {
    const hubs = (await run("device", "list", "R", "--block", "GW")).map((d: { device: string }) => d.device);
    expect(hubs).toEqual(["GW-1-01", "GW-1-02", "GW-1-03"]);
    const both = (await run("device", "list", "R", "--block", "GW,ACP")).map((d: { device: string }) => d.device);
    expect(both.sort()).toEqual(["ACP-1-01", "GW-1-01", "GW-1-02", "GW-1-03"]);
    const refused = await reply("device", "list", "R", "--block", "HUBS");
    expect(refused.ok).toBe(false);
    expect(refused.error).toMatch(/There is no Block "HUBS"/);
  }, 60_000);
});

describe("the BOM (item 7)", () => {
  it("names a maker and part for L7, the hubs' shielded RS-485 pair", async () => {
    const row = (await bom("R")).find((one) => one.Item === "L7");
    expect([row?.Manufacturer, row?.["Part Number"]]).toEqual(["Belden", "88760"]);
  }, 60_000);

  it("prints a one-board Verkada panel once, under Head End, and says so by the Total", async () => {
    const table = await run("schedule", "show", "P", "bom");
    const rows = rowsOf(table);
    expect(rows.filter((one) => one["Part Number"] === "AC12").map((one) => [one.Item, one.Qty])).toEqual([["Board", "2"]]);
    expect(rows.some((one) => one.Item === "ACP")).toBe(false);
    expect(table.total?.[6]).toMatch(/Head End buys the 2 AC12 controllers\./);
  }, 60_000);
});
