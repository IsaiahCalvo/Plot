import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { h01Tables } from "../src/document/panel-layout/schedules.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";

/**
 * Blind test set 5 job 02 round 6, South River ES wireless locks (KAL-612 fixes 82):
 * /mnt/project-files/blind-test-5/02-south-river-school-locks/plot-result-6/gaps.md. The closet's hub supply (the
 * AL600ULACMCB and BT126 the BOM buys and H01 places) shows where the closet's other gear shows: the wall layout's
 * Equipment to fit and Current (120 VAC), G01's Enclosure and Power Supply Board Schedules, and `gear list`. And the
 * AL175ULX row names only the hubs it feeds, as H01 does (it named the panel's first hub too).
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f82-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...a: string[]): Promise<any> => {
  const r = (await runCommand(root, a)) as any;
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
type BomRow = { devices: string[]; cells: Row };
const bomRows = async (job: string): Promise<BomRow[]> => (await run("schedule", "show", job, "bom")).groups.flatMap((g: { rows: BomRow[] }) => g.rows);
const line = async (job: string, part: string) => (await bomRows(job)).find((row) => row.cells["Part Number"] === part);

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

describe("the closet's hub supply shows with the closet's other gear (item 1)", () => {
  it("gear list and the wall layout list the AL600ULACMCB with its battery, its hubs and its 120 VAC", async () => {
    await hubJob("C", 6, [gw(1, 4), gw(5, 6)]);
    const { closets } = await run("gear", "list", "C", "MDF");
    const box = closets[0].boxes.find((b: Row) => b.model === "AL600ULACMCB");
    expect(box?.tag).toBe("Hub Supply in MDF");
    expect(box?.description).toMatch(/Wireless Lock Hubs.*Altronix BT126 12 V 7 Ah Battery/);
    expect(box?.amps).toBe(3.5);
    const wall = wallFieldPlan(openJob(root, "C").document as never).gear[0]!.wall.find((item) => item.partNumber === "AL600ULACMCB");
    // GW-1-02 to GW-1-04 past ACP-1-01's first hub, and GW-1-06, the lone one on ACP-1-02, which shares it.
    expect(wall?.lands.map((land) => land.tag)).toEqual(["GW-1-02", "GW-1-03", "GW-1-04", "GW-1-06"]);
  }, 180_000);

  it("G01's Enclosure and Power Supply Board Schedules give it a row, and H01's board grid matches", async () => {
    const document = openJob(root, "C").document as never;
    const tables = h01Tables(panelJob(document).builds, () => "M1");
    const supply = tables.find((table) => table.title === "Power Supply Board Schedule")!;
    const hub = supply.rows.find((row) => row[1] === "Hub Supply in MDF");
    // The kit the BOM buys: Schneider names the AL600ULXB board only with the ACM8CB on its own row (Columbia SEC-J07), and this row has none (owner OK 2026-12-02).
    expect(hub).toEqual(["MDF", "Hub Supply in MDF", "Hub Power in MDF", "Altronix AL600ULACMCB", "M1", "12", "No", "SW1 ON (12 VDC)", "Feeds 4 hubs, one on each output. Battery: Altronix BT126, 12 V 7 Ah"]);
    expect((supply as { cells?: { devices: string[][] } }).cells?.devices).toHaveLength(supply.rows.length);
    const grid = (await run("schedule", "show", "C", "board")).rows as { cells: Row }[];
    expect(grid.filter((row) => Object.values(row.cells).includes("Hub Supply in MDF"))).toHaveLength(1);
    expect(JSON.stringify(await run("page", "show", "C", "G01"))).toMatch(/Hub Power Enclosure/);
  }, 180_000);

  it("the BOM still buys one supply and one battery, not a second for the wall", async () => {
    expect((await line("C", "AL600ULACMCB"))?.cells.Qty).toBe("1");
    expect((await line("C", "BT126"))?.cells.Qty).toBe("1");
  }, 120_000);

  it("gear set refuses it with the way to change it", async () => {
    const reply = (await runCommand(root, ["gear", "set", "C", "MDF", "Hub Supply in MDF", "--model", "AL400ULX"])) as { ok: boolean; error?: string };
    expect(reply.ok).toBe(false);
    expect(reply.error).toMatch(/powers the wireless lock hubs past the first .* move a hub to another panel or closet/);
  }, 120_000);
});

describe("the AL175ULX row names the hubs it feeds (item 3)", () => {
  it("a lone hub past the first: 1 Block on the BOM, as H01 says 1 hub", async () => {
    await hubJob("L", 2, [gw(1, 2)]);
    const row = await line("L", "AL175ULX");
    expect(row?.cells.Qty).toBe("1");
    expect(row?.devices).toEqual(["GW-1-02"]);
    expect(row?.cells.Where).toBe("1 Block");
  }, 180_000);
});
