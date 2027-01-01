import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { onDemandCableTypes } from "../src/document/cable-types.ts";
import { cableMaxRunFt } from "../src/document/max-run.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 131 (blind test set 8: pathways, runs and head end).
 * - Item 1, job 02: a home run to a closet on another floor counts the riser once; a part of a page that holds several
 *   plans does not stack on a whole-page plan, and `pathway list` shows the parts.
 * - Item 2, job 03: a pathway by others, and `--size none` on a home run, drop conduit labor.
 * - Item 3, job 04: RGS conduit and pull boxes on the BOM and in labor.
 * - Item 4, job 02: Paige GameChanger cable (A10 plenum, A11 indoor/outdoor) reaches 656 ft.
 * - Item 5, job 04: a typed rack sticks; the Hoffman A48H36DLP enclosure, the Altronix MaxFit3F8AP and a phone modem.
 * - Item 6, job 02: `gear set` marks an existing NVR by others with words only.
 * - Item 7, job 02: new doors on the owner's existing Mercury panels take the Mercury set-up and management rows.
 * - Item 8 (OSDP reader reach) is not built: the merged bughunt-35 test pins 250 ft for a Mercury reader on L.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const SCALE = `1/16" = 1'-0"`;
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, schedule: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, schedule)) as { groups?: { heading?: string; rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}
type Line = { rate: string; qty: number; hours: number | null };
const labor = async (job: string): Promise<Record<string, Line>> => Object.fromEntries(((await ok("labor", "show", job)).lines as Line[]).map((line) => [line.rate, line]));
const conduitRates = (lines: Record<string, Line>): string[] => Object.keys(lines).filter((rate) => rate.startsWith("cabling.conduit"));

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f131-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A one-floor job on a scaled plan: the MDF, a closet panel, two reader doors and a 1 in. home run from them. */
async function doorJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "plan", job, "B01", "--file", PLAN, "--page", "1", "--printed", SCALE);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "2,2");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  for (const x of ["5", "7"]) await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", `${x},5`);
  await ok("pathway", "add", job, "--sheet", "B01", "--kind", "homeRun", "--to", "MDF", "--points", "7,5 2,5 2,2", "--size", "1", "--devices", "CR-1-01,CR-1-02");
}

describe("item 1: a home run to another floor's closet counts the riser once (job 02)", { timeout: 240_000 }, () => {
  it("does not stack a part of a several-plan page on a whole-page plan, then measures through his line-up", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("sheet", "floor", "R", "B01", "--floor", "1");
    await ok("sheet", "add", "R", "--section", "B", "--name", "Basement A", "--floor", "-1");
    await ok("sheet", "add", "R", "--section", "B", "--name", "Sub-Basement", "--floor", "-2");
    // The first floor fills its own page; the basement and sub-basement are two plans side by side on one page.
    await ok("sheet", "plan", "R", "B01", "--file", PLAN, "--page", "1", "--printed", SCALE);
    await ok("sheet", "plan", "R", "B02", "--file", PLAN, "--page", "1", "--crop", "100,100,1400,2060", "--printed", SCALE);
    await ok("sheet", "plan", "R", "B03", "--file", PLAN, "--page", "1", "--crop", "1600,100,2900,2060", "--printed", SCALE);
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "12,10");
    await ok("closet", "floor-rule", "R", "--floor", "-1", "--closet", "MDF");
    await ok("device", "add", "R", "--block", "C", "--sheet", "B02", "--at", "6,10", "--location", "Corridor");
    await ok("pathway", "add", "R", "--sheet", "B02", "--kind", "homeRun", "--to", "MDF", "--points", "6,10 8,10", "--devices", "C-P1-01");
    const run = async () => (await ok("pathway", "list", "R")).find((one: { pathway: string }) => one.pathway === "B02/1");
    const length = async () => (await rows("R", "cable")).find((one) => one.From === "C-P1-01")?.Length;

    // The basement's page holds two plans, so its spots say nothing about the first floor's page.
    let parts = (await run()).toCloset;
    expect(parts).toMatchObject({ closet: "MDF", drawnFt: 45.8, beyondFt: 0, riserFt: 14, closetFloorFt: null, totalFt: 59.8 });
    expect((await run()).note).toMatch(/sheet line-up/);
    expect(await length()).toBe("70 ft");

    // Lined up, the riser lands 2 in from the MDF on the first floor: drawn, riser and that leg, each once.
    await ok("sheet", "line-up", "R", "B02", "--at", "8,10", "--to", "B01", "--to-at", "10,10");
    parts = (await run()).toCloset;
    expect(parts).toMatchObject({ drawnFt: 45.8, riserFt: 14, closetFloorFt: 45.8, totalFt: 105.7 });
    expect(await length()).toBe("116 ft");

    // Feet typed off the Page stand for the leg there; the riser is still Plot's, added once.
    await ok("pathway", "edit", "R", "B02/1", "--beyond", "30");
    parts = (await run()).toCloset;
    expect(parts).toMatchObject({ beyondFt: 30, riserFt: 14, closetFloorFt: 0, totalFt: 89.8 });
    expect((await run()).note).toMatch(/not the riser/);
    expect(await length()).toBe("100 ft");
  });
});

