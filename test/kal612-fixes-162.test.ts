import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * KAL-612 fixes 162 (blind test set 10 job 04, Ptarmigan ES intrusion replacement; answer E201, E202, E401).
 * - Item 1: single-point modules (POPITs) ride their B299's data loop one after the other, not a home run each.
 * - Item 2: a POPIT on a new powered glass break or motion sensor.
 * - Item 3: the two contacts of a pair of doors share one point.
 * - Item 4: the zone schedule names what sits on each POPIT and calls the new module new.
 * - Item 5: a by-others relay prints "(by others)", and no app words name a contractor.
 * - Item 6: a module Plot adds in a closet prints that closet's Page.
 * - Item 7: the riser draws the B299s, the B520 and any output module.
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
const bomOf = async (job: string, part: string): Promise<Cells | undefined> => (await rows(job, "bom")).find((row) => row.cells["Part Number"] === part)?.cells;
const docOf = (job: string): PlotDocument => readPlot(path.join(root, job, `${job}.plt`)).document as PlotDocument;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f162-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A Bosch panel in the MDF on a scaled plan (1 in on the Sheet is 60 ft). */
async function boschJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, "bosch");
  await ok("sheet", "plan", job, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
  await ok("block", "add", job, "--name", "MP", "--figure", "alarmContact", "--category", "Intrusion", "--prefix", "MP", "--typical", "I36");
  await ok("block", "add", job, "--name", "GB", "--figure", "alarmGlass", "--category", "Intrusion", "--prefix", "GB", "--typical", "I34");
}
/** Devices of a Block at the spots given, in one command. */
async function many(job: string, block: string, spots: string[], ...more: string[]): Promise<void> {
  await ok("device", "add", job, "--block", block, "--sheet", "B01", ...spots.flatMap((at) => ["--at", at]), "--location", "Rm 1", ...more);
}

describe("item 5: by-others relays and words that name no contractor", { timeout: 240_000 }, () => {
  it("prints a building alarm relay as by others, and an owner's unit as the contractor's to install", async () => {
    await boschJob("W");
    await many("W", "MP", ["7,7", "7.2,7"], "--typical", "I36");
    const relay = (await rows("W", "bom")).find((row) => row.cells.Item === "I36")!.cells;
    expect(relay.Description).toBe("I36 Fire Alarm or Building Alarm Relay on a Bosch Point (by others)");
    await many("W", "MS", ["6,6"]);
    await ok("device", "status", "W", "MS-1-01", "owner");
    const motion = (await rows("W", "bom")).find((row) => /Motion/.test(row.cells.Description ?? ""))!.cells;
    expect(motion.Description).toMatch(/\(owner furnished, contractor installs\)$/);
    expect(JSON.stringify(await ok("schedule", "show", "W", "bom"))).not.toMatch(/\bEDC\b/);
  });
});

describe("item 6: a module Plot adds prints its closet's Page", { timeout: 240_000 }, () => {
  it("prints B02 for a B208 in a closet whose spot is on B02, though the points that filled it are on B01", async () => {
    await ok("job", "new", "P", "--name", "P");
    await ok("sheet", "add", "P", "--section", "B", "--name", "East", "--floor", "1");
    await ok("closet", "add", "P", "--floor", "1", "--name", "ELEC");
    await ok("closet", "spot", "P", "ELEC", "--sheet", "B02", "--at", "8,8");
    await ok("device", "add", "P", "--block", "BP", "--sheet", "B02", "--at", "8.5,8", "--location", "ELEC");
    await ok("job", "alarm", "P", "bosch");
    await many("P", "MS", ["2,2", "2.5,2", "3,2", "3.5,2", "4,2", "4.5,2", "5,2", "5.5,2", "6,2", "6.5,2"]);
    const added = (await rows("P", "intrusion")).filter((row) => row.cells["Block Type"] === "Octo-Input Module (Bosch B208)");
    expect(added.length).toBeGreaterThan(0);
    expect(added.map((row) => row.cells.Page)).toEqual(added.map(() => "B02"));
    // The motions themselves keep their own Page.
    expect((await rows("P", "intrusion")).find((row) => row.cells["Point Name"] === "MS-1-01")!.cells.Page).toBe("B01");
  });
});

