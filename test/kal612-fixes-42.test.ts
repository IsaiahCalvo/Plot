import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { conduitSizeFor, fillSize } from "../src/document/conduit-size.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { siteCableMix } from "../src/document/site-cable-hint.ts";
import { printedGear, shelfUpsPart } from "../src/document/wall-fields/shelf-ups.ts";

/**
 * KAL-612 fixes 42: blind test 2 round 5, items 1 to 10 (cameras 04 and 06, Verkada doors 07, Mercury doors 09). Each
 * test names the item it closes.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-42-"));
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const bom = async (job: string) => rowsOf(await ok("schedule", "show", job, "bom"));

describe("i-PRO cameras (item 1: the switch's false no-camera row)", () => {
  beforeAll(async () => {
    await ok("job", "new", "IP", "--name", "IP", "--systems", "Video Surveillance");
    await ok("closet", "add", "IP", "--floor", "1", "--room", "101");
    await ok("closet", "wall", "IP", "MDF", "--network", "edc");
    for (const at of ["5,5", "7,5", "9,5"]) await ok("device", "add", "IP", "--block", "i-PRO WV-S22500-V3L", "--sheet", "B01", "--at", at, "--closet", "MDF");
  }, 120_000);

  it("gives the switch its i-PRO hours and lists nothing under noRate", async () => {
    const labor = await ok("labor", "show", "IP");
    expect(labor.lines.find((line: any) => line.rate === "ipro.switch")?.qty).toBe(1);
    expect(labor.noRate).toEqual([]);
  }, 60_000);

  it("takes tags split by commas in device set, as pathway add --devices does (item 5)", async () => {
    await ok("device", "set", "IP", "C-1-01,C-1-02", "--cable", "A7");
    const cables = (await ok("device", "list", "IP")).filter((d: any) => d.device !== "C-1-03").map((d: any) => d.cable);
    expect(cables).toEqual(["A7", "A7"]);
  }, 60_000);
});

describe("a Verkada camera closet's shelf UPS (item 2)", () => {
  beforeAll(async () => {
    await ok("job", "new", "VK", "--name", "VK", "--systems", "Video Surveillance");
    await ok("closet", "add", "VK", "--floor", "1", "--room", "101");
    await ok("closet", "wall", "VK", "MDF", "--network", "edc");
    for (const at of ["17,8", "18,8", "19,8", "20,8", "21,8", "22,8"]) await ok("device", "add", "VK", "--block", "CH52-E", "--sheet", "B01", "--at", at, "--closet", "MDF");
  }, 120_000);

  it("prints LENSUPS1500a on G01, as the parts list buys it", async () => {
    const g01 = await ok("page", "show", "VK", "G01");
    const ups = g01.closets.flatMap((closet: any) => closet.boxes).find((box: any) => box.tag === "UPS-1");
    expect(ups.partNumber).toBe("LENSUPS1500a");
    expect((await bom("VK")).find((row) => row.Item === "UPS-1")?.["Part Number"]).toBe("LENSUPS1500a");
  }, 60_000);

  it("keeps LENSUPS1500 in a paging closet, as EDC's paging sales write it", () => {
    const box = { kind: "ups", partNumber: "LENSUPS1500" };
    expect(shelfUpsPart(box, true)).toBe("LENSUPS1500");
    expect(shelfUpsPart(box, false)).toBe("LENSUPS1500a");
    const gear = { wall: [box, { kind: "pagingHead", partNumber: "LENS2" }], closet: { field: [], headEnds: [] } } as never;
    expect(printedGear({} as never, gear)).toBe(gear);
  });
});

describe("site cable and conduit (items 3 and 4, job 06)", () => {
  beforeAll(async () => {
    await ok("job", "new", "PK", "--name", "PK", "--systems", "Video Surveillance");
    await ok("sheet", "plan", "PK", "B01", "--file", AERIAL);
    await ok("sheet", "scale", "PK", "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", "PK", "--floor", "1", "--room", "101");
    await ok("closet", "wall", "PK", "MDF", "--network", "edc");
  }, 120_000);

  it("sizes conduit by NEC Chapter 9 fill, at least EDC's 1-1/2 in branch and 2-1/2 in trunk", () => {
    expect(conduitSizeFor(1)).toBe('1-1/2"');
    expect(conduitSizeFor(2)).toBe('2-1/2"');
    expect(conduitSizeFor(20)).toBe('2-1/2"');
    expect(conduitSizeFor(30)).toBe('3"');
    expect(fillSize(1)).toBe('1/2"');
  });

  it("names the conduit drawn at the wrong size, and pathway size sets the trunk and the branch", async () => {
    await ok("pathway", "add", "PK", "--sheet", "B01", "--kind", "conduit", "--size", '2"', "--points", "16.75,12 29.75,12");
    await ok("pathway", "add", "PK", "--sheet", "B01", "--points", "22,15 22,12", "--joins", "B01/1", "--size", '2"');
    const before = await ok("pathway", "gc", "PK");
    expect(before.resize).toEqual([
      { pathway: "B01/1", drawn: '2"', needs: '2-1/2"', cables: 2 },
      { pathway: "B01/2", drawn: '2"', needs: '1-1/2"', cables: 1 },
    ]);
    expect(before.resizeHint).toMatch(/plot pathway size <job>/);
    await ok("pathway", "size", "PK");
    const after = await ok("pathway", "gc", "PK");
    expect(after.conduit.map((one: any) => one.size)).toEqual(['2-1/2"', '1-1/2"']);
    expect(after.resize).toBeUndefined();
    expect((await ok("pathway", "size", "PK")).changed).toBe(false);
  }, 60_000);

  it("keeps a home run's trade size and counts its feet for the GC", async () => {
    await ok("pathway", "add", "PK", "--sheet", "B01", "--kind", "homeRun", "--size", '1-1/2"', "--points", "17,14 17,18", "--to", "MDF");
    const gc = await ok("pathway", "gc", "PK");
    expect(gc.conduit.find((one: any) => one.size === '1-1/2"').pathways).toContain("B01/3");
  }, 60_000);

  it("offers one site cable when A7 and A8 together buy more boxes than one cable would", async () => {
    for (const at of ["17,8", "18,8", "19,8", "20,8", "21,8"]) await ok("device", "add", "PK", "--block", "CH52-E", "--sheet", "B01", "--at", at, "--closet", "MDF");
    await ok("device", "set", "PK", "C-1-01", "C-1-02", "C-1-03", "--cable", "A8", "--cableLength", "400");
    await ok("device", "set", "PK", "C-1-04", "C-1-05", "--cable", "A7", "--cableLength", "250");
    const mix = siteCableMix(openJob(root, "PK").document as never)!;
    expect(mix).toMatchObject({ outdoor: "A7", farther: "A8", tags: ["C-1-04", "C-1-05"], one: mix.now - 1 });
    const check = await ok("job", "check", "PK");
    expect(check.checks.siteCable.hint).toContain("plot device set <job> C-1-04 C-1-05 --cable A8");
    await ok("device", "set", "PK", "C-1-04", "C-1-05", "--cable", "A8");
    expect(siteCableMix(openJob(root, "PK").document as never)).toBeNull();
  }, 180_000);
});

describe("Verkada doors with an intercom (items 6 to 8, job 07)", () => {
  beforeAll(async () => {
    await ok("job", "new", "RW", "--name", "RW");
    await ok("closet", "add", "RW", "--floor", "1", "--name", "MDF");
    await ok("closet", "wall", "RW", "MDF", "--network", "others");
    await ok("device", "add", "RW", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "5,5", "--location", "Main Entrance");
    await ok("device", "add", "RW", "--block", "CR", "--sheet", "B01", "--typical", "A6", "--at", "9,5", "--location", "Gym");
    await ok("device", "add", "RW", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  }, 120_000);

  it("asks about the entrance first, not every door at the school (item 7)", async () => {
    await ok("sheet", "notes", "RW", "B01", "--add", "The district has Verkada intercoms at some main entrances today.");
    const asks = (await ok("front", "show", "RW")).rfiLog.filter((row: string) => /intercom/.test(row));
    expect(asks).toEqual(["Does CR-1-01 (Main Entrance) already have an intercom? If it does, that door needs only a new door contact. Name any other door with one."]);
  }, 60_000);

  it("runs the door contact of a door its intercom runs (A40) a few feet at the door (item 6)", async () => {
    await ok("device", "add", "RW", "--block", "CR", "--sheet", "B01", "--typical", "A40", "--at", "17,5", "--location", "Front Entrance");
    await ok("closet", "land-all", "RW");
    const row = rowsOf(await ok("schedule", "show", "RW", "cable")).find((cells) => cells.From === "CR-1-03" && cells.Cable === "L3")!;
    expect([row.To, row.Pathway, row.Length]).toEqual(["Video Intercom", "Estimate: at the door", "10 ft"]);
  }, 60_000);

  it("puts the owner's switch of a closet with no wall layout on the shared owner's-switch row (item 8)", async () => {
    await ok("closet", "add", "RW", "--floor", "1", "--name", "IDF 2", "--room", "130", "--wall", "existing", "--backbone", "none");
    await ok("closet", "wall", "RW", "IDF 2", "--network", "others");
    const file = path.join(root, "RW", "RW.plt");
    const doc = JSON.parse(readFileSync(file, "utf8"));
    const idf = doc.closets.find((closet: any) => closet.name === "IDF 2");
    doc.equipment = [...(doc.equipment ?? []), { id: "eq:idf2", kind: "switch", name: "SW-IDF 2", closetId: idf.id, byOthers: true }];
    writeFileSync(file, JSON.stringify(doc));
    const rows = (await bom("RW")).filter((cells) => /Network Switch/.test(cells.Description ?? ""));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ Item: "Network Switch", Description: "Network Switch, the owner's existing PoE switch (by others)", Qty: "2" });
  }, 60_000);
});

describe("Mercury doors and an Aiphone intercom (items 9 and 10, job 09)", () => {
  beforeAll(async () => {
    await ok("job", "new", "OW", "--name", "OW");
    await ok("sheet", "title", "OW", "B01", "--field", "systemsDescription", "--value", "Access Control (MonitorCast)");
    await ok("sheet", "add", "OW", "--section", "B", "--name", "Third Floor Plan", "--floor", "3");
    await ok("closet", "add", "OW", "--floor", "1", "--name", "MDF", "--room", "106");
    await ok("closet", "add", "OW", "--floor", "3", "--room", "312");
    await ok("device", "add", "OW", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A42");
    await ok("device", "add", "OW", "--block", "CR", "--sheet", "B02", "--at", "10,10", "--typical", "A42");
    await ok("device", "add", "OW", "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
    await ok("device", "add", "OW", "--block", "ACP", "--sheet", "B02", "--at", "16,10", "--location", "IT 312");
    await ok("panel", "assign", "OW", "CR-3-01", "--panel", "ACP-3-01");
    await ok("device", "add", "OW", "--block", "IC", "--sheet", "B01", "--at", "12,10", "--typical", "A41");
    await ok("device", "add", "OW", "--block", "DS", "--sheet", "B01", "--at", "14,10", "--model", "IX-MV7-W");
  }, 180_000);

  it("bills one MR52 alone as EDC's 2-door Trove, not a 1502 with a sub (bug L4)", async () => {
    const lines = (await ok("labor", "show", "OW")).lines as { rate: string; devices: string[] }[];
    expect(lines.find((line) => line.rate === "ac.board.mercury0")?.devices).toContain("ACP-3-01");
    expect(lines.some((line) => line.rate === "ac.board.mercury1" && line.devices.includes("ACP-3-01"))).toBe(false);
  }, 60_000);

  it("draws the MR52 on RS-485 alone on the riser, with no patch panel run (bug B1)", async () => {
    const closets = (await ok("riser", "show", "OW")).closets as { closet: string; headEnd: { name: string; rs485?: true }[] }[];
    expect(closets.flatMap((closet) => closet.headEnd).find((head) => head.name === "ACP-3-01")?.rs485).toBe(true);
    expect(closets.flatMap((closet) => closet.headEnd).find((head) => head.name === "ACP-1-01")?.rs485).toBeUndefined();
  }, 60_000);

  it("names the board on the Blocks row by its maker and order code, as Head End does (bug B3)", async () => {
    const acp = (await bom("OW")).filter((cells) => cells.Item === "ACP").map((cells) => `${cells.Manufacturer} ${cells["Part Number"]}`);
    expect(acp).toContain("i-PRO MC-MR52-S3B");
  }, 60_000);

  it("buys the intercom door's strike as an HES 1006 allowance, not by others (item 9)", async () => {
    const strike = (await bom("OW")).find((cells) => cells.Item === "A41" && cells.Manufacturer === "HES");
    expect(strike).toMatchObject({ Manufacturer: "HES", "Part Number": "1006-630", Description: "Electric Strike, fail secure, recessed (allowance)" });
  }, 60_000);

  it("moves the master station's cable with the door station's, both ways, and leaves a typed one (bug B2)", async () => {
    const station = async () => (await ok("device", "list", "OW")).find((d: any) => d.device === "DS-1-01").cable;
    expect(await station()).toBe("A1");
    await ok("device", "set", "OW", "IC-1-01", "--cable", "A4");
    expect(await station()).toBe("A4");
    await ok("device", "set", "OW", "IC-1-01", "--cable", "A1");
    expect(await station()).toBe("A1");
    await ok("device", "set", "OW", "DS-1-01", "--cable", "2xA1");
    await ok("device", "set", "OW", "IC-1-01", "--cable", "A4");
    expect(await station()).toBe("(2)A1");
  }, 120_000);
});
