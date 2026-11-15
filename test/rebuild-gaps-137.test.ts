import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 137 (Guardian, Moonachie: Verkada doors, maglocks, yard gates). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-137-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const bomRows = async (job: string): Promise<string[]> => {
  const bom = await ok("schedule", "show", job, "bom");
  return bom.groups.flatMap((group: any) => group.rows.map((row: any) => Object.values(row.cells).join(" | ")));
};

describe("rebuild gap 137-2: the Typical's own by-others lock typed on the door is bought", () => {
  it("Securitron M62 on library B5 prints with no (by others)", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("device", "add", "G", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "B5");
    const before = (await bomRows("G")).find((row) => /M62/.test(row));
    expect(before).toMatch(/by others/);
    await ok("device", "set", "G", "CR-1-01", "--lockModel", "Securitron M62");
    const after = (await bomRows("G")).find((row) => /M62/.test(row));
    expect(after).toBeDefined();
    expect(after).not.toMatch(/by others/i);
  }, 60_000);
});

describe("rebuild gap 137-1: an exit reader lands on its door's panel", () => {
  it("a door whose panel has one port left moves with its exit reader to a panel with two", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { panelJob } = await import("../src/document/panel-layout/index.ts");
    await ok("job", "new", "X", "--name", "X");
    await ok("closet", "add", "X", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "X", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC42");
    await ok("device", "add", "X", "--block", "ACP", "--sheet", "B01", "--at", "30,5", "--model", "AC42");
    for (const [x, door] of [["6", "A"], ["6.5", "B"], ["7", "C"], ["7.5", "D"]] as const) await ok("device", "add", "X", "--block", "CR", "--sheet", "B01", "--at", `${x},8`, "--door", door);
    await ok("device", "add", "X", "--block", "CR", "--sheet", "B01", "--at", "7.5,8.3", "--door", "D", "--typical", "A13");
    const file = path.join(root, "X", "X.plt");
    const landings = panelJob(readPlot(file).document).builds.flatMap((build) => build.landings.map((landing) => ({ panel: build.panel.tag, door: landing.door.name })));
    const panelOf = (name: string) => landings.find((landing) => landing.door === name)?.panel;
    expect(panelOf("D Exit")).toBeDefined();
    expect(panelOf("D Exit")).toBe(panelOf("D"));
  }, 60_000);
});