describe("item 1: POPITs ride their B299's data loop", { timeout: 300_000 }, () => {
  it("chains a row of POPITs on one loop, buys one B299, and prices only the first as a new run", async () => {
    await boschJob("C");
    const spots = Array.from({ length: 10 }, (_, i) => `${(3 + i * 0.4).toFixed(1)},7`);
    await many("C", "DPC", spots, "--typical", "I38");
    const cable = (await rows("C", "cable")).filter((row) => row.cells.Cable === "G1");
    expect(cable).toHaveLength(10);
    // One run goes back to the closet; each other POPIT's loop comes from the one before it.
    const home = cable.filter((row) => !/^Estimate: POPIT data loop from DPC-1-\d+$/.test(row.cells.Pathway ?? ""));
    expect(home).toHaveLength(1);
    expect(home[0]!.cells.From).toBe("DPC-1-10");
    const feet = cable.reduce((sum, row) => sum + Number.parseInt(row.cells.Length ?? "0", 10), 0);
    // Square across, each leg is 0.4 in at 60 ft an inch (24 ft); ten home runs measured about 2,000 ft.
    expect(feet).toBeLessThan(800);
    expect((await bomOf("C", "B299"))?.Qty).toBe("1");
    expect(Object.values((await bomOf("C", "82761")) ?? {}).join(" | ")).toMatch(/\b1 run looped through 10 Blocks/);
    // The riser brings the one loop into the closet, not ten home runs.
    const mdf = buildRiserModel(docOf("C") as never).closets.find((one) => one.closet.name === "MDF")!;
    const codes = (mdf.direct ?? []).map((run) => run.code).join(" ");
    expect(codes).toMatch(/G1/);
    expect(codes).not.toMatch(/\(\d{2}\) G1/);
    // Points stay in the first B299's range, numbered in tag order.
    const zones = (await rows("C", "intrusion")).filter((row) => row.cells["Block Tag"] === "SP").map((row) => [row.cells["Point Name"], row.cells.Zone]);
    expect(zones.map(([, zone]) => Number(zone)).every((zone) => zone >= 9 && zone <= 99)).toBe(true);
    expect(zones[0]).toEqual(["DPC-1-01", "9"]);
    // Labor: the first POPIT's run is new wiring; the nine spliced on take only their leg's distance.
    const labor = (await ok("labor", "show", "C")) as { lines: { rate: string; qty: number }[]; notes: string[] };
    expect(labor.lines.find((line) => line.rate === "ac.alarm.wire")?.qty).toBe(1);
    expect(labor.notes.join(" ")).toContain("9 single-point modules are spliced onto the data loop from the one before");
  });
});

