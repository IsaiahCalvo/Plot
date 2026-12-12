import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 165 (Arbor Terrace: an existing multi-sensor moved down the hall on its old cable), gap 3. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-165-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gap 165-3", () => {
  it("a relocated camera can keep its old cable, and the BOM says it is moved on it, not on new cable", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "7,5");
    await ok("device", "status", "A", "C-1-01", "relocate", "--to", "6,6", "--reuse-cable");
    await ok("device", "status", "A", "C-1-02", "relocate", "--to", "8,6");
    const list = await ok("device", "list", "A");
    expect(list.find((d: any) => d.device === "C-1-01").cable).toBe("A1X");
    const bom = rowsOf(await ok("schedule", "show", "A", "bom"));
    const moves = bom.filter((row) => /^Existing .*: move/.test(row.Description ?? ""));
    expect(moves.map((row) => [row.Description, row.Qty])).toEqual([
      ["Existing Cameras: move and reuse the old cable (pull back or extend)", "1"],
      ["Existing Cameras: move and run new cable", "1"],
    ]);
    // Only C-1-02's new cable is bought.
    expect(bom.find((row) => row.Item === "A1")?.Qty).toBe("1");
    const refused = await runCommand(root, ["device", "status", "A", "C-1-02", "remove", "--reuse-cable"]) as any;
    expect(refused.ok).toBe(false);
  }, 90_000);
});
