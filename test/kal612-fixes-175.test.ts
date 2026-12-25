import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 175, the paging bugs of blind test set 11 (job 03, Worcester South Division fire station, gaps.md):
 * - bug 1: an SPK added with `--typical V11`, or along a path, buys EDC's LENSSPKR2 like one on the Block's default, so
 *   one Typical buys one part number;
 * - bug 2: horns in the apparatus bay and the compressor room price as indoor horns (LENS's indoor horn row);
 * - bug 3: a V36 voice-activated strobe on a zone rides that zone's line and its tag, and its strobe pair stays on the wall;
 * - bug 6: `paging coverage` charts the library's own horn, Bogen's SPT15A (spec sheet: 97 dB at 64 ft on 15 W).
 */

const JOB = "Station";
const root = mkdtempSync(path.join(tmpdir(), "plot-f175-"));
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
const cli = { ok };

beforeAll(async () => {
  setNightlyForRun(true);
  await cli.ok("job", "new", JOB, "--name", JOB, "--systems", "Paging");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "101");
  await cli.ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 100'-0\"");
  await cli.ok("block", "add", JOB, "--name", "Beacon", "--figure", "strobe", "--prefix", "BCN", "--category", "Paging", "--typical", "V36");
  for (const at of ["5,5", "8,5"]) await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", at, "--zone", "1 Bay", "--location", "Apparatus Bay 100");
  await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "8,6", "--zone", "1 Bay", "--location", "Compressor Room 103");
  await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "12,6", "--zone", "1 Bay", "--location", "Exterior, front apron");
  for (const at of ["5,7", "8,7"]) await cli.ok("device", "add", JOB, "--block", "Beacon", "--sheet", "B01", "--at", at, "--zone", "1 Bay", "--location", "Apparatus Bay 100");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "5,9", "--zone", "2 Support", "--location", "Office 104");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--typical", "V11", "--sheet", "B01", "--at", "7,9", "--zone", "2 Support", "--location", "Office 105");
  await cli.ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "jHooks", "--points", "2,11 14,11");
  await cli.ok("device", "along", JOB, "--block", "SPK", "--sheet", "B01", "--path", "B01/1", "--count", "2");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--closet", "MDF", "--zone", "1 Bay, 2 Support");
}, 300_000);
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

type Cells = Record<string, string>;
const rows = async (kind: string): Promise<Cells[]> => ((await ok("schedule", "show", JOB, kind)).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));

describe("one speaker part on one Typical (bug 1)", () => {
  it("gives LENSSPKR2 to a speaker added with --typical V11 and to speakers placed along a path", async () => {
    const list = (await ok("device", "list", JOB, "--block", "SPK")) as { device: string; fields?: Record<string, string> }[];
    expect(list.map((one) => one.fields?.model ?? "")).toEqual(["LENSSPKR2", "LENSSPKR2", "LENSSPKR2", "LENSSPKR2"]);
    const parts = (await rows("bom")).map((row) => row["Part Number"]);
    expect(parts).toContain("S86T725PG8WVR");
    expect(parts).not.toContain("S86T725PG8WBR");
  }, 60_000);
});

describe("horns under a roof (bug 2)", () => {
  it("prices the bay and compressor room horns at the indoor horn row and the apron horn at the outdoor row", async () => {
    const lines = ((await ok("labor", "show", JOB)).lines as { rate: string; devices: string[] }[]);
    const by = Object.fromEntries(lines.map((line) => [line.rate, line.devices]));
    expect(by["lens.hornIndoor"]).toEqual(["HRN-1-01", "HRN-1-02", "HRN-1-03"]);
    expect(by["lens.horn"]).toEqual(["HRN-1-04"]);
  }, 60_000);
});

describe("a voice-activated strobe on a zone (bug 3)", () => {
  it("loops on the zone's line under the zone's tag, with no home run and no Type V35", async () => {
    const cable = await rows("cable");
    const beacons = cable.filter((row) => (row.From ?? "").startsWith("BCN-") && row.Cable === "U1");
    expect(beacons.map((row) => row["Cable Tag"])).toEqual(["ZN-01-01", "ZN-01-01"]);
    expect(cable.some((row) => /Type V35/.test(row.To ?? ""))).toBe(false);
    const homes = cable.filter((row) => row.Cable === "U1" && row["Cable Tag"] === "ZN-01-01" && /^AMP-1-01, Ch/.test(row.To ?? ""));
    expect(homes).toHaveLength(1);
    expect(cable.filter((row) => row.Cable === "U1" && row["Cable Tag"] === "ZN-01-02").every((row) => !(row.From ?? "").startsWith("BCN"))).toBe(true);
  }, 60_000);

  it("keeps each strobe pair on the wall with a far end and a tag of its own", async () => {
    const pairs = (await rows("cable")).filter((row) => row.Cable === "U3");
    expect(pairs.map((row) => row["Cable Tag"])).toEqual(["BCN-1-01-U3", "BCN-1-02-U3"]);
    for (const row of pairs) {
      expect(row.To).toMatch(/^BCN-1-0\d /);
      expect(row["Termination Location"]).toMatch(/^BCN-1-0\d, Apparatus Bay 100$/);
    }
  }, 60_000);
});

describe("the SPT15A horn's chart (bug 6)", () => {
  it("measures each library horn's reach from Bogen's chart", async () => {
    const result = await ok("paging", "coverage", JOB, "B01");
    const horns = result.horns as { tag: string; watts: number; reachFt: number }[];
    expect(horns.map((horn) => horn.tag)).toEqual(["HRN-1-01", "HRN-1-02", "HRN-1-03", "HRN-1-04"]);
    // V3 on its 7.5 W tap: 94 dB at 64 ft by Bogen's chart (97 dB on 15 W), so a 95 dB page carries about 57 ft.
    expect(horns.map((horn) => [horn.watts, horn.reachFt])).toEqual([[7.5, 57], [7.5, 57], [7.5, 57], [7.5, 57]]);
    expect(result.note).toBeUndefined();
  }, 60_000);
});
