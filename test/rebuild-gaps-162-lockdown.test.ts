import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { LOCKDOWN_INPUT_E3 } from "../src/document/typical-gen/presets/lockdown-input.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild job 162 (Nyack schools) gap 2: an outside lockdown contact on a Verkada controller's AUX input. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-162ld-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("rebuild gap 162-2: lockdown contact as a Verkada Scenario Trigger", () => {
  it("E3 passes the circuit checker, draws, and lands the relay's NO and C on AUX IN and GND", () => {
    expect(checkCircuit(LOCKDOWN_INPUT_E3).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(LOCKDOWN_INPUT_E3).drawing).toBeTruthy();
    const e2 = LOCKDOWN_INPUT_E3.cables.find((c) => c.id === "E2")!;
    expect(e2.conductors.map((k) => k.to.map((to) => `${to.part}.${to.terminal}`).sort().join(" "))).toEqual(["ACU.AUX IN LDR.NO", "ACU.GND LDR.C"]);
    expect(LOCKDOWN_INPUT_E3.notes!.paragraphs.join(" ")).toMatch(/Scenario Trigger/);
  });

  it("library E3 buys nothing of its own: the relay is the lockdown installer's", () => {
    const e3 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-e3")!;
    expect(e3.parts.every((p) => p.byOthers)).toBe(true);
  });

  it("an E3 point lands on the AC42's AUX input and takes no door port and no door license", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { panelJob } = await import("../src/document/panel-layout/index.ts");
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "N", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC42");
    await ok("device", "add", "N", "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "A", "--typical", "A6");
    await ok("device", "add", "N", "--block", "DC", "--sheet", "B01", "--at", "8,8", "--door", "Lockdown", "--typical", "library:E3");
    const build = panelJob(readPlot(path.join(root, "N", "N.plt")).document).builds[0]!;
    const inputs = build.landings.filter((landing) => landing.input);
    expect(inputs.map((landing) => landing.door.name)).toEqual(["Lockdown"]);
    expect(build.landings.filter((landing) => !landing.input).map((landing) => landing.door.name)).toEqual(["A"]);
    const bom = await ok("schedule", "show", "N", "bom");
    const rows: string[] = bom.groups.flatMap((group: any) => group.rows.map((row: any) => Object.values(row.cells).join(" | ")));
    expect(rows.find((row) => /LIC-AC/.test(row))).toMatch(/\|\s*1\s*\|/);
  }, 90_000);
});
