import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-669, blind tests 01, 03 and 05: `job check` said ok while `job issue` warned (a blank floor plan Sheet, Devices
 * with no Typical, a reader run over its limit). One list of findings feeds both: job check fails on a fault and
 * lists a TBD or field verify the set prints on purpose, so it never passes what Issue warns of.
 */

let root = "";
const JOB = "K";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

describe("job check reads every warning job issue gives", { timeout: 240000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-kal669-check-"));
    await ok("job", "new", JOB, "--name", "Check Job");
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("fails a set whose floor plan Sheet is blank, naming it as Issue does", async () => {
    const issued = await ok("job", "issue", JOB);
    const blank = (issued.warnings as string[]).find((line) => /B01 is empty/.test(line));
    expect(blank).toBeDefined();
    const check = await ok("job", "check", JOB);
    expect(check.ok).toBe(false);
    expect(check.checks.issue.ok).toBe(false);
    expect(check.checks.issue.failing).toContain(blank);
  });

  it("lists every Issue warning, and passes a TBD the set prints on purpose", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,4");
    await ok("device", "set", JOB, "CR-1-01", "--typical", "TBD");
    const warnings = (await ok("job", "issue", JOB)).warnings as string[];
    const check = (await ok("job", "check", JOB)).checks.issue;
    const listed = [...(check.failing ?? []), ...(check.noted ?? [])];
    expect(listed.sort()).toEqual([...warnings].sort());
    const tbd = warnings.find((line) => /CR-1-01 on B01: Typical .*TBD/.test(line));
    expect(tbd).toBeDefined();
    expect(check.noted).toContain(tbd);
    expect(check.failing ?? []).not.toContain(tbd);
  });
});
