import { copyFileSync, existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Bughunt Nov 17: two PLTs of one project in a job folder (Phase 2 copied from the first). `plot job issue` named
 * the PDF for the project, so issuing Phase 2 wrote over the first PLT's issued set. It is named for the PLT now,
 * as the desk names its download.
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bughunt-nov17-plts-"));
  await ok("job", "new", "Harbor", "--name", "Harbor Academy");
  await ok("device", "add", "Harbor", "--block", "C", "--sheet", "B01", "--at", "6,3");
  copyFileSync(path.join(root, "Harbor", "Harbor Academy.plt"), path.join(root, "Harbor", "Phase 2.plt"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("each PLT in a job folder issues its own set", () => {
  it("names the PDF for the PLT, and the second issue leaves the first alone", async () => {
    const first = await ok("job", "issue", "Harbor/Harbor Academy.plt");
    expect(first.pdf).toBe(path.join("Harbor", "Harbor Academy.pdf"));
    const firstAt = statSync(path.join(root, first.pdf)).mtimeMs;
    const second = await ok("job", "issue", "Harbor/Phase 2.plt");
    expect(second.pdf).toBe(path.join("Harbor", "Phase 2.pdf"));
    expect(existsSync(path.join(root, second.pdf))).toBe(true);
    expect(statSync(path.join(root, first.pdf)).mtimeMs).toBe(firstAt);
  });
});
