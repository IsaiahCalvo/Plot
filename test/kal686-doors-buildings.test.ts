import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";

/**
 * KAL-686, from blind tests 01 (Lopatcong MS, access control) and 04 (Amity, paging and LENS).
 * EDC's Lopatcong layout has one door where two readers sit on both sides of the 7th wing door; Amity's reports
 * give each school its own main closet; Amity's two schools each have their own paging head end.
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function job(name: string): Promise<{ ok: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-686-"));
  const ok = async (...argv: string[]) => {
    const reply = (await runCommand(root, argv)) as any;
    expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
    return reply.result;
  };
  await ok("job", "new", name, "--name", name);
  const doc = () => parsePlot(readFileSync(path.join(root, name, `${name}.plt`), "utf8"));
  return { ok, doc };
}

const landings = async (ok: (...argv: string[]) => Promise<any>) =>
  ((await ok("panel", "show", "L", "ACP-1-01")).landings as { door: string; port: number }[]).map((landing) => [landing.door, landing.port]);

describe("KAL-686: two readers at one door", () => {
  it("makes a Door Block with a reader on each side one door, the second reader on its own port", async () => {
    const { ok } = await job("L");
    await ok("closet", "add", "L", "--floor", "1");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "L", "--block", "D", "--sheet", "B01", "--at", "20,20");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "20,19.7", "--typical", "A6");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "20,20.3", "--typical", "A6");
    // It was one door on one port, and the second reader landed nowhere.
    expect(await landings(ok)).toEqual([["D-1-01", 1], ["D-1-01 Exit", 2]]);
    const doorRows = (await ok("schedule", "show", "L", "door")).rows as { Tag: string }[];
    expect(doorRows.map((row) => row.Tag)).toEqual(["D-1-01"]);
  }, 120_000);

  it("takes the reader whose words say exit as the exit reader", async () => {
    const { ok } = await job("L");
    await ok("closet", "add", "L", "--floor", "1");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "L", "--block", "D", "--sheet", "B01", "--at", "20,20", "--door", "104");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "20,19.7", "--typical", "A6", "--description", "Exit reader");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "20,20.3", "--typical", "A6");
    const show = (await ok("panel", "show", "L", "ACP-1-01")).landings as { door: string; tags?: string; lead?: string }[];
    expect(show.map((landing) => landing.door)).toEqual(["104", "104 Exit"]);
    expect(JSON.stringify(show[1])).toContain("CR-1-01");
  }, 120_000);

  it("keeps two typed door names apart, and Issue says how to join them", async () => {
    const { ok, doc } = await job("L");
    await ok("closet", "add", "L", "--floor", "1");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "L", "--block", "D", "--sheet", "B01", "--at", "20,20");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "20,19.7", "--typical", "A6", "--door", "7th Wing North");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "20,20.3", "--typical", "A6", "--door", "7th Wing South");
    expect((await landings(ok)).map(([door]) => door)).toEqual(["7th Wing North", "7th Wing South"]);
    const texts = setWarnings(doc() as never).map((warning) => setWarningText(warning));
    expect(texts).toContain(
      "CR-1-01 and CR-1-02 sit at door D-1-01, but their Door fields name 7th Wing North and 7th Wing South, so the set prints three doors there. If they read in and out of D-1-01, clear their Door fields: Plot makes one door, and the second reader reads out.",
    );
    // Cleared, they join the Door Block: no warning, one door that reads in and out.
    await ok("device", "set", "L", "CR-1-01", "CR-1-02", "--door", "");
    expect(await landings(ok)).toEqual([["D-1-01", 1], ["D-1-01 Exit", 2]]);
    expect(setWarnings(doc() as never).filter((warning) => warning.kind === "readerByDoor")).toEqual([]);
  }, 120_000);
});

/** Two schools at two addresses, each plan its own site: Amity's Bethany and Orange (blind test 04). */
async function twoSchools(name: string) {
  const made = await job(name);
  await made.ok("sheet", "add", name, "--section", "B", "--floor", "1");
  for (const [sheet, building, address] of [["B01", "Bethany", "190 Main St"], ["B02", "Orange", "25 Ridge Rd"]] as const) {
    await made.ok("sheet", "building", name, sheet, "--building", building);
    await made.ok("sheet", "own-site", name, sheet);
    await made.ok("sheet", "title", name, sheet, "--field", "address", "--value", address);
  }
  return made;
}

describe("KAL-686: each separate site's first closet is its own MDF", () => {
  it("names a second school's first closet MDF, and its next IDF 1", async () => {
    const { ok } = await twoSchools("A");
    await ok("closet", "add", "A", "--floor", "1", "--building", "Bethany");
    await ok("riser", "sites", "A", "separate");
    await ok("closet", "add", "A", "--floor", "1", "--building", "Orange");
    await ok("closet", "add", "A", "--floor", "1", "--building", "Orange");
    const names = ((await ok("closet", "list", "A")).closets as { name: string; building?: string }[]).map((closet) => `${closet.name}, ${closet.building}`);
    // Orange's first closet was IDF 1.
    expect(names).toEqual(["MDF, Bethany", "MDF, Orange", "IDF 1, Orange"]);
  }, 120_000);

  it("keeps one MDF on a campus: a second building's first closet is IDF 1", async () => {
    const { ok } = await job("C");
    await ok("sheet", "add", "C", "--section", "B", "--floor", "1");
    await ok("sheet", "building", "C", "B01", "--building", "Main");
    await ok("sheet", "building", "C", "B02", "--building", "Gym");
    await ok("closet", "add", "C", "--floor", "1", "--building", "Main");
    await ok("closet", "add", "C", "--floor", "1", "--building", "Gym");
    const names = ((await ok("closet", "list", "C")).closets as { name: string }[]).map((closet) => closet.name);
    expect(names).toEqual(["MDF", "IDF 1"]);
  }, 120_000);
});

describe("KAL-686: a classroom station runs to its own school's head end", () => {
  it("homes Orange's station to Orange's MDF, on Orange's bridge from port 1", async () => {
    const { ok, doc } = await twoSchools("P");
    await ok("riser", "sites", "P", "separate");
    for (const [sheet, building] of [["B01", "Bethany"], ["B02", "Orange"]] as const) {
      await ok("closet", "add", "P", "--floor", "1", "--building", building, "--name", "MDF");
      await ok("closet", "spot", "P", `MDF, ${building}`, "--sheet", sheet, "--at", "18,7");
      await ok("device", "add", "P", "--block", "PA", "--sheet", sheet, "--at", "18.9,6.8", "--typical", "V17");
      await ok("device", "add", "P", "--block", "SPK", "--sheet", sheet, "--at", "10,10", "--typical", "V14");
    }
    const job = doc();
    const table = setScheduleOf(job, "cable");
    const at = (header: string) => table.columns.findIndex((column) => column.header === header);
    const orange = job.devices.find((d) => d.name === "SPK-1-01" && d.placement.kind === "placed" && d.placement.sheetId === "B2")!;
    const rows = table.groups.flatMap((g) => g.rows).filter((row) => row.deviceIds[0] === orange.id && row.cells.includes("U5"));
    expect(rows.length).toBe(1);
    expect(rows[0]!.cells[at("Termination Location")]).toContain("Orange");
    expect(rows[0]!.cells[at("To")]).toBe("NQ-E7030 Bridge 1, Port 1");
  }, 120_000);
});
