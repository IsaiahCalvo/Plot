import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 161 (Pinelands: a Verkada takeover of existing doors, reader swap only). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-161-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gap 161-1", () => {
  it("a takeover door buys its reader and license, not its REX, contact, box, cable or lock supply", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("closet", "add", "P", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "P", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--hardware", "Existing, reused (owner)");
    const bom = rowsOf(await ok("schedule", "show", "P", "bom"));
    const parts = bom.map((row) => row["Part Number"]);
    expect(parts).toContain("AD34");
    expect(parts.some((p) => /^LIC-AC/.test(p ?? ""))).toBe(true);
    for (const gone of ["DS160", "4460A", "AL600ULACM"]) expect(parts).not.toContain(gone);
    expect(bom.some((row) => row.Item === "L" || row.Item === "L1")).toBe(false);
  }, 90_000);
});
