import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Great Meadows job 163 gap 1: EDC's legend has LENSBE1 beside each controller. EDC's LENSBE3 is "3 buttons plus
 * Reset" (Plot's 4-button box), so LENSBE1 is one button plus Reset: the 2-button box (Strobes On, Reset), which
 * Lavallette's calculator (job 131) also counts as BE1.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-163b-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };

describe("job 163 gap 1: the 2-button box is EDC's LENSBE1", () => {
  it("prints LENSBE1 on the BOM and the LENS Block Schedule", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("device", "add", "B", "--block", "LENS IP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "B", "--block", "BB (2 Buttons)", "--sheet", "B01", "--at", "7,5");
    const bom = (await ok("schedule", "show", "B", "bom")).groups.flatMap((g: any) => g.rows.map((r: any) => r.cells));
    expect(bom.find((r: any) => r.Manufacturer === "Saginaw")["Part Number"]).toBe("SCE-8N604LP (LENSBE1)");
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { lensSchedule } = await import("../src/document/set-schedules/lens.ts");
    const table = lensSchedule(readPlot(path.join(root, "B", "B.plt")).document as never);
    const row = table.groups.flatMap((g) => g.rows).find((r) => r.cells[0] === "BB-1-01")!;
    expect(row.cells).toContain("LENSBE1");
  }, 60_000);
});
