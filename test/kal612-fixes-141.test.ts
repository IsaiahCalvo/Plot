import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 141 (blind test set 9 jobs 02 and 03: intrusion).
 * - Item 1: a burglary area on each point (job 03 answer E401 p12: AREA 1A to 2D BURG) and an Area column.
 * - Item 2: a kept sensor rewired to a new panel (`new --keep device`): listed at Qty 0, cable still bought.
 * - Item 3: the panel's own supply budget (B9512G 1.4 A; job 03 drew about 3.0 A), and the B520 sets it needs.
 * - Items 4 and 5: glass break, monitor point, POPIT and key switch Typicals (I34 to I40).
 * - Item 6: a point lands on a module in its own closet, not on one in another closet.
 * - Item 7: an alarm-only closet gets no network gear.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} did not fail`);
  return String(reply.error);
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const zoneOf = async (job: string, name: string): Promise<Cells> => (await rows(job, "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells;
const bomOf = async (job: string, part: string): Promise<Cells | undefined> => (await rows(job, "bom")).find((row) => row.cells["Part Number"] === part)?.cells;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f141-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A wired alarm panel in the MDF on the maker given. */
async function alarmJob(job: string, maker: "dsc" | "bosch"): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, maker);
}
async function point(job: string, typical: string, at = "7,7"): Promise<void> {
  await ok("device", "add", job, "--block", "MS", "--sheet", "B01", "--at", at, "--typical", typical, "--location", "Rm 1");
}

describe("items 4 and 5: the new library Typicals", { timeout: 240_000 }, () => {
  it("copies I34 to I40 with no circuit or wiring findings", async () => {
    await ok("job", "new", "L", "--name", "L");
    for (const code of ["I34", "I35", "I36", "I37", "I38", "I39", "I40"]) {
      const made = await ok("typical", "new", "L", "--from-library", code);
      const job = (await ok("check", "L", made.code ?? made.typical ?? code)) as { results?: { circuit: unknown[]; wiring: unknown[] }[] } & { circuit?: unknown[]; wiring?: unknown[] };
      for (const one of job.results ?? [job]) {
        expect(one.circuit ?? []).toEqual([]);
        expect(one.wiring ?? []).toEqual([]);
      }
    }
  });

  it("lands each on a Bosch point, the POPIT from point 9, and buys its B299", async () => {
    await alarmJob("B", "bosch");
    for (const code of ["I34", "I36", "I38", "I39"]) await point("B", code);
    const zones = (await rows("B", "intrusion")).filter((row) => row.cells.Typical?.match(/^I3[4-9]$/));
    const by = Object.fromEntries(zones.map((row) => [row.cells.Typical, row.cells]));
    expect(by.I34).toMatchObject({ "Block Tag": "GB", "Block Type": "Glass Break Detector (Bosch DS1101i)", Cable: "D4" });
    expect(by.I36).toMatchObject({ "Block Tag": "MP", Cable: "E2" });
    expect(by.I39).toMatchObject({ "Block Tag": "KS", "Block Type": "Arming Key Switch (Securitron KP1)", Cable: "L3" });
    expect(by.I38).toMatchObject({ "Block Tag": "SP", Zone: "9", "Panel/Expander and Input": "BP-1-01 POPIT bus (auto)" });
    expect(zones[0]!.heading).toContain("Glass Breaks");
    expect(await bomOf("B", "B299")).toMatchObject({ Manufacturer: "Bosch", Qty: "1" });
    expect(await bomOf("B", "DS1101i")).toMatchObject({ Qty: "1" });
  });

  it("moves glass breaks, monitor points and key switches with job alarm", async () => {
    await alarmJob("M", "bosch");
    for (const code of ["I34", "I36", "I39"]) await point("M", code);
    await ok("job", "alarm", "M", "dsc");
    const codes = (await rows("M", "intrusion")).map((row) => row.cells.Typical).filter((code) => code?.match(/^I3[4-9]|I40$/));
    expect(codes.sort()).toEqual(["I35", "I37", "I40"]);
  });
});

describe("item 1: burglary areas", { timeout: 240_000 }, () => {
  it("prints the Area column only once a point has one", async () => {
    await alarmJob("A", "bosch");
    await point("A", "I34");
    expect(Object.keys(await zoneOf("A", "MS-1-01"))).not.toContain("Area");
    await ok("device", "set", "A", "MS-1-01", "--alarmArea", "1A");
    expect((await zoneOf("A", "MS-1-01")).Area).toBe("1A");
  });
});

describe("item 2: kept sensors on a new panel", { timeout: 240_000 }, () => {
  it("lists a kept contact at Qty 0 and still runs its cable", async () => {
    await alarmJob("K", "dsc");
    await ok("device", "add", "K", "--block", "DPC", "--sheet", "B01", "--at", "4,4");
    await ok("device", "status", "K", "DPC-1-01", "new", "--keep", "device");
    const kept = (await rows("K", "bom")).find((row) => (row.cells.Description ?? "").includes("(existing, kept)"))!;
    expect(kept.cells.Qty).toBe("0");
    const zone = await zoneOf("K", "DPC-1-01");
    expect(zone["Block Type"]).toContain("existing, kept");
    expect(zone.Cable).toBe("L3");
  });

  it("refuses --keep on an existing alarm Device and says why", async () => {
    await alarmJob("X", "dsc");
    await ok("device", "add", "X", "--block", "DPC", "--sheet", "B01", "--at", "4,4");
    expect(await fails("device", "status", "X", "DPC-1-01", "existing", "--keep", "device")).toContain("An existing Device stays off cable and labor");
  });
});

describe("item 3: the panel's power budget", { timeout: 240_000 }, () => {
  it("says when keypads draw past the B9512G's 1.4 A and buys a B520 set", async () => {
    await alarmJob("P", "bosch");
    await ok("device", "add", "P", "--block", "KP", "--sheet", "B01", "--at", "7,7");
    expect(await bomOf("P", "B520")).toBeUndefined();
    for (const x of ["6", "5", "4", "3"]) await ok("device", "add", "P", "--block", "KP", "--sheet", "B01", "--at", `${x},7`);
    expect(JSON.stringify(await ok("job", "check", "P"))).toMatch(/\+AUX POWER gives 1,400 mA.*buys 1 B520 power supply module/);
    for (const part of ["B520", "TR1850"]) expect((await bomOf("P", part))?.Qty, part).toBe("1");
    // One D126 rides the panel's own I26, one the B520.
    expect((await bomOf("P", "D126"))?.Qty).toBe("2");
    // A B520 he already hung as a typed box counts toward the need: no second one is bought.
    await ok("gear", "add", "P", "MDF", "BP52", "--model", "B520", "--maker", "Bosch", "--description", "SDI2 Auxiliary Power Supply");
    expect((await rows("P", "bom")).filter((row) => row.cells["Part Number"] === "B520").map((row) => row.cells.Qty)).toEqual(["1"]);
    expect(await bomOf("P", "TR1850")).toBeUndefined();
  });
});

describe("items 6 and 7: closets", { timeout: 240_000 }, () => {
  it("lands a point on a module in its own closet, and that closet gets no network gear", async () => {
    await alarmJob("C", "dsc");
    await ok("closet", "add", "C", "--floor", "1", "--name", "IDF-1");
    await ok("closet", "spot", "C", "IDF-1", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", "C", "--block", "DPC", "--sheet", "B01", "--at", "7.5,7.5");
    await ok("device", "add", "C", "--block", "DPC", "--sheet", "B01", "--at", "2.5,2.5");
    const near = (await rows("C", "intrusion")).filter((row) => row.cells["Block Tag"] === "DPC").map((row) => [row.cells["Point Name"], row.cells["Panel/Expander and Input"]]);
    // DPC-1-02 is in the IDF: it gets a module there, not the panel's free zone in the MDF.
    expect(near).toEqual([["DPC-1-01", "BP-1-01 Z1 (auto)"], ["DPC-1-02", "BE-1-01 Z1 (auto)"]]);
    expect((await zoneOf("C", "BE-1-01")).Location).toContain("IDF-1");
    await ok("gear", "add", "C", "IDF-1", "BP52", "--model", "HSM2300", "--maker", "DSC", "--description", "Power Supply Module in PC5003C Cabinet");
    const gear = (await ok("gear", "list", "C", "IDF-1")) as { closets: { boxes: { kind: string }[] }[] };
    const kinds = gear.closets.flatMap((closet) => closet.boxes.map((box) => box.kind));
    expect(kinds).toContain("alarmPanel");
    expect(kinds.filter((kind) => /patch|switch|rack|ups/i.test(kind))).toEqual([]);
  });
});
