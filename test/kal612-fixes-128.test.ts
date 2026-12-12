import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 128 (blind test set 8: intrusion and panic).
 * - Item 1, jobs 02 and 03: a wired panic button on a DSC or Bosch zone (I32, I31); DB on a wired panic is no wireless
 *   sensor, and PB shows on the Intrusion Zone Schedule and gets labor.
 * - Item 2, job 03: a DSC or Bosch panel with no free zone gets its expanders by itself.
 * - Item 3, job 02: Bosch B9512G, B208, B942, motion, contact and panic Typicals (I26 to I31) and `job alarm <job> bosch`.
 * - Item 4, job 04: a tamper switch Typical (E5) on a panel input, drawn and labored as a tamper switch, not a door.
 * - Item 5, job 02: `gear set` sets a Block expander's Model, and the gear list follows a swapped B208.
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
type Line = { rate: string; qty: number; hours: number | null; devices: string[]; task: string };
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const zoneOf = async (job: string, tag: string): Promise<Cells | undefined> => (await rows(job, "intrusion")).find((row) => row.cells["Point Name"]?.startsWith(tag))?.cells;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f128-"));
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
async function contacts(job: string, count: number): Promise<void> {
  for (let n = 0; n < count; n += 1) await ok("device", "add", job, "--block", "DPC", "--sheet", "B01", "--at", `${2 + (n % 10)},${3 + Math.floor(n / 10)}`);
}

describe("the new library Typicals pass the checker", { timeout: 240_000 }, () => {
  it("copies I26 to I32 and E5 with no circuit or wiring findings", async () => {
    await ok("job", "new", "L", "--name", "L");
    for (const code of ["I26", "I27", "I28", "I29", "I30", "I31", "I32", "E5"]) {
      const made = await ok("typical", "new", "L", "--from-library", code);
      const job = (await ok("check", "L", made.code ?? made.typical ?? code)) as { results?: { circuit: unknown[]; wiring: unknown[] }[] } & { circuit?: unknown[]; wiring?: unknown[] };
      const checked = job.results ?? [job];
      for (const one of checked) {
        expect(one.circuit ?? []).toEqual([]);
        expect(one.wiring ?? []).toEqual([]);
      }
    }
  });

  it("titles E5 as a tamper switch, not a door", async () => {
    await ok("job", "new", "T", "--name", "T");
    await ok("typical", "new", "T", "--from-library", "E5");
    const list = (await ok("typical", "list", "T")) as { typical: string; heading: string }[];
    const e5 = list.find((one) => one.heading.includes("E5"))!;
    expect(e5.heading).toMatch(/^Tamper Switch Type E5 /);
    expect(e5.heading).not.toContain("Door Type");
  });
});

describe("item 1: a wired panic button on a DSC zone", { timeout: 240_000 }, () => {
  it("lands PB and DB on I32 on zones, lists them and labors them as panic buttons", async () => {
    await alarmJob("P", "dsc");
    await ok("device", "add", "P", "--block", "PB", "--sheet", "B01", "--at", "4,4", "--typical", "I32");
    await ok("device", "add", "P", "--block", "DB", "--sheet", "B01", "--at", "5,4", "--typical", "I32");
    const pb = await zoneOf("P", "PB-1-01");
    const db = await zoneOf("P", "DB-1-01");
    expect(pb?.["Panel/Expander and Input"]).toMatch(/^BP-1-01 Z\d/);
    expect(db?.["Panel/Expander and Input"]).toMatch(/^BP-1-01 Z\d/);
    const zones = await rows("P", "intrusion");
    expect(zones[0]!.heading).toBe("Zones (Door Contacts, Motion Sensors and Panic Buttons)");
    const labor = (await ok("labor", "show", "P")) as { lines: Line[]; noRate: { devices?: string[] }[] };
    const panic = labor.lines.find((line) => line.rate === "ac.alarm.point" && line.devices.includes("PB-1-01"))!;
    expect(panic.task.toLowerCase()).toContain("panic button");
    expect(panic.devices).toContain("DB-1-01");
    expect(JSON.stringify(labor.noRate)).not.toContain("PB-1-01");
    const check = JSON.stringify(await ok("job", "check", "P"));
    expect(check).not.toMatch(/No wireless hub|pairs with nothing/);
  });

  it("does not call a DB on Verkada's wired AX11 panic (I14) a wireless sensor", async () => {
    await ok("job", "new", "V", "--name", "V");
    await ok("closet", "add", "V", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "V", "--block", "DB", "--sheet", "B01", "--at", "4,4", "--typical", "I14");
    const check = JSON.stringify(await ok("job", "check", "V"));
    expect(check).not.toMatch(/No wireless hub|pairs with nothing/);
    expect((await zoneOf("V", "DB-1-01"))?.["Panel/Expander and Input"]).toBe("AX11 input");
  });
});

