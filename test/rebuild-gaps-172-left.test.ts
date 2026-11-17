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

describe("rebuild gap 172-8: a backbone between closets on two floors' plans", () => {
  it("runs across the lower floor to under the upper closet, then rises, when both plans share a scale", async () => {
    const pdf = path.resolve(import.meta.dirname, "..", "scripts/demo/demo-floor-plan.pdf");
    await ok("job", "new", "B", "--name", "B");
    await ok("sheet", "add", "B", "--section", "B", "--name", "Second Floor", "--floor", "2");
    for (const sheet of ["B01", "B02"]) {
      await ok("sheet", "plan", "B", sheet, "--file", pdf, "--page", "1");
      await ok("sheet", "scale", "B", sheet, "--from", "10,10", "--to", "11,10", "--length", "10'");
    }
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "B", "--floor", "2", "--name", "IDF 2");
    await ok("closet", "spot", "B", "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "spot", "B", "IDF 2", "--sheet", "B02", "--at", "10,7");
    await ok("riser", "backbone", "edit", "B", "--from", "IDF 2", "--cables", "N3");
    const table = await ok("schedule", "show", "B", "cable");
    const rows = table.groups.find((group: any) => group.heading === "Backbones")?.rows.map((row: any) => row.cells) ?? [];
    const feet = Number(String(rows[0]?.Length ?? rows[0]?.["Length (ft)"] ?? "").replace(/[^\d.]/g, ""));
    // 6 + 3 in across at 10 ft an inch (square, along the plan) is 90 ft, plus the floor rise: more than the rise alone.
    expect(feet).toBeGreaterThan(90);
    expect(feet).toBeLessThan(140);
  }, 120_000);
});

describe("rebuild gap 171-4: a home run that rides the riser down to its closet's floor", () => {
  it("adds the leg on the closet's floor from the riser's spot to the closet, measured on the stacked plan", async () => {
    const pdf = path.resolve(import.meta.dirname, "..", "scripts/demo/demo-floor-plan.pdf");
    await ok("job", "new", "H", "--name", "H");
    await ok("sheet", "add", "H", "--section", "B", "--name", "Second Floor", "--floor", "2");
    for (const sheet of ["B01", "B02"]) {
      await ok("sheet", "plan", "H", sheet, "--file", pdf, "--page", "1");
      await ok("sheet", "scale", "H", sheet, "--from", "10,10", "--to", "11,10", "--length", "10'");
    }
    await ok("closet", "add", "H", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "H", "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("device", "add", "H", "--block", "C", "--sheet", "B02", "--at", "12,8");
    await ok("pathway", "add", "H", "--sheet", "B02", "--kind", "homeRun", "--to", "MDF", "--points", "12,8 10,8");
    await ok("pathway", "edit", "H", "B02/1", "--devices", "C-2-01");
    const table = await ok("schedule", "show", "H", "cable");
    const row = table.groups.flatMap((group: any) => group.rows.map((r: any) => r.cells)).find((cells: any) => cells.From === "C-2-01");
    const feet = Number(String(row?.Length ?? "").replace(/[^\d.]/g, ""));
    // 20 ft drawn and 14 ft down, then 6 + 4 in across floor 1 at 10 ft an inch: 100 ft more.
    expect(row?.Pathway).toMatch(/down 1 floor/);
    expect(feet).toBeGreaterThan(130);
  }, 120_000);
});
