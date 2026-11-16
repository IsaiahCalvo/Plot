import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";

/** ClickUp rebuild job 166 (Red Bank Marine Park: EDC's SOW hangs one switch on a VPM-3). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-166v-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gap 166-3", () => {
  it("the VPM-3 is Middle Atlantic's 3-space vertical panel mount", () => {
    expect(GEAR.RACK3).toMatchObject({ maker: "Middle Atlantic", partNumber: "VPM-3", units: 3 });
  });

  it("a 3-space rack on a one-switch closet holds the switch and panel only, with no warning", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "M", "MDF", "--network", "edc", "--rack", "3");
    await ok("device", "add", "M", "--block", "CD43", "--sheet", "B01", ...Array.from({ length: 9 }, (_, k) => ["--at", `${2 + k},5`]).flat());
    const bom = rowsOf(await ok("schedule", "show", "M", "bom"));
    const parts = bom.map((row) => row["Part Number"]);
    expect(parts).toContain("VPM-3");
    expect(parts).not.toContain("VPM-4");
    expect(bom.some((row) => /UPS|PDU|Cable Manager/.test(`${row.Item} ${row.Description}`))).toBe(false);
    const check = await ok("job", "check", "M");
    expect(JSON.stringify(check)).not.toMatch(/Pick a bigger rack/);
  }, 90_000);
});
