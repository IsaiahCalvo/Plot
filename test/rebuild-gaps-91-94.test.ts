import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild jobs 91 and 94 (Verkada door add-ons): the AL175ULX lock supply is bought alone. */
describe("rebuild gaps 91-3, 94-2", () => {
  it("a lock supply retyped AL175ULX keeps none of the AL600's BT126 batteries", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g9194-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "P", "--name", "P");
    await run("closet", "add", "P", "--floor", "1", "--name", "IDF");
    await run("typical", "new", "P", "--kind", "door", "--from-library", "A29");
    await run("block", "add", "P", "--name", "IC", "--figure", "intercom", "--typical", "A29");
    await run("device", "add", "P", "--block", "IC", "--closet", "IDF");
    const qty = async (part: string): Promise<number> => {
      const bom = await run("schedule", "show", "P", "bom");
      return bom.groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows).filter((row: { cells: Record<string, string> }) => row.cells["Part Number"] === part).reduce((sum: number, row: { cells: Record<string, string> }) => sum + Number(row.cells.Qty), 0);
    };
    expect(await qty("BT126")).toBe(2);
    const gear = await run("gear", "list", "P", "IDF");
    const lps = JSON.stringify(gear).match(/"(LPS[^"]*)"/)?.[1] ?? "LPS-1";
    await run("gear", "set", "P", "IDF", lps, "--model", "AL175ULX");
    expect(await qty("AL175ULX")).toBe(1);
    expect(await qty("BT126")).toBe(0);
  }, 90_000);
});
