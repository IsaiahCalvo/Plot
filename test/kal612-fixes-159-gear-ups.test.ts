// KAL-612 fixes 159, item 2: `gear list` names the shelf UPS by the part G01 and the BOM print (LENSUPS1500a outside a
// paging closet: Drinq Linq i-PRO calculator 3.4 Bill of Materials C13, Hillsdale Verkada calculator 3.7 row 42; blind
// test set 2 job 04 round 4 gap 2: gear list said LENSUPS1500 where the BOM said LENSUPS1500a).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f159-ups-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("gear list's shelf UPS part (fixes 159)", () => {
  it("prints LENSUPS1500a for a camera closet's shelf UPS, the part the BOM buys", async () => {
    await ok("job", "new", "Lot", "--name", "Lot", "--systems", "Video Surveillance");
    await ok("closet", "add", "Lot", "--floor", "1", "--room", "101");
    await ok("closet", "wall", "Lot", "MDF", "--network", "edc");
    for (const at of ["17,8", "18,8", "19,8", "20,8", "21,8", "22,8"]) await ok("device", "add", "Lot", "--block", "CH52-E", "--sheet", "B01", "--at", at, "--closet", "MDF");
    const boxes = ((await ok("gear", "list", "Lot", "MDF")).closets as { boxes: { kind: string; model: string }[] }[])[0]!.boxes;
    const ups = boxes.find((b) => b.kind === "ups")!.model;
    const bom = (await ok("schedule", "show", "Lot", "bom")).groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows.map((r) => r.cells));
    expect(ups).toBe("LENSUPS1500a");
    expect(bom.find((row: Record<string, string>) => row.Item === "UPS-1")?.["Part Number"]).toBe(ups);
  }, 90_000);
});
