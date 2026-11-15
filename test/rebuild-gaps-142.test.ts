import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 142 (Newmark School: Verkada and all-IP Nyquist paging). Gap 2: V33 and V34 in the AV library. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-142-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 142-1 and 142-3: an all-IP Nyquist job", () => {
  it("buys no head end amplifier, preamp or desk mic, and the PoE warning names the 600 W switch", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { poeChecks } = await import("../src/document/systems/poe-check.ts");
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "N", "--block", "PA", "--sheet", "B01", "--at", "5,5", "--typical", "V17");
    for (let k = 0; k < 32; k += 1) await ok("device", "add", "N", "--block", "SPK", "--sheet", "B01", "--at", `${6 + (k % 8)},${6 + Math.floor(k / 8)}`, "--typical", "V7");
    const bom = rowsOf(await ok("schedule", "show", "N", "bom")).map((row) => row["Part Number"]);
    expect(bom).not.toContain("NQ-A4060-G2");
    expect(bom).not.toContain("NQ-P0100");
    expect(bom).not.toContain("DDU250");
    expect(bom).toContain("NQ-SYSCTRL");
    await ok("closet", "land-all", "N");
    const said = poeChecks(readPlot(path.join(root, "N", "N.plt")).document as never).map((f) => f.text).join("\n");
    expect(said).toMatch(/416 W of PoE/);
    expect(said).toMatch(/plot gear set <job> "MDF" SW-MDF\S* --model JL809A/);
  }, 120_000);

  it("a job with one 70 V speaker still buys the head end's amplifier", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "M", "--block", "PA", "--sheet", "B01", "--at", "5,5", "--typical", "V17", "--zone", "Halls");
    await ok("device", "add", "M", "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--typical", "V7");
    await ok("device", "add", "M", "--block", "SPK", "--sheet", "B01", "--at", "9,8", "--typical", "V1", "--zone", "Halls");
    expect(rowsOf(await ok("schedule", "show", "M", "bom")).map((row) => row["Part Number"])).toContain("NQ-A4060-G2");
  }, 60_000);
});
