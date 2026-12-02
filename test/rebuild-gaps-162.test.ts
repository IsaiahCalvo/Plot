import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { BUILTIN_A31 } from "../src/document/typicals-builtin-verkada.ts";

/** ClickUp rebuild job 162 (Nyack: Isonas to Verkada, AD64 keypad doors on an A6 copy made by hand). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-162-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 162-3 and 162-4", () => {
  it("library A31 is A6 with the AD64 keypad reader on its mount plate", () => {
    const reader = BUILTIN_A31.wiring!.parts.find((p) => p.kind === "cardReader")!;
    expect(reader.productId).toBe("Verkada AD64");
    expect(reader.mount).toEqual({ heightIn: 42, ref: "floor" });
    expect(BUILTIN_A31.parts.find((p) => p.key === 2)).toMatchObject({ maker: "Verkada", partNumber: "AD64" });
    expect(BUILTIN_A31.parts[1]!.description).toMatch(/Mounting Backplate/);
  });

  it("a door on A31 buys the AD64, not the AD34", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "N", "--block", "CR", "--sheet", "B01", "--typical", "A31", "--at", "5,5");
    const parts = rowsOf(await ok("schedule", "show", "N", "bom")).map((row) => row["Part Number"]);
    expect(parts).toContain("AD64");
    expect(parts).not.toContain("AD34");
  }, 90_000);
});

describe("rebuild gap 163-5", () => {
  it("a small site on the owner's network uses the owner's rack: no rack or patch panel bought", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("closet", "add", "G", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "G", "--block", "CD43", "--sheet", "B01", "--at", "5,5", "--at", "6,5");
    const bom = rowsOf(await ok("schedule", "show", "G", "bom"));
    expect(bom.some((row) => row.Description === "Existing Rack (by others)")).toBe(false); // the owner's existing rack is no BOM line: Eastern Regional HS calculator, rack 0 (owner OK 2026-12-02)
    expect(bom.some((row) => /patch panel|VPM-4/i.test(`${row.Description} ${row["Part Number"]}`))).toBe(false);
  }, 90_000);
});

describe("rebuild gap 164-2", () => {
  it("an intercom door with no lock buys no relay, strike, lock supply or lock run", async () => {
    await ok("job", "new", "M", "--name", "M");
    await ok("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "M", "--block", "CR", "--sheet", "B01", "--typical", "library:A11", "--at", "5,5", "--hardware", "No lock: door position monitoring only (owner)");
    const bom = rowsOf(await ok("schedule", "show", "M", "bom"));
    const parts = bom.map((row) => row["Part Number"]);
    expect(parts).toContain("TD33");
    expect(parts).toContain("4460A");
    for (const gone of ["ACC-IOX-RELAY", "AL600ULACM", "BT126"]) expect(parts).not.toContain(gone);
    expect(bom.some((row) => /strike/i.test(row.Description ?? "") && row.Item !== "A1" && !/^A\d+ /.test(row.Description ?? ""))).toBe(false);
    expect(bom.some((row) => row.Item === "L4")).toBe(false);
  }, 90_000);
});

describe("rebuild gap 167", () => {
  it("E2 points land on a Verkada AUX input, then a spare REX2, buy the GRI contact, and raise no wrong landing", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { issueWarnings } = await import("../src/agent/issue-warnings.ts");
    await ok("job", "new", "E", "--name", "E");
    await ok("closet", "add", "E", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "E", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5");
    await ok("device", "add", "E", "--block", "DC", "--sheet", "B01", "--typical", "library:E2", "--at", "7,5", "--at", "9,5");
    await ok("device", "add", "E", "--block", "ACP", "--sheet", "B01", "--at", "3,3", "--model", "AC12");
    const words = issueWarnings(readPlot(path.join(root, "E", "E.plt")).document as never);
    expect(words.filter((line) => /Wrong landing|No free input/.test(line))).toEqual([]);
    const bom = rowsOf(await ok("schedule", "show", "E", "bom"));
    expect(bom.find((row) => /^E2 /.test(row.Description ?? ""))?.["Part Number"]).toBe("4460A");
  }, 90_000);
});

describe("rebuild gap 168-4", () => {
  it("an ACP run as a sub-panel counts as its MR52 on the Devices row", async () => {
    await ok("job", "new", "J", "--name", "J");
    await ok("closet", "add", "J", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "3,3", "--model", "LP1502");
    await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "4,3", "--model", "LP1502", "--panel", "ACP-1-01");
    await ok("device", "add", "J", "--block", "CR", "--sheet", "B01", "--typical", "A1", "--at", "5,5", "--panel", "ACP-1-02");
    const rows = rowsOf(await ok("schedule", "show", "J", "bom")).filter((row) => row.Item === "ACP");
    expect(rows.map((row) => `${row["Part Number"]} ${row.Qty}`).sort()).toEqual(["LP1502 1", "MR52 1"]);
  }, 90_000);
});