describe("item 2: DSC expanders added as zones fill", { timeout: 240_000 }, () => {
  it("adds two HSM2108s for 18 contacts on an HS2128, lists, buys, hangs and labors them", async () => {
    await alarmJob("E", "dsc");
    await contacts("E", 18);
    const zones = await rows("E", "intrusion");
    expect(JSON.stringify(zones)).not.toContain("No free zone");
    const added = zones.filter((row) => row.cells["Block Tag"] === "BE");
    expect(added.map((row) => row.cells["Point Name"])).toEqual(["BE-1-01", "BE-1-02"]);
    expect(added[0]!.cells["Panel/Expander and Input"]).toBe("BP-1-01 Corbus (auto)");
    expect(added[0]!.cells["Block Type"]).toContain("HSM2108");
    expect(zones.filter((row) => /^BE-1-0[12] Z\d$/.test(row.cells["Panel/Expander and Input"]!.replace(" (auto)", ""))).length).toBe(10);
    const bom = (await rows("E", "bom")).find((row) => row.cells["Part Number"] === "HSM2108")!;
    expect(bom.cells).toMatchObject({ Manufacturer: "DSC", Qty: "2", Where: "BE-1-01, BE-1-02 (added)" });
    const gear = JSON.stringify(await ok("gear", "list", "E", "MDF"));
    expect(gear).toContain("BE-1-01");
    expect(gear).toContain("HSM2108");
    const labor = (await ok("labor", "show", "E")) as { lines: Line[] };
    const expander = labor.lines.find((line) => line.rate === "ac.alarm.expander")!;
    expect(expander).toMatchObject({ qty: 2, devices: ["BE-1-01", "BE-1-02"] });
    expect(labor.lines.find((line) => line.rate === "ac.alarm.bus")!.devices).toEqual(expect.arrayContaining(["BE-1-01", "BE-1-02"]));
  });

  it("adds none while a placed expander still has a free zone", async () => {
    await alarmJob("F", "dsc");
    await ok("device", "add", "F", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--location", "MDF");
    await contacts("F", 12);
    const zones = await rows("F", "intrusion");
    expect(zones.filter((row) => row.cells["Block Tag"] === "BE").map((row) => row.cells["Point Name"])).toEqual(["BE-1-01"]);
    expect((await rows("F", "bom")).some((row) => (row.cells.Where ?? "").includes("(added)"))).toBe(false);
  });
});

describe("item 3: a Bosch B9512G alarm", { timeout: 240_000 }, () => {
  it("moves the alarm to Bosch and numbers an added B208's points from 11", async () => {
    await alarmJob("B", "bosch");
    expect((await ok("job", "alarm", "B")).alarm).toBe("bosch");
    await contacts("B", 10);
    await ok("device", "add", "B", "--block", "MS", "--sheet", "B01", "--at", "3,6");
    await ok("device", "add", "B", "--block", "DB", "--sheet", "B01", "--at", "4,6", "--typical", "I31");
    const zones = await rows("B", "intrusion");
    // DB-1-01 sorts before DPC-1-01, so the panic button takes the panel's first point.
    const first = zones.find((row) => row.cells["Point Name"] === "DB-1-01")!.cells;
    expect(first).toMatchObject({ Zone: "1", "Panel/Expander and Input": "BP-1-01 P1 (auto)" });
    const onExpander = zones.filter((row) => /^BE-1-01 P\d/.test(row.cells["Panel/Expander and Input"] ?? ""));
    expect(onExpander.length).toBe(4);
    expect(onExpander[0]!.cells.Zone).toBe("11");
    expect(onExpander[0]!.cells["Panel/Expander and Input"]).toBe("BE-1-01 P1 (auto)");
    const expander = zones.find((row) => row.cells["Point Name"] === "BE-1-01")!;
    expect(expander.heading).toBe("SDI2 and Output Blocks (Expanders, Keypads and Sirens)");
    expect(expander.cells["Panel/Expander and Input"]).toBe("BP-1-01 SDI2 (auto)");
    expect(expander.cells["Block Type"]).toContain("B208");
    expect(zones.find((row) => row.cells["Point Name"] === "BP-1-01")!.cells["Block Type"]).toContain("B9512G");
    const bom = (await rows("B", "bom")).find((row) => row.cells["Part Number"] === "B208")!;
    expect(bom.cells).toMatchObject({ Manufacturer: "Bosch", Qty: "1" });
  });

  it("moves Verkada's AX11 panic (I14) to the Bosch panic with the job", async () => {
    await alarmJob("X", "dsc");
    await ok("device", "add", "X", "--block", "PB", "--sheet", "B01", "--at", "4,4", "--typical", "I14");
    const moved = await ok("job", "alarm", "X", "bosch");
    expect(moved.devices).toContain("PB-1-01");
    expect((await zoneOf("X", "PB-1-01"))?.["Panel/Expander and Input"]).toMatch(/^BP-1-01 P\d/);
  });
});

describe("item 4: a tamper switch on a cabinet door", { timeout: 240_000 }, () => {
  it("lands on a panel input, reads Tamper Switches on the riser and takes alarm rows, not door rows", async () => {
    await ok("job", "new", "W", "--name", "W");
    await ok("closet", "add", "W", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "W", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "W", "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("device", "add", "W", "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", "5,5");
    const e5 = await ok("typical", "new", "W", "--from-library", "E5");
    await ok("block", "add", "W", "--name", "TS", "--figure", "contact", "--prefix", "TS", "--category", "Doors", "--typical", e5.code ?? "E5");
    for (const x of ["7", "7.5"]) await ok("device", "add", "W", "--block", "TS", "--sheet", "B01", "--at", `${x},8.5`, "--location", "MDF rack");
    const cables = (await rows("W", "cable")).filter((row) => row.cells.From?.startsWith("TS-"));
    expect(cables.length).toBe(2);
    expect(cables[0]!.cells.To).toMatch(/^ACP-1-01/);
    expect(cables[0]!.cells.Terminations).toMatch(/Input/);
    const riser = JSON.stringify(await ok("riser", "show", "W"));
    expect(riser).toContain("To Tamper Switches (Typ. of 2)");
    expect(riser).not.toMatch(/To Doors \(Typ\. of 2\)/);
    const labor = (await ok("labor", "show", "W")) as { lines: Line[] };
    const mine = labor.lines.filter((line) => line.devices.some((tag) => tag.startsWith("TS-")));
    expect(mine.map((line) => line.rate).every((rate) => rate.startsWith("ac.alarm."))).toBe(true);
    expect(mine.find((line) => line.rate === "ac.alarm.point")).toMatchObject({ task: "Tamper switch, mount", qty: 2 });
  });
});

describe("item 4: block find names the tamper switch", { timeout: 120_000 }, () => {
  it("offers E5 as a contact tagged TS", async () => {
    await ok("job", "new", "K", "--name", "K");
    const found = await ok("block", "find", "K", "tamper switch");
    expect(found.library).toEqual(expect.arrayContaining([expect.objectContaining({ code: "E5", figure: "contact", prefix: "TS", category: "Doors" })]));
  });
});

describe("item 5: gear set on an alarm expander Block", { timeout: 240_000 }, () => {
  it("sets the expander's Model, and the gear list draws the B208", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("closet", "add", "G", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "G", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "G", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("device", "add", "G", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--location", "MDF");
    const before = JSON.stringify(await ok("gear", "list", "G", "MDF"));
    expect(before).toContain("BE32");
    const set = await ok("gear", "set", "G", "MDF", "BE-1-01", "--model", "B208", "--maker", "Bosch");
    expect(set.note).toContain("Bosch B208");
    const listed = (await ok("device", "list", "G")) as { device: string; fields: Cells }[];
    expect(listed.find((one) => one.device === "BE-1-01")!.fields.model).toBe("Bosch B208");
    const after = (await ok("gear", "list", "G", "MDF")) as { closets: { boxes: { tag: string; maker: string; model: string }[] }[] };
    expect(after.closets[0]!.boxes.find((box) => box.tag === "BE-1-01")).toMatchObject({ maker: "Bosch", model: "B208" });
    expect(await fails("gear", "set", "G", "MDF", "BE-1-01", "--model", "B208", "--units", "2")).toContain("is a Block on the plan");
  });

  it("keeps the B208 a swapped Typical names in the gear list", async () => {
    await ok("job", "new", "H", "--name", "H");
    await ok("closet", "add", "H", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "H", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "H", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("device", "add", "H", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--location", "MDF");
    const be = ((await ok("device", "list", "H")) as { device: string; typical: string }[]).find((one) => one.device === "BE-1-01")!;
    await ok("typical", "swap-part", "H", be.typical, "1", "--as", "Bosch B208");
    const after = (await ok("gear", "list", "H", "MDF")) as { closets: { boxes: { tag: string; maker: string; model: string }[] }[] };
    expect(after.closets[0]!.boxes.find((box) => box.tag === "BE-1-01")).toMatchObject({ maker: "Bosch", model: "B208" });
  });
});

describe("item 1 and 2 on a two-floor job (blind test set 8 job 03)", { timeout: 240_000 }, () => {
  it("makes a new DB a wired panic on DSC, names it in the sensor row and hangs an added expander in each floor's closet", async () => {
    await alarmJob("R", "dsc");
    const sheet = (await ok("sheet", "add", "R", "--section", "B", "--name", "Second Floor Plan", "--floor", "2")) as { sheet?: string; id?: string };
    const upstairs = sheet.sheet ?? sheet.id ?? "B02";
    await ok("closet", "add", "R", "--floor", "2", "--name", "IDF-2");
    await ok("closet", "spot", "R", "IDF-2", "--sheet", upstairs, "--at", "8,8");
    // 15 contacts and the panic button fill the panel and one expander on floor 1; Plot adds a second only as zones run
    // out, and hangs it in the closet the next point's cable runs to.
    await contacts("R", 15);
    await ok("device", "add", "R", "--block", "DB", "--sheet", "B01", "--at", "4,9");
    for (const x of ["3", "4"]) await ok("device", "add", "R", "--block", "DPC", "--sheet", upstairs, "--at", `${x},3`);
    const zones = await rows("R", "intrusion");
    const db = zones.find((row) => row.cells["Point Name"] === "DB-1-01")!.cells;
    // Names its part, as the other zone rows do: set 8 job 03 SE-705A names each point's device (owner OK 2026-12-02).
    expect(db["Block Type"]).toBe("Wired Panic Button (Potter HUSD-15BL)");
    // DB-1-01 sorts before DPC-1-01, so it takes the panel's first zone and DPC-1-08 the added expander's.
    expect(db["Panel/Expander and Input"]).toBe("BP-1-01 Z1 (auto)");
    expect(zones.find((row) => row.cells["Point Name"] === "DPC-1-08")!.cells["Panel/Expander and Input"]).toBe("BE-1-01 Z1 (auto)");
    const added = zones.filter((row) => row.cells["Block Tag"] === "BE").map((row) => [row.cells["Point Name"], row.cells.Location]);
    expect(added).toEqual([["BE-1-01", expect.stringContaining("MDF")], ["BE-2-01", expect.stringContaining("IDF-2")]]);
    expect(zones.filter((row) => (row.cells["Panel/Expander and Input"] ?? "").startsWith("BE-2-01 Z")).map((row) => row.cells["Point Name"])).toEqual(["DPC-2-01", "DPC-2-02"]);
    expect(JSON.stringify(await ok("gear", "list", "R", "IDF-2"))).toContain("BE-2-01");
    const labor = (await ok("labor", "show", "R")) as { lines: Line[] };
    expect(labor.lines.find((line) => line.rate === "ac.alarm.point")!.task).toBe("Alarm sensor (motion sensor, contact or panic button), mount");
    expect(JSON.stringify(await ok("job", "check", "R"))).not.toMatch(/No wireless hub|No free zone/);
  });
});
