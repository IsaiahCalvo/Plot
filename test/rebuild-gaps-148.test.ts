import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 148 (Somers Point: Verkada AC12s with GWE hubs and Schlage LE locks at two schools). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-148-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 148", () => {
  it("1, 5: a panel's GWE hubs run hub to hub on one bus, and the AC12 says it carries wireless doors", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("closet", "add", "G", "--floor", "1", "--name", "IDF-1");
    await ok("device", "add", "G", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--model", "AC12");
    await ok("device", "add", "G", "--block", "GW", "--sheet", "B01", "--typical", "library:M17", "--at", "6,2", "--at", "9,2", "--at", "12,2", "--panel", "ACP-1-01");
    const cables = rowsOf(await ok("schedule", "show", "G", "cable")).filter((row) => /^GW-/.test(row.From ?? ""));
    expect(cables).toHaveLength(3);
    expect(cables.filter((row) => /^ACP-1-01/.test(row.To ?? ""))).toHaveLength(1);
    expect(cables.filter((row) => /^GW-/.test(row.To ?? "") && /chained from GW-/.test(row.Pathway ?? ""))).toHaveLength(2);
    const bom = rowsOf(await ok("schedule", "show", "G", "bom"));
    expect(bom.find((row) => row.Item === "L6")?.Where).toMatch(/^1 run looped through 3 Devices/);
    expect(bom.find((row) => row["Part Number"] === "AC12" && row.Item === "Board")?.Description).toMatch(/up to 16 Wireless Doors/);
  }, 90_000);

  it("2, 3: a typed wireless lock is bought, an existing strike is not, and C3 names no library gateway", async () => {
    await ok("job", "new", "L", "--name", "L");
    await ok("closet", "add", "L", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "L", "--block", "D", "--sheet", "B01", "--typical", "library:C3", "--at", "5,5", "--lockModel", "Schlage LEBMB-GRW-BD-06-626");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", "8,5", "--lockModel", "Existing strike, reused");
    const bom = rowsOf(await ok("schedule", "show", "L", "bom"));
    const lock = bom.find((row) => row["Part Number"] === "LEBMB-GRW-BD-06-626");
    expect(lock?.Manufacturer).toBe("Schlage");
    expect(lock?.Description).not.toMatch(/owner furnished|Type M10/);
    expect(bom.some((row) => /Existing strike/i.test(row.Description ?? "") || /^Electric Strike/.test(row.Description ?? ""))).toBe(false);
  }, 90_000);

  it("4: a closet name two buildings share takes a word of the building, or the Device's own building", async () => {
    await ok("job", "new", "C", "--name", "C");
    await ok("closet", "add", "C", "--floor", "1", "--name", "IDF-1", "--building", "Jordan Road School");
    await ok("closet", "add", "C", "--floor", "1", "--name", "IDF-1", "--building", "Dawes Avenue School");
    const both = await run("closet", "edit", "C", "IDF-1", "--room", "101");
    expect(both.ok).toBe(false);
    expect(both.error).toMatch(/A word of the building is enough/);
    await ok("closet", "edit", "C", "IDF-1, Dawes", "--room", "101");
    await ok("sheet", "building", "C", "B01", "--building", "Dawes Avenue School");
    await ok("device", "add", "C", "--block", "CR", "--sheet", "B01", "--at", "5,5");
    await ok("device", "set", "C", "CR-1-01", "--closet", "IDF-1");
    const list = await ok("device", "list", "C");
    expect(list[0].closet).toBe("IDF-1, Dawes Avenue School");
  }, 90_000);
});
