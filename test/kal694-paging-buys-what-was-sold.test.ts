import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { drawingList } from "../src/document/front-data.ts";
import { systemChecks } from "../src/document/systems/index.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensPlan } from "../src/document/systems/lens-power.ts";

/**
 * KAL-694, from blind test 04 (Amity, two schools at two addresses): the paging parts list buys what EDC sold.
 * - One NQ-C4000 licence a school's controller, sized to that school's zones (PAGING Bethany p3: "Zones, Quantity 3 -
 *   LENSNQ4SB1"), not one 9-zone B2 shared by both.
 * - A Nyquist phone on the plan (NQ-T1000, LENSNQPHONB) is that school's office station: no NQ-T1100 or DDU250 beside it.
 * - A LENS-2 base takes up to 14 strobes before Plot adds an expansion (LENS Bethany p2: 12 strobes, no EXP).
 * - A zone an amplifier lists as "3 ?" prints "Name to confirm" and asks on the Pending RFI Log.
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

type Ok = (...argv: string[]) => Promise<any>;

async function twoSchools(): Promise<{ ok: Ok; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-694-"));
  const ok: Ok = async (...argv) => {
    const reply = (await runCommand(root, argv)) as any;
    expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
    return reply.result;
  };
  await ok("job", "new", "A", "--name", "A");
  await ok("sheet", "add", "A", "--section", "B", "--floor", "1");
  for (const [sheet, building, address] of [["B01", "Bethany", "190 Main St"], ["B02", "Orange", "25 Ridge Rd"]] as const) {
    await ok("sheet", "building", "A", sheet, "--building", building);
    await ok("sheet", "own-site", "A", sheet);
    await ok("sheet", "title", "A", sheet, "--field", "address", "--value", address);
  }
  await ok("riser", "sites", "A", "separate");
  for (const [sheet, building] of [["B01", "Bethany"], ["B02", "Orange"]] as const) {
    await ok("closet", "add", "A", "--floor", "1", "--building", building, "--name", "MDF");
    await ok("closet", "spot", "A", `MDF, ${building}`, "--sheet", sheet, "--at", "18,7");
  }
  return { ok, doc: () => parsePlot(readFileSync(path.join(root, "A", "A.plt"), "utf8")) };
}

/** Each school's Nyquist head end (V17) with two amplifiers, one zone each, and 2 speakers on the first. */
async function paging(ok: Ok, sheet: string, building: string): Promise<void> {
  await ok("device", "add", "A", "--block", "PA", "--sheet", sheet, "--at", "18.5,7");
  await ok("device", "add", "A", "--block", "AMP", "--sheet", sheet, "--at", "18.5,7.5", "--zone", `${building} Restrooms`);
  await ok("device", "add", "A", "--block", "AMP", "--sheet", sheet, "--at", "18.5,8", "--zone", `${building} existing speakers`);
  for (const at of ["8,3", "9,3"]) await ok("device", "add", "A", "--block", "SPK", "--sheet", sheet, "--at", at, "--zone", `${building} Restrooms`);
}

const bomRows = async (ok: Ok): Promise<Record<string, string>[]> =>
  ((await ok("schedule", "show", "A", "bom")).groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));

describe("KAL-694: one C4000 licence a school, sized to its own zones", () => {
  it("buys an NQ-C4000-B1 for each school's controller, not one B2 for both", async () => {
    const { ok } = await twoSchools();
    await paging(ok, "B01", "Bethany");
    await paging(ok, "B02", "Orange");
    const rows = await bomRows(ok);
    const licences = rows.filter((row) => /^NQ-C4000-B\d/.test(row["Part Number"] ?? ""));
    expect(licences.map((row) => row["Part Number"])).toEqual(["NQ-C4000-B1"]);
    expect(licences[0]!.Qty).toBe("2");
    expect(licences[0]!.Description).toContain("one for each system controller (Bethany: 2 zones; Orange: 2 zones)");
  }, 120_000);

  it("counts a third zone the amplifier lists as \"3 ?\", prints it to name, and asks on the Pending RFI Log", async () => {
    const { ok, doc } = await twoSchools();
    await paging(ok, "B01", "Bethany");
    const amps = (await ok("device", "list", "A")).filter((d: any) => /^AMP/.test(d.device));
    await ok("device", "set", "A", amps[1].device, "--zone", "Bethany existing speakers, 3 ?");
    const zones = ((await ok("schedule", "show", "A", "zones")).groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows);
    const third = zones.find((row) => row.cells.Zone === "3");
    expect(third?.cells.Name).toBe("Name to confirm");
    expect(third?.cells["Fed By (Amp, Channel)"]).toContain(", Ch 2");
    const licence = (await bomRows(ok)).find((row) => row["Part Number"] === "NQ-C4000-B1");
    expect(licence?.Description).toContain("(3 zones on the job)");
    expect(drawingList(doc() as never).rfis?.map((rfi) => rfi.description)).toContain(`Name paging zone 3 (${amps[1].device}, Ch 2): the zone has no name yet.`);
    // Naming it takes the row off.
    await ok("device", "set", "A", amps[1].device, "--zone", "Bethany existing speakers, 3 Gym");
    expect((drawingList(doc() as never).rfis ?? []).some((rfi) => /paging zone/.test(rfi.description))).toBe(false);
  }, 120_000);
});

describe("KAL-694: a Nyquist phone on the plan is the school's office station", () => {
  it("adds no NQ-T1100 or DDU250 at a school with an NQ-T1000, and still adds both at the other", async () => {
    const { ok } = await twoSchools();
    await paging(ok, "B01", "Bethany");
    await paging(ok, "B02", "Orange");
    await ok("block", "add", "A", "--name", "PH", "--figure", "deskStation", "--category", "Paging");
    await ok("device", "add", "A", "--block", "PH", "--sheet", "B01", "--at", "5,5", "--model", "NQ-T1000");
    const rows = await bomRows(ok);
    const phones = rows.filter((row) => row["Part Number"] === "NQ-T1100");
    const mics = rows.filter((row) => row["Part Number"] === "DDU250");
    expect(phones.map((row) => row.Qty)).toEqual(["1"]);
    expect(mics.map((row) => row.Qty)).toEqual(["1"]);
    expect(phones[0]!.Where).toContain("Orange");
    expect(phones[0]!.Where).not.toContain("Bethany");
  }, 120_000);
});

describe("KAL-694: a LENS-2 base takes up to 14 strobes before Plot adds an expansion", () => {
  async function lensJob(strobes: number): Promise<PlotDocument> {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "A", "--block", "LENS-2", "--sheet", "B01", "--at", "18.9,6.8");
    for (let n = 0; n < strobes; n += 1) await ok("device", "add", "A", "--block", n < 8 ? "ST-I" : "ST-E", "--sheet", "B01", "--at", `${4 + (n % 7)},${3 + Math.floor(n / 7)}`);
    return doc();
  }
  it("adds none for 12 strobes, as Amity's Bethany design, and warns instead of failing", async () => {
    const job = await lensJob(12);
    const plan = lensPlan(lensDevices(job as never));
    expect(plan.added).toEqual([]);
    const psu = systemChecks(job as never).filter((f) => f.key.startsWith("lens:psu"));
    expect(psu.map((f) => f.level)).toEqual(["warn"]);
    expect(psu[0]!.text).toContain("EDC's LENS-2 base takes up to 14 strobes with no expansion, so Plot adds none.");
  }, 180_000);
  it("still adds one past 14 strobes", async () => {
    const job = await lensJob(15);
    expect(lensPlan(lensDevices(job as never)).added.length).toBeGreaterThan(0);
  }, 180_000);
});
