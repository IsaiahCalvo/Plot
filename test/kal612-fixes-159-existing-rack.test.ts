// KAL-612 fixes 159, item 2: the owner's existing rack is no Bill of Materials line (Eastern Regional HS's calculator buys
// MA-EWR-10-17SD 0 in the school's own rack; Battery Parking Garage, blind test set 6 job 01 round 2 bug 6). A new rack by
// others still lists, and G01 still names the existing one.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f159-xrack-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function bom(job: string): Promise<Record<string, string>[]> {
  const table = await ok("schedule", "show", job, "bom");
  return table.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
}

describe("the owner's existing rack on the BOM (fixes 159)", () => {
  it("prints no rack row for --rack existing, keeps the box on the wall, and lists a new rack by others", async () => {
    await ok("job", "new", "X", "--name", "X");
    await ok("closet", "add", "X", "--floor", "1", "--name", "MDF");
    for (const x of [3, 4, 5, 6, 7, 8]) await ok("device", "add", "X", "--block", "C", "--sheet", "B01", "--at", `${x},6`);
    await ok("closet", "wall", "X", "MDF", "--network", "edc", "--rack", "existing");
    expect((await bom("X")).some((row) => /Existing Rack/.test(row.Description ?? "") || /^RACK-/.test(row.Item ?? ""))).toBe(false);
    const boxes = (await ok("gear", "list", "X", "MDF")).closets[0].boxes as { tag: string; description: string }[];
    expect(boxes.find((box) => /^RACK-/.test(box.tag))!.description).toBe("Existing Rack (by others)");
    // A rack he types on that box is a real part again: it lists.
    await ok("gear", "set", "X", "MDF", "RACK-1-01", "--model", "EWR-10-17SD");
    expect((await bom("X")).some((row) => row["Part Number"] === "EWR-10-17SD")).toBe(true);
    // A new closet the owner furnishes still lists "Rack (by others)" (fixes 124 item 1).
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "N", "MDF", "--network", "others");
    await ok("job", "furnish", "N", "owner");
    for (const x of [5, 6, 7]) await ok("device", "add", "N", "--block", "Verkada CD43", "--sheet", "B01", "--at", `${x},5`);
    expect((await bom("N")).filter((row) => /^RACK-/.test(row.Item ?? "")).map((row) => row.Description)).toEqual(["Rack (by others)"]);
  }, 180_000);
});
