import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob, powerBudget } from "../src/document/panel-layout/index.ts";

/**
 * Blind test set 5 job 02 round 2, South River ES wireless locks (KAL-612 fixes 73):
 * /mnt/project-files/blind-test-5/02-south-river-school-locks/plot-result-2/gaps.md. ENGAGE hubs past the first on the
 * closet's AL600ULACMCB read so on H01 and in their terminations, a lone one keeps its AL175ULX, and the supplies get hours;
 * `gateway place` plans a PIM at 150 ft; AD-400 locks buy AA batteries; hubs stay on their panels unless named; a hub
 * in its controller's closet reads so; and an RFI naming a switch's PoE makes its guessed budget a note.
 */

type Row = Record<string, string>;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f73-"));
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
const qty = async (job: string, part: string) => (await bom(job)).find((row) => row["Part Number"] === part)?.Qty;
const labor = (job: string, rate: string) => laborEstimate(openJob(root, job).document).lines.filter((one) => one.rate === rate);

/** An AC12 in the MDF and `hubs` Verkada hubs (M18 PIM, or M17 ENGAGE) out in the corridor, at 1" = 40'-0". */
async function hubJob(job: string, hubs: number, gw = "M18"): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", '1" = 40\'-0"');
  await run("block", "typical", job, "GW", "--typical", gw);
  await run("block", "typical", job, "CR", "--typical", "C1");
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "2,5");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--model", "AC12", "--location", "MDF");
  for (let i = 0; i < hubs; i += 1) await run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${8 + 5 * i},5`, "--location", `Corridor by Rm ${10 + i}`);
}

describe("hub supplies (item 1)", () => {
  it("three ENGAGE hubs past the first share one AL600ULACMCB in the closet, and H01 and their terminations say so", async () => {
    await hubJob("S", 4, "M17");
    expect(await qty("S", "AL600ULACMCB")).toBe("1");
    expect(await qty("S", "AL175ULX")).toBeUndefined();
    const doc = openJob(root, "S").document;
    const rows = powerBudget(panelJob(doc as never).builds[0]!);
    const closet = rows.find((row) => row.product === "Altronix AL600ULACMCB");
    expect(closet?.supply).toMatch(/^Hub Supply in MDF/);
    expect(closet?.loads.length).toBe(3);
    expect(rows.some((row) => row.product === "Altronix AL175ULX")).toBe(false);
    // Their 12 VDC lands on the supply the BOM buys, not on an AL175ULX nobody buys.
    const legs = rowsOf(await run("schedule", "show", "S", "cable")).filter((row) => /^GW-1-0[234]$/.test(row.From ?? ""));
    expect(legs).toHaveLength(3);
    for (const row of legs) {
      expect(row.Terminations).toContain("AL600ULACMCB 12 VDC supply");
      expect(row.Terminations).not.toContain("AL175ULX");
    }
    // Its hours ride on the closet's row, as EDC prices its closet AL600s.
    expect(labor("S", "ac.gateway.supply")).toEqual([]);
    expect(labor("S", "ac.closet")[0]?.qty).toBe(1);
  }, 120_000);

  it("PIM hubs past the first share the closet's AL600, and take no hours of their own", async () => {
    await hubJob("M", 3);
    // The two share the closet's AL600, as South River ES feeds its PIMs (design p.1, p.2; owner OK 2026-12-02).
    expect(await qty("M", "AL175ULX")).toBeUndefined();
    // Its hours ride on the closet row, as EDC prices its closet AL600s (South River ES C25; owner OK 2026-12-02).
    expect(labor("M", "ac.gateway.supply").reduce((sum, one) => sum + one.qty, 0)).toBe(0);
  }, 120_000);

  it("a lone hub past the first keeps its AL175ULX by it, and it takes no hours", async () => {
    await hubJob("L", 2);
    expect(await qty("L", "AL175ULX")).toBe("1");
    expect(await qty("L", "AL600ULACMCB")).toBeUndefined();
    const lines = labor("L", "ac.gateway.supply");
    // No hours for a supply by a hub: New Hanover's calculators buy Murrayville's 3 and price none (owner OK 2026-12-02).
    expect(lines.map((one) => [one.qty, one.hoursEach])).toEqual([]);
    expect(lines.flatMap((one) => one.devices)).not.toContain("GW-1-02");
  }, 120_000);
});

describe("gateway place plans a PIM at 150 ft (item 2)", () => {
  it("splits locks 190 ft either side of the middle one onto two hubs, and the circle stays 200 ft", async () => {
    await run("job", "new", "P", "--name", "P");
    await run("sheet", "scale", "P", "B01", "--scale", '1" = 40\'-0"');
    await run("block", "typical", "P", "GW", "--typical", "M18");
    await run("block", "typical", "P", "CR", "--typical", "C1");
    // 18.33 ft a Viewport inch: 10.37 in is 190 ft.
    for (const x of [5, 15.37, 25.74]) await run("device", "add", "P", "--block", "CR", "--sheet", "B01", "--at", `${x},7`);
    const planned = await run("gateway", "place", "P", "--dry-run");
    expect(planned.gateways).toHaveLength(2);
    expect(planned.gateways.flatMap((one: { locks: string[] }) => one.locks).sort()).toEqual(["CR-1-01", "CR-1-02", "CR-1-03"]);
    await run("gateway", "place", "P");
    expect((await run("device", "range", "P", "GW-1-01")).coverage.reachFt).toBe(200);
  }, 120_000);
});

describe("AA batteries for AD-400 locks (item 3)", () => {
  it("buys 4 AA a lock in boxes of 24 for new AD-400s", async () => {
    await run("job", "new", "A", "--name", "A");
    await run("block", "typical", "A", "CR", "--typical", "C1");
    for (let i = 0; i < 7; i += 1) await run("device", "add", "A", "--block", "CR", "--sheet", "B01", "--at", `${3 + i},7`);
    expect(await qty("A", "PC1500BKD")).toBe("2");
    expect((await bom("A")).some((row) => row["Part Number"] === "Clamps")).toBe(false);
  }, 120_000);
});

describe("hubs stay on their panels unless named (item 4)", () => {
  const panelsOf = async (job: string): Promise<Map<string, string>> => {
    const list = await run("panel", "list", job);
    return new Map(list.panels.flatMap((panel: { panel: string; doors: string[] }) => panel.doors.map((door) => [door, panel.panel] as const)));
  };
  it("adding two controllers moves no hub, and assigning two hubs moves no other", async () => {
    await hubJob("K", 6);
    const first = await panelsOf("K");
    expect([...first.values()].every((panel) => panel === "ACP-1-01")).toBe(true);
    const added = await run("device", "add", "K", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5.4", "--at", "2.2,5.8", "--location", "MDF", "--model", "AC12");
    expect(added.doorsMoved).toBeUndefined();
    expect(await panelsOf("K")).toEqual(first);
    const assigned = await run("panel", "assign", "K", "GW-1-05", "GW-1-06", "--panel", "ACP-1-03");
    expect(assigned.doorsMoved).toBeUndefined();
    const after = await panelsOf("K");
    expect(after.get("GW-1-05")).toBe("ACP-1-03");
    expect(after.get("GW-1-06")).toBe("ACP-1-03");
    for (const hub of ["GW-1-01", "GW-1-02", "GW-1-03", "GW-1-04"]) expect(after.get(hub)).toBe("ACP-1-01");
  }, 180_000);
});

describe("a hub in its controller's closet (item 5)", () => {
  it("reads in the closet with the controller, not at the door", async () => {
    await hubJob("C", 0);
    await run("device", "add", "C", "--block", "GW", "--sheet", "B01", "--at", "2.4,4.6", "--location", "MDF");
    const rows = rowsOf(await run("schedule", "show", "C", "cable")).filter((row) => row.From === "GW-1-01");
    expect(rows.length).toBe(2);
    for (const row of rows) expect(row.Pathway).toBe("Estimate: in the closet with the controller");
  }, 120_000);
});

describe("an RFI naming a switch's PoE (item 6)", () => {
  it("turns the guessed budget's warning into a note that passes job check", async () => {
    await run("job", "new", "W", "--name", "W");
    await run("sheet", "scale", "W", "B01", "--scale", '1" = 40\'-0"');
    await run("closet", "add", "W", "--floor", "1", "--name", "MDF");
    await run("closet", "spot", "W", "MDF", "--sheet", "B01", "--at", "2,5");
    await run("closet", "wall", "W", "MDF", "--network", "others");
    await run("device", "add", "W", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--at", "2.2,5.4", "--at", "2.2,5.8", "--location", "MDF", "--model", "AC12");
    await run("closet", "land-all", "W");
    const poe = (issue: { failing?: string[]; noted?: string[] }, key: "failing" | "noted") => (issue[key] ?? []).filter((text) => /^PoE: Switch SW-MDF/.test(text));
    const before = (await run("job", "check", "W")).checks.issue;
    expect(poe(before, "failing")).toHaveLength(1);
    await run("front", "rfi", "W", "--description", "Owner's IT: confirm the PoE budget of the switch in the MDF for three AC12s.");
    const after = (await run("job", "check", "W")).checks.issue;
    expect(poe(after, "failing")).toEqual([]);
    expect(poe(after, "noted")).toEqual([expect.stringContaining("The Pending RFI Log asks for its real budget.")]);
  }, 120_000);
});
