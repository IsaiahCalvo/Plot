import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { columnWidths } from "../src/document/set-schedules/layout.ts";
import type { SetTable } from "../src/document/set-schedules/table.ts";

/**
 * KAL-612 fixes 44: regressions the round 5 jobs showed on fcb6907a (blind test 01, 02, 04 and 05, each
 * plot-result-6/regress.md), fixed so the old jobs print what round 5 printed and the new jobs keep their gains.
 */

const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-44-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const typicalOf = async (job: string, tag: string): Promise<string> => (await ok("device", "list", job)).find((d: any) => d.device === tag)?.typical ?? "";
const tapOf = async (job: string, tag: string): Promise<string> => (await ok("device", "list", job)).find((d: any) => d.device === tag)?.fields.tap ?? "";

async function school(job: string) {
  await ok("job", "new", job, "--name", "Amity Middle School", "--systems", "Paging");
  await ok("sheet", "scale", job, "B01", "--scale", "1\" = 20'-0\"");
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "1,2");
}

describe("a speaker typed with a Model keeps it (blind test 04 and 05, item 1)", () => {
  it("keeps V11 for LENSSPKR2 in a drop ceiling, and the BOM buys its back can and tile bridge", async () => {
    await school("L");
    await ok("device", "add", "L", "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--model", "LENSSPKR2", "--ceilingType", "Drop ceiling (verify)", "--location", "Boys Room");
    await ok("device", "add", "L", "--block", "SPK", "--sheet", "B01", "--at", "9,8", "--model", "LENSSPKR2", "--location", "Stair A");
    const typicals = (await ok("typical", "list", "L")).map((t: any) => t.subtitle ?? t.title).join(" | ");
    expect(typicals).not.toMatch(/2x2 Drop-In|Angled/);
    const bom = rowsOf(await ok("schedule", "show", "L", "bom")).map((row) => row["Part Number"] ?? "");
    expect(bom).toEqual(expect.arrayContaining(["RE84", "TB8"]));
    expect(bom).not.toContain("CSD2X2VRU");
  }, 120_000);

  it("still gives a speaker with no Model the 2x2 drop-in in a grid ceiling", async () => {
    await school("G");
    await ok("device", "add", "G", "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--ceilingType", "Drop ceiling");
    const bom = rowsOf(await ok("schedule", "show", "G", "bom")).map((row) => row["Part Number"] ?? "");
    expect(bom).toContain("CSD2X2VRU");
  }, 120_000);
});

describe("a LENS speaker keeps its Typical's tap (blind test 04, item 3)", () => {
  it("leaves LENSSPKR2 at 1 W @ 70 V, and gives a speaker with no Model the 25 V default", async () => {
    await school("A");
    await ok("device", "add", "A", "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--model", "NQ-A4120", "--zone", "Restrooms, Halls");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--model", "LENSSPKR2", "--zone", "Restrooms", "--location", "Boys Room");
    await ok("device", "add", "A", "--block", "SPK", "--sheet", "B01", "--at", "9,8", "--zone", "Halls", "--location", "Hall");
    expect(await tapOf("A", "SPK-1-01")).toBe("");
    expect(await tapOf("A", "SPK-1-02")).toBe("2 W @ 25 V");
    const zones = rowsOf(await ok("schedule", "show", "A", "zones"));
    expect(zones.find((row) => row.Name === "Restrooms")!["Line V"]).toBe("70 V");
    // #706 warns when a tap and the amplifier's output disagree (#843).
    expect(zones.find((row) => row.Name === "Halls")!["Line V"]).toBe("25 V; SPK-1-02: 25 V tap conflicts with 70 V amplifier output");
  }, 120_000);
});

