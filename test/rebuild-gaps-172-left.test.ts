import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { typicalCode } from "../src/document/typicals.ts";

/** Trenton McKnight (ClickUp rebuild job 172) gaps left open by KAL-725, fixed under KAL-741. */
const root = mkdtempSync(path.join(tmpdir(), "plot-172-left-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const doc = (job: string): any => readPlot(path.join(root, job, `${job}.plt`)).document;

describe("rebuild gap 172-7: a Block's Typical swapped", () => {
  it("drops the untouched library copy nobody uses any more, and keeps one a Device still takes", async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("device", "add", "S", "--block", "WAP", "--sheet", "B01", "--at", "5,5");
    const before = doc("S").typicals.map(typicalCode);
    expect(before).toContain("W1");
    await ok("block", "typical", "S", "WAP", "--typical", "W5");
    expect(doc("S").typicals.map(typicalCode)).not.toContain("W1");
    expect(doc("S").typicals.map(typicalCode)).toContain("W5");
    // A Device set to W5 by hand keeps W5 when the Block swaps on to W3.
    await ok("device", "set", "S", "WAP-1-01", "--typical", "W5");
    await ok("block", "typical", "S", "WAP", "--typical", "W3");
    expect(doc("S").typicals.map(typicalCode)).toEqual(expect.arrayContaining(["W5", "W3"]));
  }, 90_000);
});
