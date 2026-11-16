import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { DOOR_VERKADA_QEL_PAIR } from "../src/document/typical-gen/presets/door-verkada-qel-pair.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild job 156 (Denville schools) gap 1: library A28 on a pair of doors. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-qelpair-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const qtyOf = (rows: Record<string, string>[], part: string) => rows.filter((r) => r["Part Number"] === part).reduce((n, r) => n + Number(r.Qty), 0);

describe("rebuild gap 156-1: QEL exit devices on both leaves of a pair", () => {
  it("A36 passes the circuit checker, draws a pair, and lands both QELs and both RX switches", () => {
    expect(checkCircuit(DOOR_VERKADA_QEL_PAIR).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(DOOR_VERKADA_QEL_PAIR).drawing).toBeTruthy();
    const ends = (id: string) => DOOR_VERKADA_QEL_PAIR.cables.find((c) => c.id === id)!.conductors.flatMap((k) => k.to.map((to) => `${to.part}.${to.terminal}`));
    expect(ends("L4")).toEqual(["LK.QEL 1", "LK.QEL 2"]);
    expect(ends("L4b")).toEqual(["LK2.QEL 1", "LK2.QEL 2"]);
    expect(ends("L2b")).toEqual(["LK2.RX NO", "LK2.RX C"]);
    expect(DOOR_VERKADA_QEL_PAIR.parts.filter((p) => p.productId === "Von Duprin EPT-10")).toHaveLength(2);
  });

  it("the library row marks the contact, the QEL and the EPT-10 one per leaf", () => {
    const a36 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a36")!;
    expect(a36.parts.filter((p) => p.perLeaf).map((p) => p.partNumber)).toEqual(["4460A", "QEL98/99", "EPT-10"]);
  });

  it("the BOM buys two contacts and two EPT-10s per pair, and one reader", async () => {
    await ok("job", "new", "D", "--name", "D");
    await ok("closet", "add", "D", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A36");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "library:A36");
    const bom = rowsOf(await ok("schedule", "show", "D", "bom"));
    expect(qtyOf(bom, "4460A")).toBe(4);
    expect(qtyOf(bom, "EPT-10")).toBe(4);
    expect(qtyOf(bom, "AD34")).toBe(2);
    expect(qtyOf(bom, "QEL98/99")).toBe(4);
  }, 90_000);
});
