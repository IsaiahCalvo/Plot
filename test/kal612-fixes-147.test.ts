import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { popexNumbers, POPIT_LOOP_FT } from "../src/document/systems/intrusion-points.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * KAL-612 fixes 147 (blind test set 9 round 2, jobs 02 and 03: intrusion and POPIT).
 * - Item 1: POPIT and B208 point numbers never clash (B299 guide 2.1: address 0 is points 9 to 99, then 100 a module;
 *   B9512G manual: a B208 at address N holds N x 10 + 1 to 8).
 * - Items 2 and 5: a B299 hangs in the closet its POPITs' loops run to, and a closet splits its loops over more B299s
 *   past the B299 guide's 1,800 ft of 22 AWG (3.4); job check says when no B299 is left.
 * - Item 3: `--keep device` on I38 keeps buying the D9127U.
 * - Item 4: auto-added modules get their bus run on the Cable Schedule and in the Bill of Materials.
 * - Item 6: the first import of an Area column lands.
 * - Item 7: `block find` lists I36 for "monitor point" and the job's own alarm line first.
 * - Item 8: an alarm-only job's keypads print under Intrusion in labor.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const bomQty = async (job: string, part: string): Promise<string | undefined> => (await rows(job, "bom")).find((row) => row.cells["Part Number"] === part)?.cells.Qty;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f147-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A Bosch panel in the MDF, and IDF-1 across the plan. */
async function boschJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF-1");
  await ok("closet", "spot", job, "IDF-1", "--sheet", "B01", "--at", "2,2");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, "bosch");
}
/** Devices of a Block at the spots given, in one command. */
async function many(job: string, block: string, spots: string[], ...more: string[]): Promise<void> {
  await ok("device", "add", job, "--block", block, "--sheet", "B01", ...spots.flatMap((at) => ["--at", at]), "--location", "Rm 1", ...more);
}
const near = (x: number, n: number) => Array.from({ length: n }, (_, i) => `${x + (i % 5) * 0.1},${x + Math.floor(i / 5) * 0.1}`);

describe("B299 point numbers", () => {
  it("follow the B299 guide's address ranges and loop lengths", () => {
    expect(popexNumbers(0)[0]).toBe(9);
    expect(popexNumbers(0).at(-1)).toBe(99);
    expect(popexNumbers(2)[0]).toBe(200);
    expect(popexNumbers(2).at(-1)).toBe(299);
    expect(POPIT_LOOP_FT[22]).toBe(1800);
    expect(POPIT_LOOP_FT[18]).toBe(4600);
  });
});

