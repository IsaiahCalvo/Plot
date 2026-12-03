import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 163 (blind test set 10 round 1: doors and openings). Job 01 is the fire station, job 02 the three-school
 * access retrofit, job 03 the intercom and access school. The bugs are in kal612-fixes-163-bugs.test.ts.
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await run("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f163-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

async function panelJob(job: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await run("panel", "set", job, "ACP-1-01", "--model", "MP1502");
}

describe("a Mercury door Typical names its reader (item 5, job 02: 21 readers TBD)", () => {
  it("buys a Schlage MT11 on A48, A52 and A59 doors, never TBD", async () => {
    await panelJob("RD");
    for (const [typical, x] of [["A48", 2], ["A52", 3], ["A59", 4]] as const) {
      await run("device", "add", "RD", "--block", "CR", "--sheet", "B01", "--at", `${x},3`, "--typical", typical);
    }
    const leads = (await cells("RD", "bom")).filter((row) => ["A48", "A52", "A59"].includes(row.Item ?? "") && (row.Description ?? "").startsWith(row.Item ?? "-"));
    expect(leads.map((row) => row.Item).sort()).toEqual(["A48", "A52", "A59"]);
    for (const row of leads) expect([row.Manufacturer, row["Part Number"]]).toEqual(["Schlage", "MT11"]);
  }, 240_000);
});
