import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { budgetTable } from "../src/document/panel-layout/draw-tables.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { lockFamilyAsks } from "../src/document/wireless-lock-family.ts";

/**
 * Blind test set 5 job 02 round 5, South River ES wireless locks (KAL-612 fixes 80):
 * /mnt/project-files/blind-test-5/02-south-river-school-locks/plot-result-5/gaps.md. gateway place keeps every lock
 * inside its hub's reach; H01's hub supplies match the BOM, one a closet; a lone hub takes the closet's AL600 when it has
 * room; the closet battery is Altronix's BT126; the dry run names the hub the lock family hint named; and a full GWE's
 * note asks for --locks 4, not 8.
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f80-"));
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
const line = async (job: string, part: string) => (await bom(job)).find((row) => row["Part Number"] === part);

/** A job at 1" = 40'-0" (18.33 ft a Viewport inch) with LE mortise locks (C3) at the spots. */
async function lockJob(job: string, spots: readonly string[], gw?: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  if (gw) await run("block", "typical", job, "GW", "--typical", gw);
  await run("block", "typical", job, "CR", "--typical", "C3");
  for (const at of spots) await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", at);
}

describe("gateway place keeps every lock inside its hub's reach (item 1)", () => {
  it("nudges the hub off the door only where no lock goes past 30 ft, so job check passes", async () => {
    // 1.5 in apart is 27.5 ft: the old nudge 0.3 in up put the hub 33 ft from the lower lock.
    await lockJob("R", ["10,5", "10,6.5"]);
    const placed = await run("gateway", "place", "R");
    expect(placed.gateways).toHaveLength(1);
    const [x, y] = (placed.gateways[0].at as string).split(",").map(Number);
    for (const lock of [[10, 5], [10, 6.5]]) expect(Math.hypot(lock[0]! - x!, lock[1]! - y!) * (40 / (24 / 11)) <= 30).toBe(true);
    expect(JSON.stringify(await run("job", "check", "R"))).not.toMatch(/reaches only/);
  }, 120_000);
});

describe("the dry run names the hub the lock family hint names (item 3)", () => {
  it("a job with a Verkada hub Typical and no controller yet plans Verkada's ENGAGE hub, M17", async () => {
    await lockJob("V", ["10,5", "11,5"], "M18");
    const planned = await run("gateway", "place", "V", "--dry-run");
    expect(planned.gateways[0].gateway).toBe("Verkada ACCX-HUB-GWE");
    expect(planned.gateways[0].typical).toBe("library:M17");
  }, 120_000);

  it("a job with no Verkada sign keeps Schlage's GWE, M10, in both", async () => {
    await lockJob("G", ["10,5", "11,5"]);
    const planned = await run("gateway", "place", "G", "--dry-run");
    expect(planned.gateways[0].typical).toBe("library:M10");
  }, 120_000);

  it("the hint reads Verkada from the same test", async () => {
    await run("job", "new", "H", "--name", "H");
    await run("block", "typical", "H", "GW", "--typical", "M18");
    await run("block", "typical", "H", "CR", "--typical", "C1");
    await run("device", "add", "H", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--location", "Mortise lock, Room 101");
    expect(lockFamilyAsks(openJob(root, "H").document)?.hub).toBe("M17");
  }, 120_000);
});

describe("a full GWE's note fits a 5 lock hub (item 6)", () => {
  it("asks for --locks 4 and never names a PIM", async () => {
    await lockJob("F", ["10,5", "10.3,5", "10.6,5", "10.9,5", "11.2,5"]);
    const notes = ((await run("gateway", "place", "F", "--dry-run")).notes ?? []).join(" ");
    expect(notes).toMatch(/this GWE takes 5 locks, the most it serves .* Run again with --locks 4 to leave room for one more door on each hub\./);
    expect(notes).not.toMatch(/PIM|--locks 8/);
  }, 120_000);
});

/** AC12s in the MDF and `hubs` Verkada ENGAGE hubs (M17) out in the corridor, each panel's hubs named in `split`. */
async function hubJob(job: string, hubs: number, split: readonly (readonly string[])[]): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", "M17");
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "2,5");
  for (let i = 0; i < split.length; i += 1) await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", `2.2,${5 + 0.4 * i}`, "--model", "AC12", "--location", "MDF");
  for (let i = 0; i < hubs; i += 1) await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${4 + 1.5 * (i % 8)},${3 + 2 * Math.floor(i / 8)}`, "--location", `Corridor by Rm ${10 + i}`);
  for (const [i, tags] of split.entries()) await run("panel", "assign", job, ...tags, "--panel", `ACP-1-0${i + 1}`);
}
const gw = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `GW-1-${String(from + i).padStart(2, "0")}`);
const h01Rows = (job: string) => {
  const builds = panelJob(openJob(root, job).document as never).builds;
  return budgetTable(builds[0]!, builds).rows;
};

describe("hub supplies: one a closet, on H01 as on the BOM (items 2 and 4)", () => {
  it("a lone hub past the first takes the closet's AL600 when it has room, and H01 prints that one supply", async () => {
    await hubJob("C", 6, [gw(1, 4), gw(5, 6)]);
    expect((await line("C", "AL600ULACMCB"))?.Qty).toBe("1");
    expect(await line("C", "AL175ULX")).toBeUndefined();
    const closet = h01Rows("C").filter((row) => row[1] === "Altronix AL600ULACMCB");
    expect(closet.map((row) => [row[0], row[2]])).toEqual([["Hub Supply in MDF", "4 hubs"]]);
    expect(h01Rows("C").some((row) => row[1] === "Altronix AL175ULX")).toBe(false);
  }, 180_000);

  it("buys the closet battery as Altronix advises it, the BT126", async () => {
    const battery = (await bom("C")).find((row) => /Wireless Lock Hub power supply/.test(row.Description ?? ""));
    expect([battery?.Manufacturer, battery?.["Part Number"], battery?.Qty]).toEqual(["Altronix", "BT126", "1"]);
  }, 120_000);

  it("past 8 hubs a closet buys a second AL600, one output a hub, and H01 prints both", async () => {
    await hubJob("O", 12, [gw(1, 4), gw(5, 8), gw(9, 12)]);
    expect((await line("O", "AL600ULACMCB"))?.Qty).toBe("2");
    const closet = h01Rows("O").filter((row) => row[1] === "Altronix AL600ULACMCB");
    expect(closet.map((row) => row[0])).toEqual(["Hub Supply in MDF (1 of 2)", "Hub Supply in MDF (2 of 2)"]);
    expect(closet.map((row) => row[2])).toEqual(["5 hubs", "4 hubs"]);
  }, 240_000);

  it("a lone ninth hub past the first buys a second AL600 when the closet's first is full", async () => {
    // 3 + 3 + 2 hubs past the first fill one AL600's 8 outputs: the lone ninth would need a second supply.
    await hubJob("N", 13, [gw(1, 4), gw(5, 8), gw(9, 11), gw(12, 13)]);
    // The ninth buys a second AL600, as 3 + 3 + 3 does: South River ES design p.3 sizes its closet AL600s by amps and buys no AL175ULX for an ENGAGE hub (owner OK 2026-12-02).
    expect((await line("N", "AL600ULACMCB"))?.Qty).toBe("2");
    // No AL175ULX beside the closet's AL600s (South River ES calculator; East Rockaway "an individual 12VDC feed" for each GWE; owner OK 2026-12-02).
    expect(await line("N", "AL175ULX")).toBeUndefined();
  }, 240_000);
});
