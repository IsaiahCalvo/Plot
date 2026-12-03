import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-612 set 10 fixes 164: cameras, paging and owner gear (blind test 10, jobs 01 and 03).
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} was taken`);
  return reply.error;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f164-"));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a short Camera Schedule says where it prints", () => {
  // Job 01: seven i-PRO cameras; the Camera Schedule rode G01 under the Enclosure Schedule, and
  // `schedule sheets <job> camera-grid` replied `changed: false` with no word, so it read as never printing.
  it("names the Sheet it rides when a put-in changes nothing", async () => {
    await ok("job", "new", "Cams", "--name", "Cams");
    for (const x of [4, 8, 12]) await ok("device", "add", "Cams", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", `${x},5`);
    const said = await ok("schedule", "sheets", "Cams", "camera-grid");
    expect(said.changed).toBe(false);
    expect(said.sheets).toEqual(["G01"]);
    expect(said.note).toMatch(/^The Camera Schedule is in the set already: it prints on G01/);
    expect(said.note).toMatch(/--own-sheet/);
    const listed = (await ok("schedule", "list", "Cams")).find((one: any) => one.schedule === "camera-grid");
    expect(listed.sheets).toEqual(["G01"]);
  });
});