describe("a 25 V zone prints 25 V on its detail and cable rows (blind test 04, item 3)", () => {
  it("retaps V20's rotary switch speaker and names a 25 V loop", async () => {
    await school("R");
    await ok("device", "add", "R", "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "12,8", "--ceilingType", "2x2 grid", "--zone", "1 Halls", "--location", "Hall");
    await ok("device", "add", "R", "--block", "AMP", "--sheet", "B01", "--at", "1.5,1", "--model", "NQ-A4060-G2", "--zone", "1 Halls, 2 Rooms, 3 Gym");
    expect(await tapOf("R", "SPK-1-01")).toBe("2 W @ 25 V");
    const shown = await ok("typical", "show", "R", await typicalOf("R", "SPK-1-01"));
    expect(shown.wiringAsPrinted.cables[0]).toEqual(expect.objectContaining({ home: "To Amplifier, 25 V Zone Output", conductors: ["Red -> SPK.25V", "Black -> SPK.COM"] }));
    const loop = rowsOf(await ok("schedule", "show", "R", "cable")).map((row) => row.Pathway).filter((words) => /V loop/.test(words ?? ""));
    expect(loop).toEqual(["Estimate: 25 V loop from SPK-1-01"]);
  }, 120_000);
});

describe("the AC12 at the door hint counts doors (blind test 01, item 5)", () => {
  it("counts a two-reader door once, and leaves out a panel placed in a room that is no closet", async () => {
    await ok("job", "new", "D", "--name", "D", "--systems", "Access Control");
    await ok("sheet", "add", "D", "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("closet", "add", "D", "--floor", "2", "--room", "Tech", "--name", "MDF");
    // Lopatcong's 7th Wing door: one door Block, a reader on each side.
    await ok("device", "add", "D", "--block", "D", "--sheet", "B01", "--at", "17.9,9.99", "--location", "7th Wing Corridor Door");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "18.08,9.75", "--at", "18.03,10.28");
    await ok("device", "add", "D", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "9,5", "--at", "4,13");
    await ok("device", "add", "D", "--block", "ACP", "--sheet", "B02", "--at", "2,2", "--location", "MDF (Tech)");
    await ok("device", "add", "D", "--block", "ACP", "--sheet", "B01", "--at", "4.5,13", "--location", "C125 (assumed)", "--model", "AC12");
    await ok("panel", "assign", "D", "CR-1-01", "CR-1-02", "CR-1-03", "--panel", "ACP-2-01");
    await ok("panel", "assign", "D", "CR-1-04", "--panel", "ACP-1-01");
    await ok("device", "status", "D", "CR-1-01", "CR-1-02", "CR-1-03", "CR-1-04", "replace", "--keep", "lock,contact,rex,cable");
    const hint = (await ok("job", "check", "D")).checks.controllerAtDoor?.hint ?? "";
    expect(hint).toMatch(/^CR-1-0\d, CR-1-0\d keep their old cable, but 2 doors run home to a closet panel\./);
    expect(hint).not.toContain("CR-1-04");
  }, 120_000);
});

describe("the Building column keeps to one line (blind test 02, item 4)", () => {
  it("wraps a long From cell on a few rows before the school names on every row", () => {
    const row = (building: string, from: string) => ({ deviceIds: [], cells: [building, "C-1-01", from, "MDF, Bell Oaks Elementary School and the Long Annex"] });
    const table: SetTable = {
      title: "Cable Schedule",
      columns: [{ key: "building", header: "Building", weight: 0.4, oneLine: true }, { key: "tag", header: "Tag", weight: 0.6 }, { key: "from", header: "From", weight: 1 }, { key: "to", header: "To", weight: 1 }],
      groups: [{ heading: "", rows: [...Array.from({ length: 30 }, () => row("Bell Oaks Elementary School", "C-1-01")), row("Burke Elementary School", "IDF 1, Burke Elementary School and the Long Annex Wing")] }],
    } as unknown as SetTable;
    const plain: SetTable = { ...table, columns: table.columns.map(({ oneLine: _one, ...rest }) => rest) };
    const inner = 5.8;
    const kept = columnWidths(table, inner, 8);
    const before = columnWidths(plain, inner, 8);
    expect(kept[0]!).toBeGreaterThan(before[0]!);
    expect(kept.reduce((a, b) => a + b, 0)).toBeCloseTo(before.reduce((a, b) => a + b, 0), 6);
  });
});
