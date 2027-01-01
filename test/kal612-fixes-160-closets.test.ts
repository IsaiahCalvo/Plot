import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Blind test set 9 round 5 (KAL-612), fix 160 item 5. Anchorage (job 04) item 1: the BOM's Total row said the add
 * alternates were "listed below", but their groups print above it. Item 2: the one TR4, in Warehouse Purchasing, read
 * "TR4 (101C)" in job check and "TR4" in the Cable Schedule's backbone rows, beside "TR2 (122), Warehouse Purchasing".
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-160c-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("fix 160 item 5: the BOM Total's words and a lone closet's building", () => {
  it("the Total row points up to the add alternates, which print above it", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "7,5", "--at", "9,5");
    await ok("device", "set", "A", "C-1-03", "--alternate", "1");
    const bom = await ok("schedule", "show", "A", "bom");
    // #705 added the plotted-device count (#843).
    expect(bom.total.at(-1)).toBe("New work only. The plans and Legend also show 1 in add alternates, listed above. Plotted: 3 field devices + 0 head-end controllers = 3 devices.");
    expect(bom.groups.map((group: any) => group.heading)).toContain("Add Alternate 1 Blocks");
  }, 120_000);

  it("names every backbone end's building once any closet name repeats across buildings", async () => {
    for (const building of ["Main", "Warehouse Purchasing"]) {
      for (const name of ["TR1", "TR2"]) await ok("closet", "add", "A", "--floor", "1", "--name", name, "--room", "1", "--building", building);
    }
    await ok("closet", "add", "A", "--floor", "1", "--name", "TR4", "--room", "101C", "--building", "Warehouse Purchasing");
    await ok("riser", "backbone", "edit", "A", "--from", "TR4, Warehouse Purchasing", "--cables", "N3");
    const cable = await ok("schedule", "show", "A", "cable");
    const froms = cable.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells.From));
    expect(froms).toContain("TR4, Warehouse Purchasing");
    expect(froms.filter((from: string) => /^TR\d$/.test(from))).toEqual([]);
  }, 120_000);
});
