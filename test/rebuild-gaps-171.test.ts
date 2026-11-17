import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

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
});
