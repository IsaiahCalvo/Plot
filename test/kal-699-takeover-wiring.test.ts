import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { REUSED_NOTE, MIXED_REUSE_NOTE } from "../src/document/note-refs.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob, type PanelHost } from "../src/document/panel-layout/index.ts";
import { powerBudget } from "../src/document/panel-layout/budget.ts";

/**
 * Mt Holly schools (KAL-699 gaps 2, 3, 9, 12, 13): a Trove takeover lands each door's old wiring on a new Verkada
 * controller. A takeover door's cables are existing on their own, door by door, with no length guess and no new-run
 * warning; its old motion REX stays on its own power; one Device's cable can be marked reused; general note 1 says so.
 */
let base = "";
let root = "";
const J = "T";
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const cableRows = async () => rowsOf(await ok("schedule", "show", J, "cable"));
const failing = async (): Promise<string[]> => {
  const r = await runCommand(root, ["job", "check", J]) as any;
  return Object.values(r.result?.checks ?? {}).flatMap((check: any) => check.failing ?? []);
};

beforeAll(async () => {
  base = mkdtempSync(path.join(tmpdir(), "plot-kal699-"));
  root = base;
  await ok("job", "new", J, "--name", "Takeover School", "--systems", "Access Control");
  await ok("sheet", "scale", J, "B01", "--scale", `1" = 40'-0"`);
  await ok("closet", "add", J, "--floor", "1", "--name", "Trove Room");
  await ok("closet", "spot", J, "Trove Room", "--sheet", "B01", "--at", "1.5,1.5");
  await ok("device", "add", J, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--model", "AC42", "--closet", "Trove Room");
  // CR-1-01 is a takeover door on the old wiring; CR-1-02, as far away, is a new door with new cable.
  await ok("device", "add", J, "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "30,20", "--hardware", "Existing, reused (owner)");
  await ok("device", "add", J, "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "30,19");
}, 120_000);
afterAll(() => rmSync(base, { recursive: true, force: true }));
const fresh = (): void => { root = mkdtempSync(path.join(tmpdir(), "plot-kal699-")); cpSync(base, root, { recursive: true }); };

describe("KAL-699 gap 2 and 3: a takeover door's wiring is existing, door by door", () => {
  it("prints its cables existing with no length, and asks nothing of them", async () => {
    fresh();
    const rows = await cableRows();
    const old = rows.filter((row) => row.From === "CR-1-01");
    const now = rows.filter((row) => row.From === "CR-1-02");
    expect(old.length).toBeGreaterThan(0);
    for (const row of old) {
      expect(row.Length).toBe("");
      expect(row.Pathway).toBe("Existing cable: not measured");
      expect(row["Cable Type"]).toMatch(/\(existing, reused\)$/);
    }
    expect(now.every((row) => /\d+ ft/.test(row.Length ?? ""))).toBe(true);
    const fails = await failing();
    expect(fails.some((text) => /CR-1-02/.test(text) && /stops at 250 ft/.test(text))).toBe(true);
    expect(fails.some((text) => /CR-1-01\b/.test(text))).toBe(false);
    expect(fails.some((text) => /print no length/.test(text))).toBe(false);
  }, 120_000);
});

describe("KAL-699 gap 9: a takeover door's old REX keeps its own power", () => {
  it("lands its power pair on the existing supply, not the board's AUX", async () => {
    fresh();
    const rows = await cableRows();
    const rex = (tag: string) => rows.find((row) => row.From === tag && /^L2/.test(row.Cable ?? ""))!;
    expect(rex("CR-1-01").Terminations).toMatch(/Red: Existing 12 VDC supply \+, Black: Existing 12 VDC supply −/);
    expect(rex("CR-1-01").Terminations).not.toMatch(/AUX/);
    expect(rex("CR-1-02").Terminations).toMatch(/AUX/);
    // The power budget feeds the new door's motion sensor alone (H01 read "7 REX" for seven takeover doors).
    const file = readdirSync(path.join(root, J)).find((name) => name.endsWith(".plt"))!;
    const { document } = readPlot(path.join(root, J, file));
    const loads = panelJob(document as unknown as PanelHost).builds.flatMap((build) => powerBudget(build)).flatMap((row) => row.loads);
    const doors = (kind: string) => new Set(loads.filter((load) => load.kind === kind).map((load) => load.door));
    expect(doors("reader").size).toBe(2);
    expect(doors("rex").size).toBe(1);
  }, 120_000);
});

describe("KAL-699 gap 12: one Device's cable marked reused", () => {
  it("turns a new controller's own network drop into existing cable, leaving a camera's A1 new", async () => {
    fresh();
    await ok("device", "add", J, "--block", "C", "--sheet", "B01", "--at", "10,10", "--cable", "A1");
    // The panel's drop is no typed cable: Plot gives each placed panel an A1 to its closet switch.
    const step = await ok("device", "status", J, "ACP-1-01", "new", "--reuse-cable");
    expect(step.changes.added).toContain("Cable Type A1X");
    const rows = await cableRows();
    const acp = rows.find((row) => row.From === "ACP-1-01")!;
    expect(acp.Cable).toBe("A1X");
    expect(acp.Length).toBe("");
    expect(acp["Cable Type"]).toMatch(/^Existing Cable Reused/);
    expect(rows.find((row) => row.From === "C-1-01")!.Cable).toBe("A1");
    const bom = rowsOf(await ok("schedule", "show", J, "bom"));
    // The camera's run alone is bought.
    expect(bom.find((row) => /^Ethernet, Data \(CAT 6\)/.test(row.Description ?? ""))!.Where).toMatch(/^1 run\b/);
    await ok("device", "set", J, "ACP-1-01", "--cable", "A1");
    expect((await cableRows()).find((row) => row.From === "ACP-1-01")!.Cable).toBe("A1");
    const r = await runCommand(root, ["device", "status", J, "C-1-01", "future", "--reuse-cable"]) as any;
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Use it with new, replace or relocate/);
  }, 120_000);
});

describe("KAL-699 gap 13: general note 1 follows reused wiring", () => {
  const note1 = async (): Promise<string> => (await ok("sheet", "notes", J, "B01", "--list")).notes[0].prints;
  it("says the old wiring stays when all of it is reused, and both when it is mixed", async () => {
    fresh();
    // A new door and the controller's new drop beside the takeover door: both.
    expect(await note1()).toBe(MIXED_REUSE_NOTE);
    await ok("device", "delete", J, "CR-1-02");
    await ok("device", "status", J, "ACP-1-01", "new", "--reuse-cable");
    expect(await note1()).toBe(REUSED_NOTE);
    await ok("device", "set", J, "CR-1-01", "--hardware", "Rim strike");
    await ok("device", "set", J, "ACP-1-01", "--cable", "A1");
    expect(await note1()).toMatch(/^Home run each cable/);
  }, 120_000);
});
