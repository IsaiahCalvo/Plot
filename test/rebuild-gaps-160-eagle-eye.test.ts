import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { switchFor } from "../src/document/wall-fields/catalog.ts";

/** ClickUp rebuild jobs 160 and 165 (Brandywine, Arbor Terrace): the Eagle Eye head end. */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-ee-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gaps 160-1 and 165-1: Eagle Eye switches, CMVR and PR1 licences", () => {
  it("picks the Eagle Eye switch by drops", () => {
    expect(switchFor("eagleeye", 8).partNumber).toBe("EN-SW10G-001");
    expect(switchFor("eagleeye", 16).partNumber).toBe("EN-SW20G-001");
    expect(switchFor("eagleeye", 24).partNumber).toBe("EN-SW28G-001");
  });

  it("38 Eagle Eye domes buy two Eagle Eye switches, the CMVR 520 and 38 PR1 licences", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1", "--name", "Tel Room");
    await ok("closet", "wall", "B", "Tel Room", "--switches", "eagleeye", "--network", "edc");
    await ok("device", "add", "B", "--block", "C", "--sheet", "B01", "--model", "EN-CDUM-008a", ...Array.from({ length: 38 }, (_, k) => ["--at", `${2 + (k % 19)},${5 + Math.floor(k / 19)}`]).flat());
    const bom = rowsOf(await ok("schedule", "show", "B", "bom"));
    const qty = (part: string) => bom.filter((row) => row["Part Number"] === part).reduce((n, row) => n + Number(row.Qty), 0);
    expect(qty("EN-SW28G-001")).toBe(1);
    expect(qty("EN-SW20G-001")).toBe(1);
    expect(qty("EN-BR520")).toBe(1);
    // EDC's default term is 5 years: the 60-month licence (rule-evidence-audit.md).
    expect(qty("EN-PR1-D30-60")).toBe(38);
    expect(bom.some((row) => row.Manufacturer === "HPE Aruba" && /switch/i.test(row.Description ?? ""))).toBe(false);
    // A 3-year job buys the 36-month licence.
    await ok("schedule", "licenses", "B", "3");
    expect(rowsOf(await ok("schedule", "show", "B", "bom")).find((row) => row["Part Number"] === "EN-PR1-D30-36")?.Qty).toBe("38");
  }, 120_000);

  it("an existing camera moved onto the CMVR takes a licence; one left alone does not", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "5,5", "--model", "EN-CDUM-008a");
    await ok("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "7,5", "--location", "Lobby, onto Eagle Eye CMVR");
    await ok("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "9,5", "--location", "Kitchen");
    await ok("device", "status", "A", "C-1-02", "existing");
    await ok("device", "status", "A", "C-1-03", "existing");
    const bom = rowsOf(await ok("schedule", "show", "A", "bom"));
    expect(bom.find((row) => row["Part Number"] === "EN-PR1-D30-60")?.Qty).toBe("2");
  }, 90_000);

  it("the closet wall takes eagleeye and names the maker in its error", async () => {
    await ok("job", "new", "E", "--name", "E");
    await ok("closet", "add", "E", "--floor", "1", "--name", "MDF");
    const bad = await run("closet", "wall", "E", "MDF", "--switches", "cisco");
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toMatch(/eagleeye/);
  }, 60_000);
});
