import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { powerBudget } from "../src/document/panel-layout/budget.ts";

/**
 * Blind test set 5 job 02, South River ES wireless locks (KAL-612 fixes 70):
 * /mnt/project-files/blind-test-5/02-south-river-school-locks/plot-result/gaps.md. On Verkada panels `gateway place`
 * places Verkada's own hubs, spreads them among their locks (one a closet), names each one's tag and pairs its locks
 * with it; labor prices hubs on a Block of their own; H01 counts every hub; the BOM buys the LE lock, its fobs, jigs and
 * the ENGAGE hubs' closet supply; and a route drawn closet first warns of the long run it makes.
 */

type Row = Record<string, string>;
const root = mkdtempSync(path.join(tmpdir(), "f70-"));
const run = async (...a: string[]): Promise<any> => {
  const reply = await runCommand(root, a);
  if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
  return reply.result;
};
const rowsOf = (table: { groups: { rows: { cells: Row }[] }[] }): Row[] => table.groups.flatMap((g) => g.rows).map((row) => row.cells);
const bom = async (job: string) => rowsOf(await run("schedule", "show", job, "bom"));
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

/** A plan at 1 in = 10 ft, an IDF at 2,5 with an AC12, the guide's GW Block on `typical`, and the locks given. */
async function lockJob(job: string, opts: { gw?: string; lock?: string; locks: readonly string[] }): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "plan", job, "B01", "--file", PLAN);
  await run("sheet", "scale", job, "B01", "--from", "1,20", "--to", "11,20", "--length", "100'");
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "2,5");
  await run("block", "add", job, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks", "--typical", opts.gw ?? "M4");
  await run("block", "typical", job, "CR", "--typical", opts.lock ?? "C1");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC12", "--location", "IDF");
  for (const at of opts.locks) await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", at);
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

describe("gateway place on Verkada panels (item 1)", () => {
  it("places Verkada's own hub over the guide's Schlage M4, and says so", async () => {
    await lockJob("V", { locks: ["3,7", "4,7"] });
    const plan = await run("gateway", "place", "V", "--dry-run");
    expect(plan.gateways.map((g: { typical: string; gateway: string }) => [g.typical, g.gateway])).toEqual([["library:M18", "Verkada ACCX-HUB-PIM"]]);
    expect(plan.notes.join(" ")).toMatch(/^The panels are Verkada, so Plot places Verkada's own hub, the Verkada ACCX-HUB-PIM \(M18\), not your M4\./);
  }, 120_000);

  it("gives an LE lock the ACCX-HUB-GWE, and keeps a hub Typical a placed gateway already uses", async () => {
    await lockJob("E", { gw: "M10", lock: "C3", locks: ["3,7", "3.5,7"] });
    expect((await run("gateway", "place", "E", "--dry-run")).gateways[0].typical).toBe("library:M17");
    await run("device", "add", "E", "--block", "GW", "--sheet", "B01", "--at", "20,7");
    await run("device", "add", "E", "--block", "CR", "--sheet", "B01", "--at", "30,7");
    const typicals = (await run("gateway", "place", "E", "--dry-run")).gateways.map((g: { typical: string }) => g.typical);
    expect(typicals.length).toBeGreaterThan(0);
    expect(new Set(typicals)).toEqual(new Set(["M10"]));
  }, 120_000);
});

describe("gateway place spreads hubs and pairs each lock with its own (items 2 and 3)", () => {
  // Three groups of four locks, all inside 150 ft of the IDF: before, all three hubs stacked on the IDF spot.
  const locks = ["3,6", "3,7", "3.6,6", "3.6,7", "9,6", "9,7", "9.6,6", "9.6,7", "14,6", "14,7", "14.6,6", "14.6,7"];

  it("hangs at most one hub in a closet, the rest by their locks", async () => {
    await lockJob("S", { locks });
    const plan = await run("gateway", "place", "S", "--locks", "4", "--dry-run");
    expect(plan.gateways).toHaveLength(3);
    expect(plan.gateways.filter((g: { location?: string }) => g.location === "IDF")).toHaveLength(1);
    expect(new Set(plan.gateways.map((g: { at: string }) => g.at)).size).toBe(3);
  }, 120_000);

  it("names each hub's tag in placed order and writes it on its locks", async () => {
    const reply = await run("gateway", "place", "S", "--locks", "4");
    expect(reply.gateways.map((g: { tag: string }) => g.tag)).toEqual(reply.placed);
    const list = await run("device", "list", "S");
    const panelOf = (tag: string) => list.find((d: { device: string }) => d.device === tag).fields.panel;
    for (const hub of reply.gateways as { tag: string; locks: string[] }[]) for (const lock of hub.locks) expect(panelOf(lock)).toBe(hub.tag);
    // Each AC12 takes four hubs and 16 locks: no lock is counted on a hub it is not in the group of.
    expect(JSON.stringify(await run("panel", "list", "S"))).not.toMatch(/Too many locks/);
  }, 120_000);
});

describe("labor, power and parts for hubs (items 4 to 6)", () => {
  it("prices hubs on a Block of their own category, and their shielded runs", async () => {
    await lockJob("L", { gw: "M18", locks: ["3,7", "4,7", "20,7", "21,7"] });
    await run("gateway", "place", "L", "--locks", "2");
    const labor = await run("labor", "show", "L");
    const qty = (rate: string) => labor.lines.find((line: { rate: string }) => line.rate === rate)?.qty;
    expect(qty("ac.gateway")).toBe(2);
    expect(qty("ac.wire.shielded")).toBe(2);
    expect(JSON.stringify(labor.noRate)).not.toMatch(/"GW"/);
  }, 120_000);

  it("counts every hub on H01: the AC12 feeds the first, the hub supplies the rest", async () => {
    await lockJob("P", { gw: "M18", locks: ["3,7", "8,7", "13,7", "18,7"] });
    await run("gateway", "place", "P", "--locks", "1");
    const build = panelJob(openJob(root, "P").document as never).builds.find((b) => b.family === "verkada")!;
    const rows = powerBudget(build);
    const hubs = rows.flatMap((row) => row.loads.filter((load) => load.hub));
    expect(hubs).toHaveLength(4);
    // The three past the first share the closet's AL600, one output each (South River ES design p.1, p.2; owner OK 2026-12-02).
    expect(rows.filter((row) => /^Hub Supply in /.test(row.supply))).toHaveLength(1);
  }, 120_000);

  it("buys the LE lock, its batteries, fobs, jig and clamps, and one closet supply for its ENGAGE hubs", async () => {
    await lockJob("B", { gw: "M17", lock: "C3", locks: ["4,7", "4.5,7", "8,7", "8.5,7", "12,7", "12.5,7"] });
    await run("gateway", "place", "B", "--locks", "2");
    const rows = await bom("B");
    const qty = (part: string) => rows.find((row) => row["Part Number"] === part)?.Qty;
    expect(qty("LEBMB")).toBe("6");
    expect(qty("PC1500BKD")).toBe("1");
    expect(qty("8643T")).toBe("100");
    expect(qty("LEBMB JIG")).toBe("1");
    expect(qty("Clamps")).toBe("2");
    expect(qty("ACCX-HUB-GWE")).toBe("3");
    // Two hubs past the first draw 660 mA: one AL600ULACMCB in the IDF, not one AL175ULX a corridor.
    expect(qty("AL600ULACMCB")).toBe("1");
    expect(qty("AL175ULX")).toBeUndefined();
  }, 120_000);
});

describe("a route drawn from the closet out (item 7)", () => {
  it("warns of the long run when the route is drawn, with the far-end-first fix", async () => {
    await lockJob("R", { gw: "M18", locks: ["3,7"] });
    // The AC12 sits in the IDF at 2.2,5; a 380 ft J-hook route drawn from there outward.
    const reply = await run("pathway", "add", "R", "--sheet", "B01", "--kind", "jHooks", "--points", "2.2,5 2.2,5.4 30,5.4 30,15");
    expect(reply.warnings?.join(" ")).toMatch(/ACP-1-01 runs \d{3} ft\. CAT 6 stops at \d{3} ft/);
    expect(reply.warnings?.join(" ")).toMatch(/This route starts at IDF\. .*List the points far end first: plot pathway edit <job> B01\/1 --points "30,15 30,5.4 2.2,5.4 2.2,5"\./);
    const fine = await run("pathway", "add", "R", "--sheet", "B01", "--kind", "jHooks", "--points", "30,15 30,5.6 2.4,5.6 2.4,5");
    expect(fine.warnings).toBeUndefined();
  }, 120_000);
});
