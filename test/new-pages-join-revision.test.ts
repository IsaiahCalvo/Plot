import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * A schedule or detail page Plot adds by itself after a recorded revision goes
 * out in that revision (Nov 12 rebuilds): a Typical set after revision 0 added a
 * detail Sheet with no X on the Drawing List, and nothing said so. A Sheet added
 * by hand still waits to be put in.
 */

let root = "";
const JOB = "Late pages";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const issued = async () => (await ok("front", "show", JOB)).issues[0].sheets as string[];
const sheets = async () => ((await ok("sheet", "list", JOB)) as { sheet: string; kind: string }[]);

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-late-pages-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("front", "revision", JOB, "--number", "0", "--description", "Issued for Submittal");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("pages Plot adds after a revision", { timeout: 120000 }, () => {
  it("puts the new schedule and detail Sheets in the newest revision", async () => {
    const before = await issued();
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    const made = (await sheets()).map((sheet) => sheet.sheet).filter((sheet) => !before.includes(sheet));
    expect(made.length).toBeGreaterThan(1);
    expect(await issued()).toEqual(expect.arrayContaining(made));
  });

  it("leaves a Sheet added by hand out until it is put in", async () => {
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Site Plan");
    const list = (await sheets()).map((sheet) => sheet.sheet);
    const mine = list.find((sheet) => sheet !== "B01" && sheet.startsWith("B"));
    expect(mine).toBeDefined();
    expect(await issued()).not.toContain(mine);
  });
});
