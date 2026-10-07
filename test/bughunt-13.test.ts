// Bughunt 13: a three-floor job and the Two-Story sample on the desk (docs/ui/build-v4/BUGHUNT-13.md).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { patchingRowsOf } from "../src/document/patching.ts";

let root = "";
const JOB = "Hunt";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} went through`);
  return reply.error;
}
const doc = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, "Pine Hill.plt"), "utf8"));

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh13-"));
  await ok("job", "new", JOB, "--name", "Pine Hill");
  await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor East", "--floor", "1");
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 13", { timeout: 120000 }, () => {
  it("warns when a note points at the Legend and the set has none", async () => {
    await ok("sheet", "notes", JOB, "B01", "--add", "See {sheet:legend} for symbols.");
    expect(setWarnings(doc() as never).filter((w) => w.kind === "noteRef")).toEqual([]);
    await ok("sheet", "delete", JOB, "A02");
    const words = setWarnings(doc() as never).filter((w) => w.kind === "noteRef").map(setWarningText);
    expect(words).toEqual([expect.stringMatching(/^Note \d+ on B01 points at the Legend, and the set has none\. It prints "the Legend" instead\.$/)]);
    await ok("undo", JOB);
  });

  it("leaves Location blank on the Patching Schedule when no room is set, not the Sheet number", async () => {
    await ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "2,2");
    const row = patchingRowsOf(doc() as never).find((item) => item.tag === "WAP-1-01")!;
    expect(row.location).not.toBe("B01");
    expect(row.sheet).toBe("B01");
  });

  it("places a plan again at the scale he gives, not the old one", async () => {
    const before = await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    const scale = '1/8" = 1\'-0"';
    expect(before.plan.drawingScale).not.toBe(scale);
    const after = await ok("sheet", "plan", JOB, "B02", "--file", PLAN, "--scale", scale, "--at", "-10,1");
    expect(after.plan.drawingScale).toBe(scale);
  });

  it("refuses a second match line on top of the partner Plot drew", async () => {
    await ok("matchline", "add", JOB, "--sheet", "B01", "--from", "20,1", "--to", "20,20", "--target", "B02");
    const lines = (await ok("matchline", "list", JOB)) as { sheet: string; from: number[]; to: number[] }[];
    const partner = lines.find((line) => line.sheet === "B02")!;
    const error = await refused("matchline", "add", JOB, "--sheet", "B02", "--from", partner.from.join(","), "--to", partner.to.join(","), "--target", "B01");
    expect(error).toMatch(/already has that match line to B01/);
    expect(((await ok("matchline", "list", JOB)) as unknown[]).length).toBe(2);
  });

  it("locks the Cable Schedule as it prints: a home run's length and Pathway are not out of date at once", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--room", "108");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,6", "--at", "12,8");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "12,8 12,14 4,14", "--to", "MDF");
    const page = ((await ok("page", "list", JOB)) as { pages?: unknown[] } & unknown[]);
    const list = (Array.isArray(page) ? page : (page as { pages: unknown[] }).pages) as { sheet: string; key: string | null }[];
    const cable = list.find((item) => item.key === "schedule:cable:1")!.sheet;
    await ok("page", "lock", JOB, cable);
    const compare = await ok("page", "compare", JOB, cable);
    expect(compare.outOfDate).toBe(false);
    expect(compare.changes).toEqual([]);
  });
});
