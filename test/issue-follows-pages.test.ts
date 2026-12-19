import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Hazlet walk K1 (Nov 9): a schedule that starts as a short table under another Sheet's schedules after a
 * revision went out, then grows onto a Sheet of its own, was listed in that revision on the Drawing List.
 */

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-issue-pages-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a schedule page made after a revision", () => {
  it("joins the newest revision, as risers and other pages Plot makes do (PR #356)", async () => {
    const JOB = "Clocks";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,8", "--at", "12,8", "--zone", "1");
    await ok("front", "revision", JOB, "--description", "Paging Layouts", "--date", "10/07/25", "--by", "EDC");
    const list = async () => ((await ok("front", "show", JOB)).drawingList.rows as { sheet: string; title: string; issued: string[] }[]);
    const before = await list();
    expect(before.every((row) => row.issued.length === 1)).toBe(true);
    // One clock: a short Clock Schedule, which may share a Sheet. Then enough to need a Sheet of its own.
    await ok("device", "add", JOB, "--block", "CL", "--sheet", "B01", "--at", "14,8");
    expect((await list()).map((row) => row.title)).not.toContain("Clock Schedule");
    let after = await list();
    for (let n = 0; n < 12 && !after.some((row) => row.title === "Clock Schedule"); n += 1) {
      await ok("device", "add", JOB, "--block", "CL", "--sheet", "B01", ...Array.from({ length: 10 }, (_, i) => ["--at", `${4 + i * 2},${9 + n}`]).flat());
      after = await list();
    }
    const clocks = after.filter((row) => /Clock/.test(row.title));
    expect(clocks.map((row) => row.title)).toContain("Clock Schedule");
    // A page Plot makes after a recorded revision goes out in it (Nov 12 rebuilds, PR #356); a Sheet added by hand still waits.
    for (const row of clocks) expect(row.issued, row.title).toEqual(["0"]);
    // What went out keeps its X: the plan and the paging schedule.
    for (const row of after.filter((one) => one.sheet === "B01" || /Paging Schedule/.test(one.title))) expect(row.issued, row.title).toEqual(["0"]);
    // Some 20 CLI commands, each saving the job: 2.7 s alone, past the 5 s default on a shard beside four walks (PR 912).
  }, 30_000);
});
