import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** Paterson, hub job 164 gap 4: EDC buys ACC-INT-COND-2, the surface conduit mount, for its TD53 on surface conduit. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-cond-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const qty = (bom: Record<string, string>[], part: string) => bom.filter((row) => row["Part Number"] === part).reduce((n, row) => n + Number(row.Qty), 0);

describe("rebuild gap 164-4: the TD53 surface conduit mount", () => {
  it("a TD53 whose Surface says conduit buys one ACC-INT-COND-2; one that doesn't buys none", async () => {
    await ok("job", "new", "T", "--name", "T");
    await ok("closet", "add", "T", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "T", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A9", "--surface", "Surface conduit on brick");
    await ok("device", "add", "T", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "library:A9");
    const bom = rowsOf(await ok("schedule", "show", "T", "bom"));
    expect(qty(bom, "TD53")).toBe(2);
    expect(qty(bom, "ACC-INT-COND-2")).toBe(1);
  }, 90_000);

  it("a typed Other Items line stands in for it", async () => {
    await ok("bom", "add", "T", "--part", "ACC-INT-COND-2", "--qty", "1", "--maker", "Verkada", "--description", "Surface Conduit Mount");
    const bom = rowsOf(await ok("schedule", "show", "T", "bom"));
    expect(qty(bom, "ACC-INT-COND-2")).toBe(1);
  }, 90_000);
});
