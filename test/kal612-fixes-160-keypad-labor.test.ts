import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Blind test set 9 round 5 (KAL-612), fix 160 item 6. Begich MS (job 03) gap 1: the alarm keypads' "Keypad, upgrade"
 * line still counted per "reader". The hours stay the calculator's (C4, C5); only the unit names what it counts.
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-160k-")); setNightlyForRun(true); });
afterAll(() => { setNightlyForRun(null); rmSync(root, { recursive: true, force: true }); });

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("fix 160 item 6: an alarm keypad's labor lines count keypads", () => {
  it("prints 'Keypad, upgrade' and its type row per keypad, hours unchanged", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("job", "alarm", "K", "bosch");
    await ok("device", "add", "K", "--block", "KP", "--sheet", "B01", "--at", "7,7", "--at", "9,7");
    await ok("device", "status", "K", "KP-1-02", "replace");
    const labor = (await ok("labor", "show", "K")) as { lines: { rate: string; task: string; per: string; qty: number; hours: number }[] };
    const line = (rate: string) => labor.lines.find((one) => one.rate === rate);
    expect(line("ac.reader.upgrade")).toMatchObject({ task: "Keypad, upgrade", per: "keypad", qty: 1, hours: 0.75 });
    expect(line("ac.reader.new")).toMatchObject({ task: "Keypad, new", per: "keypad", qty: 1 });
    expect(line("ac.type.reader")).toMatchObject({ task: "Keypad type: alarm keypad", per: "keypad", qty: 2, hours: 0.5 });
  }, 120_000);
});
