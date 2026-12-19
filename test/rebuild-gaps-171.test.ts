import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { budgetTable } from "../src/document/panel-layout/draw-tables.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";

/** ClickUp rebuild job 171 (Hoboken Jackson St Pre-K: 8 Verkada reader doors, 21 wireless locks, priced two ways). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-171-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

/** One closet with 2 AC42 and 2 AC12 (EDC's calc), 8 reader doors and the hubs, each hub with its own locks round it. */
async function closet(job: string, hub: string, lock: string, hubs: number, locksPerHub: number) {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  for (const [i, model] of ["AC42", "AC42", "AC12", "AC12"].entries())
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", `${2 + i * 0.3},2`, "--model", model, "--closet", "MDF");
  // Reader doors right by the AC12s, so the nearest panel is the wrong one.
  for (const [i, x] of [3, 3.2, 3.4, 3.6, 3.8, 4, 4.2, 4.4].entries())
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "library:A8", "--at", `${x},2.5`, "--door", `EX${i + 1}`, "--closet", "MDF");
  for (let h = 0; h < hubs; h++) {
    const x = 5 + h * 2;
    await ok("device", "add", job, "--block", "GW", "--sheet", "B01", "--typical", hub, "--at", `${x},6`, "--closet", "MDF");
    for (let l = 0; l < locksPerHub; l++)
      await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--typical", lock, "--at", `${x + l * 0.1},7`, "--door", `${h + 1}0${l}`, "--closet", "MDF");
  }
  const panels = (await ok("panel", "list", job)).panels as { panel: string; model: string; doors: string[] }[];
  return { panels, findings: (await ok("panel", "list", job)).findings as unknown[] };
}

describe("rebuild gaps 171", () => {
  it("1: WH32 hubs fill the AC12s to 16 locks and the reader doors take the AC42s, never one controller with both", async () => {
    const { panels, findings } = await closet("A", "library:M16", "library:C4", 3, 6);
    const ac12 = panels.filter((p) => p.model === "AC12");
    const ac42 = panels.filter((p) => p.model === "AC42");
    expect(ac12.map((p) => p.doors.filter((d) => /^GW-/.test(d)).length).sort()).toEqual([1, 2]);
    expect(ac12.every((p) => p.doors.every((d) => /^GW-/.test(d)))).toBe(true);
    expect(ac42.flatMap((p) => p.doors).filter((d) => /^EX/.test(d))).toHaveLength(8);
    expect(ac42.every((p) => p.doors.every((d) => !/^GW-/.test(d)))).toBe(true);
    expect(findings).toEqual([]);
  }, 120_000);

  it("1: GWE hubs share the AC12s at four a controller, and stop at 16 locks", async () => {
    const { panels } = await closet("B", "library:M17", "library:C3", 8, 2);
    const ac12 = panels.filter((p) => p.model === "AC12");
    expect(ac12.map((p) => p.doors.length)).toEqual([4, 4]);
    expect(panels.filter((p) => p.model === "AC42").flatMap((p) => p.doors).every((d) => /^EX/.test(d))).toBe(true);
  }, 120_000);

  it("5: the BOM buys each bought wireless lock's batteries, AL54 by the 8 pack and Schlage LE by the box of 24", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    for (const x of [4, 5, 6]) await ok("device", "add", "V", "--block", "D", "--sheet", "B01", "--typical", "library:C4", "--at", `${x},5`);
    // Seven typed LE locks need 28 AA: two boxes. An owner-furnished LE comes with its own.
    for (const x of [4, 5, 6, 7, 8, 9, 10]) await ok("device", "add", "V", "--block", "D", "--sheet", "B01", "--typical", "library:C3", "--at", `${x},8`, "--lockModel", "LEBMS-GRW-P6-06-626");
    await ok("device", "add", "V", "--block", "D", "--sheet", "B01", "--typical", "library:C3", "--at", "11,8");
    const bom = rowsOf(await ok("schedule", "show", "V", "bom"));
    expect(bom.find((row) => row["Part Number"] === "L91SBP-8")?.Qty).toBe("3");
    expect(bom.find((row) => row["Part Number"] === "PC1500BKD")?.Qty).toBe("2");
    await ok("bom", "add", "V", "--description", "AA batteries", "--part", "PC1500BKD", "--qty", "5");
    const typed = rowsOf(await ok("schedule", "show", "V", "bom")).filter((row) => row["Part Number"] === "PC1500BKD");
    expect(typed.map((row) => row.Qty)).toEqual(["5"]);
  }, 120_000);
  it("6: an AC12 with WH32 hubs counts them on its Power Budget, and its page prints no lock notes", async () => {
    // Job "A" from the first test: 3 WH32 on the two AC12s, two of them chained on one port.
    const builds = panelJob(openJob(root, "A").document).builds.filter((b) => b.boards.some((x) => x.product.model === "AC12"));
    const two = builds.find((b) => b.landings.length === 2)!;
    const row = budgetTable(two).rows[0]!;
    expect(row[2]).toBe("2 hubs");
    expect(row[3]).toBe("Not published (hubs)");
    for (const build of builds) expect(panelNotes(build).join(" ")).not.toMatch(/Locks are wet|in series with the lock/);
    // The second WH32 takes its power down the chain (WH32 RS-485 Output, 36 VDC 550 mA), not from a supply Plot never buys.
    const chained = two.landings.flatMap((l) => terminationRows(l)).filter((r: any) => JSON.stringify(r).includes("chained"));
    expect(JSON.stringify(chained)).not.toMatch(/Separate 12 VDC supply/);
    expect(JSON.stringify(chained)).toMatch(/\+ \(chained\)/);
  }, 120_000);
  it("6: a GWE on an AC12 port reads as a hub on the Power Budget, not as other", async () => {
    // Job "B" from the second test: 4 GWE a controller; the first takes the port's power, the rest an AL175ULX each.
    const builds = panelJob(openJob(root, "B").document).builds.filter((b) => b.boards.some((x) => x.product.model === "AC12"));
    for (const build of builds) expect(budgetTable(build).rows[0]![2]).toBe("1 hub");
  }, 120_000);
});
