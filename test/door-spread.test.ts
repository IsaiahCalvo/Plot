import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

/**
 * Davion gap 8: two readers typed with one door name, on opposite sides of
 * the building, merge into one door point and nothing says so. Issue warns.
 */
let root = "";
async function ok(...argv: string[]): Promise<unknown> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const spread = (doc: PlotDocument) => setWarnings(doc as never).filter((w) => w.kind === "doorSpread");

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-door-spread-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("hardware far apart that names one door", () => {
  it("warns when two readers typed with one door name sit far apart on a Sheet", async () => {
    const job = "Spread";
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--room", "105");
    await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "10,10");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "2,8", "--door", "Label Room 104");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "12,8", "--door", "Label Room 104");
    const found = spread(docOf(job));
    expect(found).toHaveLength(1);
    expect(setWarningText(found[0]!)).toMatch(/^CR-1-\d\d and CR-1-\d\d on B01 both name door Label Room 104 but sit (\d+ ft|far) apart, so Plot counts them as one door\. If they are two doors, give each its own number\.$/);
  });

  it("stays quiet for an in and an out reader beside one door", async () => {
    const job = "Pair";
    await ok("job", "new", job, "--name", job);
    await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--room", "105");
    await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "10,10");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "101");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6.4,8", "--door", "101");
    expect(spread(docOf(job))).toEqual([]);
  });
});
