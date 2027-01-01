import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, expect } from "vitest";
import { runCommand, type CommandReply } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";

/**
 * The shared setup for the command-line tests of the first v4 wave
 * (test/agent-cli-*.test.ts): a throwaway jobs root holding one job with
 * plan Sheets B01 (floor 1) and B02 (floor 2), and helpers that run a
 * command and expect it to work or to fail.
 */

export const JOB = "Maple School";
export const FILE = "Maple School/Maple Street School.plt";

export type Cli = {
  ok: (...argv: string[]) => Promise<any>;
  fails: (...argv: string[]) => Promise<Extract<CommandReply, { ok: false }>>;
  revision: () => string;
  root: () => string;
};

export function useJob(setup: (cli: Cli) => Promise<void> = async () => {}): Cli {
  let root = "";
  const cli: Cli = {
    ok: async (...argv) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    },
    fails: async (...argv) => {
      const reply = await runCommand(root, argv);
      expect(reply.ok).toBe(false);
      return reply as Extract<CommandReply, { ok: false }>;
    },
    revision: () => readPlot(path.join(root, FILE)).revision,
    root: () => root,
  };
  // The job is built once per file and copied for each test. Building it ran
  // six or more commands per test, each a read, a check and an fsync'd write;
  // under a loaded machine that alone ran past the 10 s hook timeout
  // (BUGHUNT-3). A copy of the folder is the same job, undo steps and all.
  let template = "";
  beforeAll(async () => {
    template = mkdtempSync(path.join(tmpdir(), "plot-agent-v4-base-"));
    root = template;
    await cli.ok("job", "new", JOB, "--name", "Maple Street School");
    // `job new` starts a job with A01 to A03 and B01 (decisions-fixes). These tests add the front
    // themselves, so drop it, and make B01 the first floor.
    for (const sheet of ["A01", "A02", "A03"]) await cli.ok("sheet", "delete", JOB, sheet);
    await cli.ok("sheet", "floor", JOB, "B01", "--floor", "1");
    await cli.ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await setup(cli);
  });
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "plot-agent-v4-"));
    cpSync(template, root, { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  afterAll(() => rmSync(template, { recursive: true, force: true }));
  return cli;
}
