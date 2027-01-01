import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { libraryHay, libraryWords } from "../src/sheet/typicals-pane.ts";
import { hayMatches } from "../src/sheet/block-search.ts";

/**
 * KAL-612 fixes 150 (blind test set 9 round 2, item 150).
 * 1. `block find Axis` stopped at five library Typicals, so N46 (M4216-LV) and N47 (P3267-LVE) never showed (job 01
 *    bug 4); once the job had one Axis Block it listed no library Typical at all. The library pane's Search read only
 *    codes and names, so "Bogen" missed most of Bogen's speakers.
 * 4. A60: a lockset door with a key switch inside on a panel input (job 02 gap 10; Baxter E501 device schedule).
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const codes = (reply: { library?: { code: string }[] }): string[] => (reply.library ?? []).map((one) => one.code);
const library = builtinTypicalsLibrary().typicals;
const byMaker = (maker: string): string[] => library.filter((t) => t.parts.some((row) => row.maker.toLowerCase() === maker)).map(typicalCode);

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f150-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("item 1: block find lists every Typical by maker and model", { timeout: 240_000 }, () => {
  it("lists all of Axis's Typicals, N46 and N47 too, and says to pick one", async () => {
    await ok("job", "new", "N", "--name", "N");
    const axis = await ok("block", "find", "N", "Axis");
    expect(codes(axis)).toEqual(expect.arrayContaining(["N46", "N47", "R50", ...byMaker("axis")]));
    expect(codes(axis).length).toBeGreaterThan(5);
    expect(axis.hint).toMatch(/^No Block matches, but the library has \d+ Typicals that do: /);
    expect(axis.hint).toContain("Pick one and make its Block");
    expect(axis.hint).not.toMatch(/EDC/);
  });

  it("finds the other makers' whole lines, the ones whose names never say the maker too", async () => {
    await ok("job", "new", "N", "--name", "N");
    // A new job ships i-PRO Blocks: the reply names the library-only i-PRO Typicals beside them.
    expect(codes(await ok("block", "find", "N", "i-PRO"))).toEqual(expect.arrayContaining(["N43", "N44", "N45", "Q15", "R27", "R29"]));
    for (const maker of ["bogen", "avigilon"]) expect(codes(await ok("block", "find", "N", maker))).toEqual(expect.arrayContaining(byMaker(maker)));
    // I30 buys a GRI contact but sits "on a Bosch Point": the heading names the maker.
    expect(codes(await ok("block", "find", "N", "Bosch"))).toEqual(expect.arrayContaining(["I30", "I34", "I39", ...byMaker("bosch")]));
    // A model word still finds its one Typical, and loose words still stop at five.
    expect(codes(await ok("block", "find", "N", "M4216"))).toEqual(["N46"]);
    // The P3737-PLE also hangs on outside corners (R56, blind test 11 job 04, DLMS 8589-M6 p.3, p.5). Owner OK 2026-12-02.
    expect(codes(await ok("block", "find", "N", "P3737"))).toEqual(["R50", "R56"]);
    expect(codes(await ok("block", "find", "N", "dome")).length).toBeLessThanOrEqual(5);
  });

  it("still names the library's other Axis Typicals once the job has an Axis Block", async () => {
    await ok("job", "new", "N", "--name", "N");
    await ok("block", "add", "N", "--name", "Axis P3267-LVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N47");
    const axis = await ok("block", "find", "N", "Axis");
    expect(axis.found.map((b: { block: string }) => b.block)).toContain("Axis P3267-LVE");
    expect(codes(axis)).toEqual(expect.arrayContaining(["N46", "R50"]));
    expect(codes(axis)).not.toContain("N47");
    expect(axis.hint).toMatch(/^The library also has .*N46/);
    // Loose words with a Block found add no library list.
    expect((await ok("block", "find", "N", "camera")).library).toBeUndefined();
  });

  it("the library pane's Search reads makers and part numbers, and a typed model with its dash", () => {
    const n46 = library.find((t) => typicalCode(t) === "N46")!;
    expect(hayMatches(libraryHay(n46), libraryWords("Axis M4216-LV"))).toBe(true);
    expect(hayMatches(libraryHay(n46), libraryWords("m4216"))).toBe(true);
    const bogen = library.filter((t) => hayMatches(libraryHay(t), libraryWords("Bogen"))).map(typicalCode);
    expect(bogen).toEqual(expect.arrayContaining(byMaker("bogen")));
    expect(libraryWords("i-PRO P3267-LVE")).toEqual(["i", "pro", "p3267", "lve"]);
  });
});

describe("item 4: a lockset door with a key switch inside (A60)", { timeout: 240_000 }, () => {
  it("draws a lockset, runs the KP1A key switch on its own E1 to a panel input, and passes the checker", async () => {
    await ok("job", "new", "K", "--name", "K");
    await ok("closet", "add", "K", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "K", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "K", "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("panel", "set", "K", "ACP-1-01", "--model", "MP1502");
    await ok("device", "add", "K", "--block", "CR", "--sheet", "B01", "--at", "3,3", "--typical", "A60");
    const shown = JSON.stringify(await ok("typical", "show", "K", "A60"));
    expect(shown).toContain("Electrified Lockset");
    expect(shown).not.toContain("Exit Device");
    expect(shown).toContain("KP1A");
    expect((await ok("check", "K", "A60")).pass).toBe(true);
    const cables = await ok("schedule", "show", "K", "cable");
    const tags = (cables.groups ?? []).flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells["Cable Tag"]));
    expect(tags).toEqual(expect.arrayContaining(["KS-D-01-01", "LU-D-01-01"]));
    const failing: string[] = (await ok("job", "check", "K")).checks.issue.failing ?? [];
    expect(failing.filter((text) => /Wrong landing|Not landed: .*KS|A60 key/.test(text))).toEqual([]);
    expect(JSON.stringify(await ok("schedule", "show", "K", "bom"))).toContain('"Part Number":"KP1A"');
  });

  it("block find names A60 beside A59 for a key switch, and A60 for a key switch lockset", async () => {
    await ok("job", "new", "K", "--name", "K");
    expect(codes(await ok("block", "find", "K", "key switch"))).toEqual(expect.arrayContaining(["A59", "A60"]));
    expect(codes(await ok("block", "find", "K", "key switch lockset"))).toEqual(["A60"]);
  });
});
