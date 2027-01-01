import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 147 (Union Catholic HS: Verkada doors the locksmith electrifies). Gap 5: rebuild-gaps-140. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-147-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 147-1 and 147-2", () => {
  it("Lock Power at door answers the drop check, and Hardware by others takes the EPT-10 off the BOM", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { lockDropChecks } = await import("../src/document/systems/lock-drop-check.ts");
    await ok("job", "new", "U", "--name", "U");
    await ok("closet", "add", "U", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "U", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "A28", "--cableLength", "465", "--exitSupply", "Off");
    const file = path.join(root, "U", "U.plt");
    expect(lockDropChecks(readPlot(file).document as never)).toHaveLength(1);
    await ok("device", "set", "U", "CR-1-01", "--lockPower", "at door");
    expect(lockDropChecks(readPlot(file).document as never)).toEqual([]);
    const ept = async () => rowsOf(await ok("schedule", "show", "U", "bom")).some((row) => row["Part Number"] === "EPT-10");
    expect(await ept()).toBe(true);
    await ok("device", "set", "U", "CR-1-01", "--hardware", "By others (locksmith)");
    expect(await ept()).toBe(false);
    // The reader is still EDC's.
    expect(rowsOf(await ok("schedule", "show", "U", "bom")).some((row) => row["Part Number"] === "AD34")).toBe(true);
  }, 90_000);
});
