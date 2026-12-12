import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { DOOR_MERCURY_GATE } from "../src/document/typical-gen/presets/door-mercury-gate.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * ClickUp rebuild job 173 (City of Linden Municipal Garage, EDC's gate add-on, REV A 4-30-2026): a new MT11 at an
 * electrified pedestrian gate (gate and lock by the fencing contractor), composite cable to a new i-PRO Trove1 with
 * one MR52, and shielded RS-485 from the existing Trove's LP1502 to it.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-173-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

/** The gate job as build.sh makes it: the old Trove kept, the new one on its RS-485, the gate on A38. */
async function gateJob(name: string): Promise<string> {
  const job = `${name}/${name}.plt`;
  await ok("job", "new", name, "--name", name, "--systems", "Access Control");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "4,8", "--location", "Closet Area");
  await ok("panel", "set", job, "ACP-1-01", "--model", "MonitorCast");
  await ok("device", "status", job, "ACP-1-01", "existing");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "20,4", "--location", "Garage");
  return job;
}

describe("rebuild gap 173-1: a new subpanel enclosure on an Existing controller", () => {
  it("takes --controller naming an Existing ACP and builds the Trove1 with its MR52 on that bus", async () => {
    const job = await gateJob("Sub");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "22,2", "--typical", "A38");
    await ok("panel", "set", job, "ACP-1-02", "--model", "MonitorCast", "--controller", "ACP-1-01", "--enclosure", "MC-T1MK1F4SMC");
    const show = await ok("panel", "show", job, "ACP-1-02");
    expect(show.controller).toBe("ACP-1-01");
    expect(show.enclosure).toBe("MC-T1MK1F4SMC");
    expect(show.boards.map((board: any) => board.model)).toEqual(["MC-MR52"]);
    // Still no ACP as its own controller.
    const self = await run("panel", "set", job, "ACP-1-02", "--controller", "ACP-1-02");
    expect(self.ok).toBe(false);
  });
});

describe("rebuild gap 173-2: library A38, a pedestrian gate on a dry-relay panel", () => {
  it("keys the MT11, the GRI 4460A gate contact and the fencing contractor's lock, and no REX or exit device", () => {
    const a38 = builtinTypicalsLibrary().typicals.find((typical) => typical.id === "lib-door-a38")!;
    expect(a38.parts.map((part) => [part.maker, part.partNumber, part.byOthers])).toEqual([
      ["GRI", "4460A", false], ["Schlage", "MT11", false], ["", "", true], ["", "", true],
    ]);
    expect(DOOR_MERCURY_GATE.parts.some((part) => part.kind === "rex" || part.kind === "exitDevice")).toBe(false);
    expect(DOOR_MERCURY_GATE.cables.map((cable) => cable.code)).toEqual(["L1", "L3", "L4"]);
    expect((DOOR_MERCURY_GATE.context as { opening?: string }).opening).toBe("gate");
    expect(checkCircuit(DOOR_MERCURY_GATE).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(DOOR_MERCURY_GATE).drawing).toBeTruthy();
  });
});

describe("rebuild gap 173-3: the subpanel's RS-485 run, not a network drop", () => {
  it("runs G1 to its controller, takes no switch port and no Patching row", async () => {
    const job = await gateJob("Bus");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "22,2", "--typical", "A38");
    // The Panel field set straight, so this gap stands apart from 173-1.
    await ok("panel", "set", job, "ACP-1-02", "--model", "MonitorCast", "--enclosure", "MC-T1MK1F4SMC");
    await ok("device", "set", job, "ACP-1-02", "--panel", "ACP-1-01");
    await ok("device", "set", job, "ACP-1-02", "--cableLength", "250");
    const cable = rowsOf(await ok("schedule", "show", job, "cable")).find((row) => row["From"] === "ACP-1-02")!;
    expect([cable["Cable"], cable["To"], cable["Length"]]).toEqual(["G1", "ACP-1-01 (existing), field verify", "250 ft"]);
    expect(cable["Termination Location"]).toContain("ACP-1-01");
    const check = await ok("job", "check", job);
    expect(JSON.stringify(check)).not.toContain("Not landed");
    const patching = (await ok("schedule", "show", job, "patching")).rows;
    expect(JSON.stringify(patching)).not.toContain("ACP-1-02");
    const bom = rowsOf(await ok("schedule", "show", job, "bom"));
    const codes = bom.map((row) => row["Item"]);
    expect(codes).toContain("G1");
    expect(codes).not.toContain("A1");
  });
});
