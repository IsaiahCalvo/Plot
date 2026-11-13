import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/**
 * Hub, job 35: `plot schedule sheets <job> stations --own-sheet` replied ok and changed nothing, with no word why
 * (the job's K01 Intercom Schedule is `av`; it has no Station Schedule). The reply now says where the schedule
 * prints, what shares its Sheet, and what the set does print when the one named is not in it.
 */

const JOB = "Sample School";
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-sched-says-"));
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  mkdirSync(path.join(root, JOB));
  saveNewPlot({ document: doc, path: path.join(root, JOB, `${JOB}.plt`) });
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("plot schedule sheets --own-sheet and --share say what they found", () => {
  it("names the Sheet a schedule got, and says so when it had it already", async () => {
    const first = await ok("schedule", "sheets", JOB, "access", "--own-sheet");
    expect(first.changed).toBe(true);
    expect(first.sheets).toEqual(["I01"]);
    expect(first.sharesWith).toEqual([]);
    expect(first.note).toBeUndefined();
    const again = await ok("schedule", "sheets", JOB, "access", "--own-sheet");
    expect(again.changed).toBe(false);
    expect(again.note).toMatch(/already has I01 to itself/);
  });

  it("says a schedule with no rows is not in the set, and lists what is", async () => {
    const said = await ok("schedule", "sheets", JOB, "stations", "--own-sheet");
    expect(said.sheets).toEqual([]);
    expect(said.note).toMatch(/Station Schedule is not in the set/);
    expect(said.note).toMatch(/In the set now: .*cable \(/);
  });
});
