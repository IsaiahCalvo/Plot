import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { DOOR_RIM_OPERATOR } from "../src/document/typical-gen/presets/door-rim-operator.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild jobs 168 (OCVTS Jackson) gap 3 and 143 (Daybright) gap 1: a reader door that opens an existing operator. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-op-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
const lib = () => builtinTypicalsLibrary().typicals;

describe("rebuild gap 168-3: handicap operator on a rim exit door", () => {
  it("A37 is A33 plus the operator, fired dry from the lock supply's second output", () => {
    expect(checkCircuit(DOOR_RIM_OPERATOR).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(DOOR_RIM_OPERATOR).drawing).toBeTruthy();
    const e1 = DOOR_RIM_OPERATOR.cables.find((c) => c.label === "OP-D-xx-yy")!;
    expect(e1.home).toBe("To Lock Power Supply");
    expect(e1.homeTerminals).toEqual({ Red: "NO", Black: "C" });
    expect(e1.conductors.flatMap((c) => c.to.map((t) => `${c.color}:${t.part}.${t.terminal}`))).toEqual(["Red:OP.Open", "Black:OP.Open Com"]);
    expect(DOOR_RIM_OPERATOR.parts.find((p) => p.kind === "strike")?.productId).toBe("HES 9500");
    expect(DOOR_RIM_OPERATOR.parts.some((p) => p.kind === "rex")).toBe(false);
  });

  it("the library carries an operator door for both an intercom (A35) and a reader on a dry-relay panel (A37)", () => {
    for (const id of ["lib-door-a35", "lib-door-a37"]) {
      expect(lib().find((t) => t.id === id)!.parts.map((p) => p.description)).toContain("Automatic Door Operator, existing");
    }
  });

  it("the BOM buys A33's parts; the operator is by others", async () => {
    await ok("job", "new", "J", "--name", "J");
    await ok("closet", "add", "J", "--floor", "1", "--name", "IDF");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "library:A37");
    const bom = rowsOf(await ok("schedule", "show", "J", "bom"));
    const parts = bom.map((row) => row["Part Number"]);
    expect(parts).toEqual(expect.arrayContaining(["9500", "MT11", "4400A", "EPT-2"]));
    const operator = bom.filter((row) => /^Automatic Door Operator/.test(row.Description ?? ""));
    expect(operator.every((row) => /by others/i.test(row.Description!))).toBe(true);
  }, 90_000);
});
