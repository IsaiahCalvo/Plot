import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 140 (Frankford Township School: Verkada cameras and doors, LENS IP). Gaps 1 and 2: rebuild-gaps-96-drop. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-140-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 140-3 to 140-6: the added expansion, strobe Typicals, the Verkada door contact", () => {
  it("buys the expansion Plot adds, says so without 'Plot', names X14 for strobes on it, and buys the GRI 4460A", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { lensChecks } = await import("../src/document/systems/lens-check.ts");
    await ok("job", "new", "F", "--name", "F");
    await ok("closet", "add", "F", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "F", "--block", "LENS IP", "--sheet", "B01", "--at", "5,5");
    for (const x of ["8", "10", "12", "14", "16", "18"]) await ok("device", "add", "F", "--block", "ST-I", "--sheet", "B01", "--at", `${x},8`);
    await ok("device", "add", "F", "--block", "CR", "--sheet", "B01", "--at", "20,8", "--typical", "A28");
    const bom = rowsOf(await ok("schedule", "show", "F", "bom"));
    const exp = bom.find((row) => row["Part Number"] === "LENSEXP-2")!;
    expect(exp.Qty).toBe("1");
    expect(exp.Where).toBe("4 Blocks");
    const contact = bom.find((row) => row.Item === "A28" && row.Description === "Door Contact")!;
    expect([contact.Manufacturer, contact["Part Number"]]).toEqual(["GRI", "4460A"]);
    const lens = rowsOf(await ok("schedule", "show", "F", "lens"));
    expect(lens.map((row) => Object.values(row).join("|")).join("\n")).not.toMatch(/\bPlot\b/);
    const file = path.join(root, "F", "F.plt");
    const said = lensChecks(readPlot(file).document as never).map((f) => f.text).join("\n");
    // The four on the expansion took X14 when dropped (job 163 gap 4), so job check asks for no swap.
    expect(said).not.toMatch(/to Type X14/);
    const types = Object.fromEntries(((await ok("device", "list", "F")) as any[]).filter((d) => /^ST-I/.test(d.device)).map((d) => [d.device, d.typical]));
    expect(types).toEqual({ "ST-I-1-01": "X5", "ST-I-1-02": "X5", "ST-I-1-03": "X14", "ST-I-1-04": "X14", "ST-I-1-05": "X14", "ST-I-1-06": "X14" });
  }, 90_000);
});
