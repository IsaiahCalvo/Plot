import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 143 (Daybright Financial: Verkada TD53 maglock doors, an AL54 wireless lock). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-143-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 143-2 to 143-4", () => {
  it("warns on an AC12 nothing lands on, names A17's push button, and leads no warning with an empty panel name", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { issueWarnings } = await import("../src/agent/issue-warnings.ts");
    await ok("job", "new", "D", "--name", "D");
    await ok("closet", "add", "D", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "D", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC12");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "C4");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--at", "12,5", "--typical", "A17");
    const warned = issueWarnings(readPlot(path.join(root, "D", "D.plt")).document as never);
    expect(warned.some((w) => w.startsWith("No gateway: D-1-01"))).toBe(true);
    expect(warned.some((w) => w.startsWith(":"))).toBe(false);
    expect(warned.some((w) => /^ACP-1-01: Nothing lands on this AC12/.test(w))).toBe(true);
    const bom = rowsOf(await ok("schedule", "show", "D", "bom"));
    expect(bom.filter((row) => /^Request-to-exit Push Button/.test(row.Description ?? "")).map((row) => [row.Manufacturer, row["Part Number"]])).toEqual([["Alarm Controls", "TS-14"]]);
  }, 90_000);
});
