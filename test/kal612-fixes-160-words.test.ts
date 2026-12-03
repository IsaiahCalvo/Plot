import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COMMANDS, runCommand } from "../src/agent/commands.ts";
import { STATUS_LEGEND, STATUS_WORDS } from "../src/document/device-status.ts";

/**
 * Blind test set 9 round 5 (KAL-612), fix 160 item 1: Plot is sold to any contractor, so the words it shows
 * name no contractor. Begich (job 03) gaps.md item 4: I5's title read "owner furnished, EDC installs" on the
 * BOM and its detail, and `block find`'s hint said "the EDC library has I41, I42".
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-160w-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("fix 160 item 1: no contractor's name in Plot's words", () => {
  it("an owner-furnished Device reads 'owner furnished, contractor installs' (OFCI) on the BOM", async () => {
    await ok("job", "new", "W", "--name", "W");
    await ok("job", "alarm", "W", "bosch");
    await ok("device", "add", "W", "--block", "MS", "--sheet", "B01", "--at", "5,5");
    await ok("device", "status", "W", "MS-1-01", "owner");
    const table = await ok("schedule", "show", "W", "bom");
    const words = JSON.stringify(table);
    expect(words).toContain("(owner furnished, contractor installs)");
    expect(words).not.toMatch(/\bEDC\b/);
    expect(STATUS_WORDS.owner).toBe("Owner furnished, contractor installs");
    expect(STATUS_LEGEND.owner).toBe("Owner furnished, contractor installs");
  }, 120_000);

  it("block find's hint for a library Typical names no contractor", async () => {
    const found = await ok("block", "find", "W", "fire alarm input");
    expect(JSON.stringify(found)).not.toMatch(/\bEDC\b/);
  }, 60_000);

  it("a missing Typical's refusal says 'the library'", async () => {
    const reply = await runCommand(root, ["block", "typical", "W", "MS", "--typical", "Q99"]);
    expect(reply.ok).toBe(false);
    expect(!reply.ok && reply.error).toContain("in this job or the library.");
  }, 60_000);

  it("no command's help names the contractor, past the two that name its own file kinds", () => {
    const named = COMMANDS.filter((command) => /\bEDC\b/.test(JSON.stringify(command, (_k, v) => (typeof v === "function" ? undefined : v))))
      .map((command) => JSON.stringify(command).match(/"usage":"plot ([a-z]+ [a-z]+)/)?.[1]);
    // --edc-visio reads that contractor's own Visio design PDFs, and the color symbol set is drawn from them.
    expect(named.sort()).toEqual(["device import", "job symbols"]);
  });
});