describe("items 1 to 5: POPITs, B208s and B299s on a Bosch panel", { timeout: 300_000 }, () => {
  it("numbers each point once, hangs a B299 in the IDF, keeps buying kept POPITs, and runs every added module's bus", async () => {
    await boschJob("P");
    await ok("sheet", "plan", "P", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
    // 20 motions by the MDF: the board's 8, then two B208s (11 to 18, 21 to 24).
    await many("P", "MS", near(7, 20));
    // Three POPITs by the MDF, two by the IDF.
    await many("P", "DPC", ["7.6,7.6", "7.7,7.6", "7.8,7.6"], "--typical", "I38");
    await many("P", "DPC", ["2.5,2.5", "2.6,2.5"], "--typical", "I38");
    const zones = (await rows("P", "intrusion")).filter((row) => row.cells.Zone);
    const numbers = zones.map((row) => row.cells.Zone);
    expect(new Set(numbers).size).toBe(numbers.length);
    const at = (name: string) => zones.find((row) => row.cells["Point Name"] === name)!.cells;
    // By the MDF: the panel's own B299, numbers the B208s leave free (9, 10, then 19).
    expect(["DPC-1-01", "DPC-1-02", "DPC-1-03"].map((name) => [at(name).Zone, at(name)["Panel/Expander and Input"]])).toEqual([["9", "BP-1-01 POPIT bus (auto)"], ["10", "BP-1-01 POPIT bus (auto)"], ["19", "BP-1-01 POPIT bus (auto)"]]);
    // By the IDF: a B299 Plot adds there, at address 1.
    const popex = (await rows("P", "intrusion")).find((row) => row.cells["Block Type"] === "POPEX Module (Bosch B299)")!.cells;
    expect(popex.Location).toContain("IDF-1");
    expect([at("DPC-1-04").Zone, at("DPC-1-04")["Panel/Expander and Input"]]).toEqual(["100", `${popex["Point Name"]} POPIT bus (auto)`]);
    expect(await bomQty("P", "B299")).toBe("2");
    expect(await bomQty("P", "B208")).toBe("2");
    expect(await bomQty("P", "D9127U")).toBe("5");
    // The IDF's POPIT loops end at the IDF, where its B299 hangs, on the Cable Schedule and the riser alike.
    const cable = await rows("P", "cable");
    expect(cable.find((row) => row.cells.From === "DPC-1-04")!.cells["Termination Location"]).toContain("IDF-1");
    // Every added module (two B208s, the IDF's B299) has its SDI2 run.
    const bus = cable.filter((row) => row.heading === "Alarm Modules");
    expect(bus.map((row) => row.cells.Cable)).toEqual(["D3", "D3", "D3"]);
    expect(bus.find((row) => row.cells.From === popex["Point Name"])!.cells["Termination Location"]).toBe("MDF");
    // In the panel's closet, the first one runs a few feet to the panel and the next chains on from it; the IDF's runs
    // across the plan to the MDF.
    expect(bus[2]!.cells.Length).toMatch(/^\d+ ft$/);
    expect(bus.slice(0, 2).map((row) => [row.cells.Pathway, row.cells.Length])).toEqual([["Estimate: in the closet with BP-1-01", "10 ft"], ["Estimate: SDI2 bus from BE-1-01", "10 ft"]]);
    // Item 5: the riser hangs the B299 in the IDF the loops run into.
    const doc = readPlot(path.join(root, "P", "P.plt")).document as PlotDocument;
    const model = buildRiserModel(doc as never);
    const idf = model.closets.find((one) => one.closet.name === "IDF-1")!.closet.id;
    expect(model.groups.filter((group) => group.closetId === idf).map((group) => group.head)).toEqual(["To Door Contacts (Typ. of 2):"]);
    // Item 3: a kept contact on I38 is the old contact; the new POPIT is still bought.
    await ok("device", "status", "P", "DPC-1-01", "new", "--keep", "device");
    expect(await bomQty("P", "D9127U")).toBe("5");
  });

  it("splits a closet's loops over two B299s past 1,800 ft, and says so when the panel has no B299 left", async () => {
    await boschJob("L");
    await many("L", "DPC", ["2.5,2.5", "2.6,2.5", "2.7,2.5"], "--typical", "I38");
    await ok("device", "set", "L", "DPC-1-01", "DPC-1-02", "DPC-1-03", "--cableLength", "700");
    const boards = async () => (await rows("L", "intrusion")).filter((row) => row.cells["Block Tag"] === "SP").map((row) => (row.cells["Panel/Expander and Input"] ?? "").replace(/ POPIT bus \(auto\)$/, ""));
    // 2,100 ft of loops: two in the IDF's first B299 (1,400 ft), the third on a second B299 there.
    const split = await boards();
    expect(new Set(split).size).toBe(2);
    expect(await bomQty("L", "B299")).toBe("2");
    expect(JSON.stringify(await ok("job", "check", "L"))).toMatch(/IDF-1's POPIT data loops run 2,100 ft, more than one B299 takes \(1,800 ft in all\)\. Plot adds 2 B299s there/);
    // A B8512G takes one B299: all three share it, and job check says the loops run past its length.
    await ok("device", "set", "L", "BP-1-01", "--model", "Bosch B8512G");
    expect(new Set(await boards()).size).toBe(1);
    expect(JSON.stringify(await ok("job", "check", "L"))).toMatch(/has 2,100 ft of POPIT data loops, and a B299 takes 1,800 ft in all/);
  });
});

describe("items 6 to 8: area import, block find and labor", { timeout: 300_000 }, () => {
  it("imports an Area column on a job with no area yet, and names a column it skips", async () => {
    await boschJob("A");
    await many("A", "MS", ["7,7", "7.2,7"]);
    expect(Object.keys((await rows("A", "intrusion"))[0]!.cells)).not.toContain("Area");
    const file = path.join(root, "areas.csv");
    writeFileSync(file, "Point Name,Area,Color\nMS-1-01,1A,red\nMS-1-02,1B,blue\n");
    const result = await ok("schedule", "import", "A", "intrusion", "--file", file);
    expect(result.message).toContain('This schedule has no column named "Color", so Plot skipped it.');
    const areas = (await rows("A", "intrusion")).filter((row) => row.cells["Block Tag"] === "MS").map((row) => [row.cells["Point Name"], row.cells.Area]);
    expect(areas).toEqual([["MS-1-01", "1A"], ["MS-1-02", "1B"]]);
  });

  it("lists the job's own alarm line first and finds I36 as a monitor point", async () => {
    await boschJob("F");
    const glass = await ok("block", "find", "F", "glass");
    expect(glass.library[0].code).toBe("I34");
    // A glass break's Block draws the glass break figure the plan prints for it (fixes 151; blind test set 9 job 02 gap, owner OK 2026-12-02).
    expect(glass.hint).toContain("--figure alarmGlass --category Intrusion --prefix GB --typical I34");
    const monitor = await ok("block", "find", "F", "monitor point");
    expect(monitor.library[0].code).toBe("I36");
  });

  it("prices an alarm-only job's keypads and panel drop under Intrusion", async () => {
    await boschJob("K");
    await many("K", "KP", ["7,7"]);
    const labor = (await ok("labor", "show", "K")) as { lines: { system: string; rate: string }[] };
    const system = (rate: string) => labor.lines.find((line) => line.rate === rate)?.system;
    expect(system("ac.reader.new")).toBe("Intrusion");
    expect(system("ac.type.reader")).toBe("Intrusion");
  });
});
