import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Hazlet's four plans are scans with no scale ever set, marked not to scale (hub, 2026-11-12): job check
 * still asked each for a bar scale. An NTS plan prints none on purpose, with a working scale or without.
 */

let root = "";
const JOB = "Nts Check";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-nts-check-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("scripts/demo/demo-aerial.png"), "--fit");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("job check on a plan that is not to scale", { timeout: 240000 }, () => {
  it("asks a plan with no scale for a bar scale, and stops asking once it is marked NTS", async () => {
    const missing = async () => JSON.stringify((await ok("job", "check", JOB)).plans ?? (await ok("job", "check", JOB)));
    expect(await missing()).toMatch(/bar scale/);
    await ok("sheet", "scale", JOB, "B01", "--nts");
    expect(await missing()).not.toMatch(/bar scale/);
  });
});
