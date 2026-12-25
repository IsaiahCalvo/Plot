import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Bughunt Nov 17: `plot job issue` wrote one PDF per PLT, so Rev 1's issue wrote over Rev 0's set, while the desk
 * keeps each revision as "<PLT> Rev X.pdf". The CLI keeps "<PLT>.pdf" as the newest set, and a whole set issued
 * under a recorded revision also keeps a copy named by it.
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const at = (...parts: string[]) => path.join(root, "Harbor", ...parts);

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bughunt-nov17-rev-"));
  await ok("job", "new", "Harbor", "--name", "Harbor Academy");
  await ok("device", "add", "Harbor", "--block", "C", "--sheet", "B01", "--at", "6,3");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("job issue keeps each revision's set", () => {
  it("writes only the newest set before any revision is recorded", async () => {
    const issued = await ok("job", "issue", "Harbor");
    expect(issued.pdf).toBe(path.join("Harbor", "Harbor Academy.pdf"));
    expect(issued.revisionPdf).toBeUndefined();
  });

  it("keeps Rev 0 when Rev 1 issues, and the newest set under its usual name", async () => {
    await ok("front", "revision", "Harbor", "--description", "Issued for Submittal");
    const rev0 = await ok("job", "issue", "Harbor");
    expect(rev0.pdf).toBe(path.join("Harbor", "Harbor Academy.pdf"));
    expect(rev0.revisionPdf).toBe(path.join("Harbor", "Harbor Academy Rev 0.pdf"));
    const rev0Bytes = readFileSync(at("Harbor Academy Rev 0.pdf"));
    expect(rev0Bytes.equals(readFileSync(at("Harbor Academy.pdf")))).toBe(true);

    await ok("device", "add", "Harbor", "--block", "C", "--sheet", "B01", "--at", "9,3");
    await ok("front", "revision", "Harbor", "--description", "Issued for Construction");
    const rev1 = await ok("job", "issue", "Harbor");
    expect(rev1.revisionPdf).toBe(path.join("Harbor", "Harbor Academy Rev 1.pdf"));
    expect(readFileSync(at("Harbor Academy Rev 0.pdf")).equals(rev0Bytes)).toBe(true);
    expect(readFileSync(at("Harbor Academy Rev 1.pdf")).equals(readFileSync(at("Harbor Academy.pdf")))).toBe(true);
  });

  it("writes only the named file with --out, and only the newest set for a page range", async () => {
    const named = await ok("job", "issue", "Harbor", "--out", "Mine.pdf");
    expect(named.pdf).toBe(path.join("Harbor", "Mine.pdf"));
    expect(named.revisionPdf).toBeUndefined();
    const range = await ok("job", "issue", "Harbor", "--from", "1", "--to", "1");
    expect(range.revisionPdf).toBeUndefined();
    expect(existsSync(at("Harbor Academy Rev 2.pdf"))).toBe(false);
  });
});