describe("item 4: the zone schedule names what each POPIT serves", { timeout: 240_000 }, () => {
  it("calls the module new and names the old door contact or glass break it reads", async () => {
    await boschJob("Z");
    await many("Z", "DPC", ["7,7"], "--typical", "I38");
    await many("Z", "GB", ["7.4,7"], "--typical", "I38");
    await ok("device", "status", "Z", "DPC-1-01", "GB-1-01", "new", "--keep", "device");
    const type = async (name: string) => (await rows("Z", "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells["Block Type"];
    expect(await type("DPC-1-01")).toBe("Single-Point Module (Bosch D9127U) at the existing door contact");
    expect(await type("GB-1-01")).toBe("Single-Point Module (Bosch D9127U) at the existing glass break");
    // The module is still bought: it is new, only the contact stays.
    const bought = (await rows("Z", "bom")).filter((row) => row.cells["Part Number"] === "D9127U");
    expect(bought.reduce((sum, row) => sum + Number(row.cells.Qty), 0)).toBe(2);
  });
});

describe("item 3: a pair of doors' contacts share one point", { timeout: 240_000 }, () => {
  it("buys a contact for each leaf on one point, and one POPIT for an old pair", async () => {
    await boschJob("D");
    await many("D", "DPC", ["7,7", "7.4,7"]);
    await ok("device", "set", "D", "DPC-1-01", "--leaves", "2");
    const contacts = (await rows("D", "bom")).filter((row) => row.cells["Part Number"] === "4460A");
    expect(contacts.reduce((sum, row) => sum + Number(row.cells.Qty), 0)).toBe(3);
    const points = (await rows("D", "intrusion")).filter((row) => row.cells["Block Tag"] === "DPC");
    expect(points).toHaveLength(2);
    await many("D", "DPC", ["6,6"], "--typical", "I38");
    await ok("device", "set", "D", "DPC-1-03", "--leaves", "2");
    await ok("device", "status", "D", "DPC-1-03", "new", "--keep", "device");
    const popit = (await rows("D", "intrusion")).find((row) => row.cells["Point Name"] === "DPC-1-03")!.cells;
    expect(popit["Block Type"]).toBe("Single-Point Module (Bosch D9127U) at the existing double door contacts");
    expect((await bomOf("D", "D9127U"))?.Qty).toBe("1");
  });
});

describe("item 2: a POPIT on a new powered glass break or motion", { timeout: 300_000 }, () => {
  it("copies I55 and I56 with no circuit or wiring findings", async () => {
    await ok("job", "new", "T", "--name", "T");
    for (const code of ["I55", "I56"]) {
      const made = await ok("typical", "new", "T", "--from-library", code);
      const job = (await ok("check", "T", made.code ?? made.typical ?? code)) as { results?: { circuit: unknown[]; wiring: unknown[] }[] } & { circuit?: unknown[]; wiring?: unknown[] };
      for (const one of job.results ?? [job]) {
        expect(one.circuit ?? []).toEqual([]);
        expect(one.wiring ?? []).toEqual([]);
      }
    }
  });

  it("buys the module and the detector, names the new detector, and chains its 22/4 apart from an old device's loop", async () => {
    await boschJob("N");
    await many("N", "GB", ["7,7", "7.4,7", "7.8,7"], "--typical", "I55");
    await many("N", "MS", ["7,6.6"], "--typical", "I56");
    await many("N", "DPC", ["7.2,6.6"], "--typical", "I38");
    await ok("device", "status", "N", "DPC-1-01", "new", "--keep", "device");
    const type = async (name: string) => (await rows("N", "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells["Block Type"];
    expect(await type("GB-1-01")).toBe("Single-Point Module (Bosch D9127U) at a new glass break (Bosch DS1101i)");
    expect(await type("MS-1-01")).toBe("Single-Point Module (Bosch D9127U) at a new motion sensor (Bosch ISC-PDL1-W18G)");
    expect(await type("DPC-1-01")).toBe("Single-Point Module (Bosch D9127U) at the existing door contact");
    const sum = async (part: string) => (await rows("N", "bom")).filter((row) => row.cells["Part Number"] === part).reduce((n, row) => n + Number(row.cells.Qty), 0);
    expect(await sum("D9127U")).toBe(5);
    expect(await sum("DS1101i")).toBe(3);
    expect(await sum("B299")).toBe(1);
    // The glass breaks and the motion share one 22/4 loop, one run home; the old contact's 22/2 loop runs home on its own.
    const cable = await rows("N", "cable");
    const legs = (code: string) => cable.filter((row) => row.cells.Cable === code);
    expect(legs("D4")).toHaveLength(4);
    expect(legs("D4").filter((row) => !/^Estimate: POPIT data loop from /.test(row.cells.Pathway ?? ""))).toHaveLength(1);
    expect(legs("G1")).toHaveLength(1);
    expect(legs("G1")[0]!.cells.Pathway ?? "").not.toMatch(/POPIT data loop/);
  });
});

describe("item 7: the riser draws the B299s, the B520 and an output module", { timeout: 300_000 }, () => {
  it("puts the panel's B299 and APS-1 in its closet on the riser and the wall, and an output module he adds", async () => {
    await boschJob("R");
    await many("R", "DPC", ["7,7", "7.4,7"], "--typical", "I38");
    for (const x of ["7", "6", "5", "4", "3"]) await ok("device", "add", "R", "--block", "KP", "--sheet", "B01", "--at", `${x},6`);
    await ok("gear", "add", "R", "MDF", "BP52", "--model", "B308", "--maker", "Bosch", "--description", "Octo-Output Module, Relays to the Building Controls");
    // A box shows in the closet's column, or as a line of the run its cables land on.
    const mdf = buildRiserModel(docOf("R") as never).closets.find((one) => one.closet.name === "MDF")!;
    const names = [...mdf.headEnd.map((head) => head.name), ...(mdf.direct ?? []).flatMap((run) => run.lines)];
    expect(names).toEqual(expect.arrayContaining(["BP-1-01", "B299", "APS-1"]));
    // The B308 he added, by its gear tag (AP-1, an alarm panel box).
    expect(mdf.headEnd.map((head) => head.name)).toContain("AP-1");
    const wall = (await ok("gear", "list", "R", "MDF")) as { closets: { boxes: { tag?: string; model?: string }[] }[] };
    expect(wall.closets[0]!.boxes.filter((box) => box.model === "B299").map((box) => box.tag)).toEqual(["B299"]);
    // The BOM still buys one B299, from the POPITs, not one more for the wall's box.
    expect((await bomOf("R", "B299"))?.Qty).toBe("1");
  });
});
