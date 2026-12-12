import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { cableLengthProblem, typedCableFeet } from "../src/document/device.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";

let root = "";
const JOB = "Pole";
async function run(...argv: string[]): Promise<{ ok: boolean; error?: string; result?: unknown }> {
  return runCommand(root, argv) as never;
}
async function ok(...argv: string[]): Promise<unknown> {
  const reply = await run(...argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
const lengthOf = (name: string): string[] => cableRunsOf(docOf() as never).filter((row) => row.device === name || JSON.stringify(row).includes(name)).map((row) => `${row.length}|${row.pathway}`);

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-typed-length-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a cable length typed by hand on a Sheet with no scale", () => {
  it("reads feet and refuses anything else", () => {
    expect(typedCableFeet("85")).toBe(85);
    expect(typedCableFeet("85 ft")).toBe(85);
    expect(typedCableFeet("85'")).toBe(85);
    expect(typedCableFeet("")).toBeNull();
    expect(typedCableFeet("long")).toBeNull();
    expect(cableLengthProblem("")).toBeNull();
    expect(cableLengthProblem("long")).toContain("feet");
  });

  it("prints on the Cable Schedule, and blank lets Plot measure again", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,12");
    expect(lengthOf("C-1-01").every((row) => row.startsWith("|"))).toBe(true);
    await ok("device", "set", JOB, "C-1-01", "--cableLength", "85 ft");
    expect(lengthOf("C-1-01")).toContain("85 ft|Typed length");
    expect(issueWarnings(docOf()).some((line) => /print no length/.test(line))).toBe(false);
    expect((await run("device", "set", JOB, "C-1-01", "--cableLength", "long")).ok).toBe(false);
    await ok("device", "set", JOB, "C-1-01", "--cableLength", "");
    expect(lengthOf("C-1-01")).not.toContain("85 ft|Typed length");
  });
});
