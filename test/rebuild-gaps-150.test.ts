import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 150 (Greenwich Twp: a Verkada forklift onto the owner's switches and old cable). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-150-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 150", () => {
  it("1, 2, 4, 5: the owner's switch names no model, injectors are a field check, a replaced camera reuses box and cable", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("closet", "add", "G", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "G", "MDF", "--network", "others");
    await ok("device", "add", "G", "--block", "CM42", "--sheet", "B01", "--at", "5,5", "--at", "7,5");
    await ok("device", "add", "G", "--block", "CH53-E", "--sheet", "B01", "--at", "9,5");
    await ok("device", "status", "G", "C-1-01", "C-1-02", "replace", "--reuse-cable");
    const list = await ok("device", "list", "G");
    expect(list.filter((d: any) => /^C-1-0[12]$/.test(d.device)).map((d: any) => d.cable)).toEqual(["A1X", "A1X"]);
    const bom = rowsOf(await ok("schedule", "show", "G", "bom"));
    const sw = bom.find((row) => /Network Switch/.test(row.Description ?? ""));
    expect(sw?.Description).toMatch(/owner's existing PoE switch \(by others\)/);
    expect(sw?.["Part Number"] ?? "").toMatch(/^(TBD|)$/);
    expect(sw?.Qty).toBe("1");
    // Only the new CH53-E's A1 is bought; the two replaced CM42 buy no junction box mount.
    expect(bom.find((row) => row.Item === "A1")?.Qty).toBe("1");
    expect(bom.filter((row) => /JBOX/.test(row["Part Number"] ?? "")).reduce((n, row) => n + Number(row.Qty), 0)).toBe(0);
    const injector = bom.find((row) => /^ACC-POE/.test(row["Part Number"] ?? ""));
    if (injector) expect(injector.Description).toMatch(/field verify/);
  }, 90_000);
});
