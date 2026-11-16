import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild jobs 167 (Meadowbrook ES) and 168 (OCVTS Jackson): rim exit doors with an HES 9500 and no REX motion. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-rim-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const lib = () => builtinTypicalsLibrary().typicals;

describe("rebuild gaps 167-4 and 168-2: rim exit doors", () => {
  it("A32 and A33 pass the circuit checker and draw no REX motion sensor", () => {
    for (const id of ["lib-door-a32", "lib-door-a33"]) {
      const t = lib().find((x) => x.id === id)!;
      expect(checkCircuit(t.wiring!).problems.filter((p) => !p.excepted)).toEqual([]);
      expect(t.wiring!.parts.some((p) => p.kind === "rex")).toBe(false);
      expect(t.wiring!.parts.find((p) => p.kind === "strike")?.productId).toBe("HES 9500");
    }
  });

  it("A32: both bars' RX switches on REX1, the contacts in series, two EPT-2s", () => {
    const a32 = lib().find((x) => x.id === "lib-door-a32")!.wiring!;
    expect(a32.cables.find((c) => c.id === "L2")!.conductors.flatMap((k) => k.to.map((to) => to.terminal))).toEqual(["RX NO", "RX C"]);
    expect(a32.cables.find((c) => c.id === "L2b")!.conductors.flatMap((k) => k.to.map((to) => to.part))).toEqual(["EX2", "EX2"]);
    expect(a32.parts.filter((p) => p.productId === "Von Duprin EPT-2")).toHaveLength(2);
  });

  it("the BOM buys the HES 9500 and no DS160 for a Verkada rim pair, and names the MT11 and GRI 4400A on the Mercury door", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A32");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "library:A33");
    const bom = rowsOf(await ok("schedule", "show", "M", "bom"));
    const parts = bom.map((row) => row["Part Number"]);
    expect(bom.filter((row) => row["Part Number"] === "9500").reduce((n, row) => n + Number(row.Qty), 0)).toBe(2);
    expect(parts).not.toContain("DS160");
    expect(parts).toContain("MT11");
    expect(parts).toContain("4400A");
    expect(bom.filter((row) => row["Part Number"] === "EPT-2").reduce((n, row) => n + Number(row.Qty), 0)).toBe(3);
  }, 90_000);
});

describe("rebuild gaps 161-3 and 164-4: the TD33 angle mount", () => {
  it("each TD33 intercom door buys one ACC-INT-ANGLE-4", async () => {
    await ok("job", "new", "T", "--name", "T");
    await ok("closet", "add", "T", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "T", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A11");
    await ok("device", "add", "T", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "library:A11");
    const bom = rowsOf(await ok("schedule", "show", "T", "bom"));
    expect(bom.find((row) => row["Part Number"] === "TD33")?.Qty).toBe("2");
    expect(bom.find((row) => row["Part Number"] === "ACC-INT-ANGLE-4")?.Qty).toBe("2");
  }, 90_000);
});