describe("items 2 and 3: conduit by others, no conduit, RGS and pull boxes (jobs 03 and 04)", { timeout: 240_000 }, () => {
  it("drops conduit labor for a run by others and for --size none", async () => {
    await doorJob("P");
    expect(conduitRates(await labor("P"))).toEqual(["cabling.conduit.1"]);
    await ok("pathway", "edit", "P", "B01/1", "--by", "others");
    expect((await ok("pathway", "list", "P"))[0]).toMatchObject({ by: "others", label: expect.stringMatching(/by others/) });
    expect(conduitRates(await labor("P"))).toEqual([]);
    await ok("pathway", "edit", "P", "B01/1", "--by", "edc", "--size", "none");
    expect(conduitRates(await labor("P"))).toEqual([]);
  });

  it("buys RGS lengths and pull boxes, and prices the pull boxes", async () => {
    await doorJob("G");
    await ok("pathway", "edit", "G", "B01/1", "--material", "rgs", "--pull-boxes", "2");
    const bom = await rows("G", "bom");
    const conduit = bom.find((cells) => cells.Item === "Conduit");
    expect(conduit?.Description).toBe('Rigid galvanized steel (RGS) conduit, 1", 10 ft length');
    expect(Number(conduit?.Qty)).toBeGreaterThan(0);
    expect(bom.find((cells) => cells.Item === "Pull box")).toMatchObject({ Qty: "2", Where: "B01/1" });
    const lines = await labor("G");
    expect(lines["cabling.pullbox"]).toMatchObject({ qty: 2, hours: 2.5 });
    expect(lines["cabling.conduit.1"]?.qty).toBeGreaterThan(0);
  });
});

describe("item 4: Paige GameChanger cable (job 02)", () => {
  it("reaches 656 ft, plenum and indoor/outdoor", () => {
    const types = onDemandCableTypes();
    for (const [code, part] of [["A10", "258300310"], ["A11", "258950306"]] as const) {
      const type = types.find((one) => one.code === code);
      expect(type).toMatchObject({ partNumber: part });
      expect(cableMaxRunFt(type!)).toBe(656);
    }
  });
});

describe("items 5 and 6: head-end parts that stick (jobs 02 and 04)", { timeout: 240_000 }, () => {
  it("keeps a typed rack, the Hoffman enclosure, the MaxFit supply and a phone modem", async () => {
    await doorJob("H");
    await ok("device", "add", "H", "--block", "C", "--sheet", "B01", "--at", "9,5", "--location", "Corridor");
    const rack = ((await ok("gear", "list", "H", "MDF")).closets[0].boxes as { tag: string; kind: string }[]).find((box) => box.kind === "rack");
    expect(rack).toBeDefined();
    await ok("gear", "set", "H", "MDF", rack!.tag, "--model", "E4DR19FM45U", "--maker", "Hoffman", "--description", "Open 4-post rack, 45U");
    await ok("panel", "set", "H", "ACP-1-01", "--enclosure", "Hoffman A48H36DLP");
    await ok("panel", "supply", "H", "ACP-1-01", "LPS1", "--model", "MaxFit3F8AP");
    await ok("gear", "add", "H", "MDF", "MODEM");
    const bom = await rows("H", "bom");
    expect(bom.find((cells) => cells["Part Number"] === "E4DR19FM45U")).toMatchObject({ Manufacturer: "Hoffman", Description: expect.stringMatching(/^Open 4-post rack, 45U/) });
    expect(bom.find((cells) => cells["Part Number"] === "A48H36DLP")?.Manufacturer).toBe("nVent Hoffman");
    expect(bom.find((cells) => cells["Part Number"] === "MaxFit3F8AP")?.Manufacturer).toBe("Altronix");
    expect(bom.find((cells) => /Phone Line Modem, 2 POTS Lines/.test(cells.Description ?? ""))?.["Part Number"]).toBe("By others");
  });

  it("marks an existing NVR by others with words only", async () => {
    await doorJob("N");
    await ok("device", "add", "N", "--block", "C", "--sheet", "B01", "--at", "9,5", "--location", "Corridor");
    const added = await ok("gear", "add", "N", "MDF", "NVR");
    const tag = ((await ok("gear", "list", "N", "MDF")).closets[0].boxes as { tag: string; kind: string }[]).find((box) => box.kind === "nvr")!.tag;
    expect(added).toBeDefined();
    await ok("gear", "set", "N", "MDF", tag, "--by", "others", "--description", "Existing NVR in the main building");
    const bom = await rows("N", "bom");
    expect(bom.find((cells) => /Existing NVR in the main building/.test(cells.Description ?? ""))?.["Part Number"]).toBe("Existing");
  });
});

describe("item 7: new doors on the owner's existing Mercury panel (job 02)", { timeout: 240_000 }, () => {
  it("prices Mercury set-up and project management", async () => {
    await doorJob("E");
    await ok("device", "status", "E", "ACP-1-01", "existing");
    await ok("device", "set", "E", "ACP-1-01", "--model", "LP1502");
    await ok("panel", "assign", "E", "CR-1-01", "CR-1-02", "--panel", "ACP-1-01");
    const lines = await labor("E");
    expect(lines["ac.setup.mercury.door"]?.qty).toBe(2);
    expect(lines["ac.setup.mercury.job"]?.qty).toBe(1);
    expect(lines["ac.pm.mercury"]?.qty).toBe(2);
  });
});

