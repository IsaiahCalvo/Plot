import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 139 (Berkeley Heights, Governor Livingston HS: Bogen Nyquist E7000 paging). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-139-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 139-2 and 139-5: a zone on U1H is one line", () => {
  it("no tag-share warning, and the closet counts one U1H line, not one per speaker", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { modelFindings } = await import("../src/document/links/document.ts");
    const { wallFieldPlan } = await import("../src/document/wall-fields/columns.ts");
    await ok("job", "new", "Z", "--name", "Z");
    await ok("closet", "add", "Z", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Z", "--block", "AMP", "--sheet", "B01", "--at", "5,5", "--zone", "Halls");
    for (const x of ["10", "12", "14"]) await ok("device", "add", "Z", "--block", "SPK", "--sheet", "B01", "--at", `${x},8`, "--zone", "Halls");
    await ok("device", "set", "Z", "SPK-1-01", "SPK-1-02", "SPK-1-03", "--cable", "U1H");
    const doc = readPlot(path.join(root, "Z", "Z.plt")).document;
    expect(modelFindings(doc).some((f) => /share tag/.test(f.text))).toBe(false);
    const runs = wallFieldPlan(doc as never).gear.flatMap((g) => g.runs).filter((run) => /^U1/.test(run.code));
    expect(runs.reduce((sum, run) => sum + run.count, 0)).toBe(1);
  }, 60_000);
});

describe("rebuild gaps 139-6, 139-7, 139-8: station zones, the office phone and mic, the UPS row", () => {
  it("a station zone reads U5 with no max; the BOM buys DDU250, NQ-T1100 and names the LENSUPS1500", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("closet", "add", "P", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "P", "--block", "PA", "--sheet", "B01", "--at", "5,5", "--typical", "V17");
    for (const x of ["10", "12", "14"]) await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", `${x},8`, "--typical", "V14", "--zone", "Classrooms");
    const zone = rowsOf(await ok("schedule", "show", "P", "zones")).find((row) => row.Name === "Classrooms")!;
    expect(zone.Cable).toBe("U5");
    expect(zone["Max Allowed (ft)"]).toBe("");
    const bom = rowsOf(await ok("schedule", "show", "P", "bom"));
    expect(bom.some((row) => row["Part Number"] === "DDU250")).toBe(true);
    expect(bom.some((row) => row["Part Number"] === "NQ-T1100")).toBe(true);
    expect(bom.find((row) => row["Part Number"] === "LENSUPS1500")?.Manufacturer).toBe("EDC");
  }, 60_000);
});
