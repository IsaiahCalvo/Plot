import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Great Meadows job 163 gaps 3 and 4: every ST-I started on X5 (head-end relay) and every ST-E on X6 (expansion), then
 * job check asked to swap 28 of them by tag. A strobe now takes the Typical for where it lands when it is dropped,
 * a batch fixes its new strobes once every row is in, and `device strobe-typicals` fixes the rest in one step.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-163s-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const typicals = async (job: string, sheet: string) => Object.fromEntries(((await ok("device", "list", job)) as any[]).filter((d) => d.sheet === sheet && /^ST-/.test(d.device)).map((d) => [d.device, d.typical]));
const swapsSaid = async (job: string) => {
  const { readPlot } = await import("../src/document/plot-store.ts");
  const { lensChecks } = await import("../src/document/systems/lens-check.ts");
  return lensChecks(readPlot(path.join(root, job, `${job}.plt`)).document as never).filter((f) => f.key.includes("strobe-typical")).map((f) => f.text);
};

describe("job 163 gap 4: strobe Typicals follow where each strobe lands", () => {
  it("gives each dropped strobe the Typical for its own school's head end or expansion", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("sheet", "add", "G", "--section", "B", "--floor", "1");
    for (const [sheet, site] of [["B01", "Middle School"], ["B02", "Liberty School"]]) {
      await ok("sheet", "own-site", "G", sheet!);
      await ok("sheet", "title", "G", sheet!, "--field", "site", "--value", site!);
      await ok("device", "add", "G", "--block", "LENS IP", "--sheet", sheet!, "--at", "5,5");
      // One at a time, as the desk drops them: the head end's AL400 holds two RECT-37 at 80%, the rest land on an expansion.
      for (const [block, x] of [["ST-E", 8], ["ST-I", 10], ["ST-I", 12], ["ST-I", 14], ["ST-E", 16], ["ST-E", 18]] as const) {
        await ok("device", "add", "G", "--block", block, "--sheet", sheet!, "--at", `${x},8`);
      }
    }
    for (const sheet of ["B01", "B02"]) {
      expect(await typicals("G", sheet)).toEqual({ "ST-E-1-01": "X13", "ST-I-1-01": "X5", "ST-I-1-02": "X14", "ST-I-1-03": "X14", "ST-E-1-02": "X6", "ST-E-1-03": "X6" });
    }
    expect(await swapsSaid("G")).toEqual([]);
    // Gap 3: one note per school, and each school's head end is LENS-1-01, so the note names the school.
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { lensChecks } = await import("../src/document/systems/lens-check.ts");
    const notes = lensChecks(readPlot(path.join(root, "G", "G.plt")).document as never).filter((f) => f.key.startsWith("lens:auto-exp")).map((f) => f.text);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatch(/^Plot adds EXP-1-01 beside LENS-1-01 at Middle School for 4 strobes/);
    expect(notes[1]).toMatch(/beside LENS-1-01 at Liberty School for 4 strobes/);
  }, 120_000);

  it("fixes a batch's strobes placed before their head end, and the rest with one command", async () => {
    await ok("job", "new", "H", "--name", "H");
    const csv = path.join(root, "rows.csv");
    writeFileSync(csv, ["block,sheet,at", "ST-I,B01,\"8,8\"", "ST-I,B01,\"10,8\"", "ST-I,B01,\"12,8\"", "LENS IP,B01,\"5,5\""].join("\n"));
    await ok("device", "add", "H", "--from", csv);
    expect(await typicals("H", "B01")).toEqual({ "ST-I-1-01": "X5", "ST-I-1-02": "X5", "ST-I-1-03": "X14" });
    // A strobe set to the wrong one by hand: job check names it and points at the one command.
    await ok("device", "set", "H", "ST-I-1-01", "--typical", "X14");
    const said = await swapsSaid("H");
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^Set ST-I-1-01 to Type X5: it lands on a head-end relay.*plot device strobe-typicals <job>/);
    const fixed = await ok("device", "strobe-typicals", "H");
    expect(fixed.set).toEqual([{ tag: "ST-I-1-01", typical: "X5" }]);
    expect(await typicals("H", "B01")).toEqual({ "ST-I-1-01": "X5", "ST-I-1-02": "X5", "ST-I-1-03": "X14" });
    expect(await swapsSaid("H")).toEqual([]);
    expect((await ok("device", "strobe-typicals", "H")).note).toMatch(/already/);
  }, 120_000);
});
