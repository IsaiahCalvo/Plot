import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { nextTypicalNumber } from "../src/document/typicals.ts";
import { aimTurns } from "../src/agent/device-aim.ts";
import { openJob } from "../src/agent/session.ts";
import { parseArgs } from "../src/agent/args.ts";
import { COFFEE_BAR_EACH, roomKind, roomTakes, stackedRoomWords } from "../src/document/camera-room-rules.ts";
import { setWarningText } from "../src/document/issue-checks.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { poeWattsOf } from "../src/document/systems/poe-check.ts";
import { MADISON_550_CAMERAS, generateTypical } from "../src/document/typical-gen/index.ts";

/**
 * Blind test set 7 round 1, group 115 (KAL-612 fixes 115): /mnt/project-files/blind-test-7/round-1-summary.md and the
 * four jobs' plot-result/gaps.md. Room counts for serveries, stores and coffee bars (job 01), aiming many cameras at once
 * (jobs 03, 04), doors by their printed number and a batch move (job 01), comma tag lists with building names (03, 04),
 * the plan's printed scale claim (03), the PoE clock label and an owner's existing switch (03), the camera detail's cable
 * label size and a second copy of a library Typical (03), the A51 strike door and E4 local door alarm (04, 02), and the
 * fiber backbone hint's words (04).
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f115-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
const fails = async (...a: string[]): Promise<string> => {
  const r = await reply(...a);
  expect(r.ok, JSON.stringify(r)).toBe(false);
  return String(r.error);
};
const deviceAt = (job: string, tag: string) => {
  const device = openJob(root, job).document.devices.find((one) => one.name === tag)!;
  return device.placement.kind === "placed" ? { x: device.placement.xIn, y: device.placement.yIn, deg: device.rotationDeg ?? 0, door: device.fields?.door } : null;
};

describe("room counts for a dining floor (item 1)", () => {
  it("names a servery, a company store and a coffee bar; a bare STORE, RETAIL, KITCHEN or WORK CAFE takes no count", () => {
    expect(roomKind("SERVERY NORTH")).toBe("servery");
    expect(roomKind("COMPANY STORE")).toBe("store");
    expect(roomKind("COFFEE BAR")).toBe("coffee bar");
    for (const name of ["STORE", "RETAIL", "RETAIL NORTH", "KITCHEN", "WORK CAFE", "PANTRY"]) expect(roomKind(name), name).toBeNull();
  });

  it("counts Schneider's job 01 rooms: a dome each 250 sq ft in a servery, a camera each 150 sq ft in a store, 2 at a coffee bar", () => {
    expect(roomTakes("servery", { sqFt: 2000, longFt: 70 })).toBe(8);
    expect(roomTakes("servery", { sqFt: 1000, longFt: 34 })).toBe(4);
    expect(roomTakes("store", { sqFt: 570, longFt: 24 })).toBe(4);
    expect(roomTakes("coffee bar", { sqFt: 300, longFt: 20 })).toBe(COFFEE_BAR_EACH);
  });

  it("reads a name stacked on two lines as one room, and leaves other kinds as they were", () => {
    const w = (text: string, x0: number, y0: number) => ({ text, x0, y0, x1: x0 + text.length * 0.1, y1: y0 + 0.1 });
    const joined = stackedRoomWords([w("COFFEE", 10, 5), w("BAR", 10.15, 5.14), w("CORRIDOR", 20, 5), w("10L08", 20.15, 5.14)]);
    expect(joined.map((one) => one.text).sort()).toEqual(["10L08", "COFFEE BAR", "CORRIDOR"]);
  });
});

describe("aiming many cameras at once (item 2)", () => {
  const cam = (name: string, xIn: number, yIn: number) => ({ name, placement: { kind: "placed", sheetId: "s1", xIn, yIn } }) as never;
  const row = [cam("C-1", 10, 5), cam("C-2", 20, 5), cam("C-3", 30, 5)];
  const args = (...a: string[]) => parseArgs(a);

  it("--along aims each at the next named and the last back down the corridor", () => {
    expect(aimTurns(row, args("--along"))).toEqual([90, 90, 270]);
  });

  it("--at faces a spot and --away faces out from it", () => {
    expect(aimTurns(row, args("--at", "20,15"))).toEqual([135, 180, 225]);
    expect(aimTurns(row, args("--away", "20,15"))).toEqual([315, 0, 45]);
  });

  it("takes one way to aim, and --along needs two Devices", () => {
    expect(() => aimTurns(row, args("--deg", "90", "--along"))).toThrow(/Give one of/);
    expect(() => aimTurns([row[0]!], args("--along"))).toThrow(/two or more/);
  });
});

/** A 36 x 24 in plan at 1/8" = 1'-0" that prints two door tags, 101A twice-free and 102, and a room name. */
async function doorPlan(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText(`FIRST FLOOR PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  page.drawText("101A", { x: 600, y: 800, size: 14, font });
  page.drawText("102", { x: 1400, y: 800, size: 14, font });
  page.drawText("CLASSROOM 103", { x: 1800, y: 900, size: 14, font });
  writeFileSync(file, await pdf.save());
  return file;
}

describe("doors by their printed number, a batch move and aiming them (items 2 and 3)", () => {
  let plan = "";
  beforeAll(async () => {
    plan = await doorPlan(path.join(root, "doors.pdf"));
    await run("job", "new", "D", "--name", "D");
    await run("sheet", "plan", "D", "B01", "--file", plan);
  }, 120_000);

  it("drops one Device on each door tag the plan prints, its Door set, and names a number it does not print", async () => {
    const out = await run("device", "add", "D", "--block", "CR", "--sheet", "B01", "--doors", "101A,102,999");
    expect(out.notOnPlan).toEqual(["999"]);
    const a = deviceAt("D", "CR-1-01")!;
    const b = deviceAt("D", "CR-1-02")!;
    expect([a.door, b.door]).toEqual(["101A", "102"]);
    // 800 pt apart on the PDF; on the same line.
    expect(b.x).toBeGreaterThan(a.x + 3);
    expect(Math.abs(b.y - a.y)).toBeLessThan(0.05);
  }, 120_000);

  it("refuses --doors with --at, and a list the plan prints none of", async () => {
    expect(await fails("device", "add", "D", "--block", "CR", "--sheet", "B01", "--doors", "101A", "--at", "5,5")).toMatch(/takes no --at/);
    expect(await fails("device", "add", "D", "--block", "CR", "--sheet", "B01", "--doors", "998,999")).toMatch(/does not print 998, 999/);
  }, 120_000);

  it("moves many Devices in one step from a list, and refuses one named twice", async () => {
    const list = path.join(root, "moves.json");
    writeFileSync(list, JSON.stringify([{ device: "CR-1-01", at: "6,6" }, { device: "CR-1-02", by: "1,0" }]));
    const before = deviceAt("D", "CR-1-02")!;
    const out = await run("device", "move", "D", "--from", list);
    expect(out.label).toBe("Move 2 Devices");
    expect(deviceAt("D", "CR-1-01")).toMatchObject({ x: 6, y: 6 });
    expect(deviceAt("D", "CR-1-02")!.x).toBeCloseTo(before.x + 1, 5);
    writeFileSync(list, JSON.stringify([{ device: "CR-1-01", at: "6,6" }, { device: "CR-1-01", at: "7,7" }]));
    expect(await fails("device", "move", "D", "--from", list)).toMatch(/twice/);
  }, 120_000);

  it("aims a row of Devices down their run in one step", async () => {
    await run("device", "move", "D", "CR-1-02", "--to", "16,6");
    const out = await run("device", "aim", "D", "CR-1-01,CR-1-02", "--along");
    expect(out.aimed).toEqual([{ tag: "CR-1-01", deg: 90 }, { tag: "CR-1-02", deg: 270 }]);
    expect(deviceAt("D", "CR-1-01")!.deg).toBe(90);
    expect(deviceAt("D", "CR-1-02")!.deg).toBe(270);
  }, 120_000);
});

describe("the plan's printed scale claim (item 5)", () => {
  beforeAll(async () => {
    await run("job", "new", "P", "--name", "P");
    await run("sheet", "plan", "P", "B01", "--file", await doorPlan(path.join(root, "scale.pdf")), "--printed", `1/16" = 1'-0"`);
  }, 120_000);

  it("a measure that makes the plan another scale says so and names the step that fixes the note", async () => {
    // The page box is 240 ft at 1/8"; read as 1/16" it would be 480 ft. Measure it as 240 ft.
    const words = await run("plan", "text", path.join(root, "scale.pdf"), "--find", "FIRST", "--job", "P", "--sheet", "B01");
    expect(words.count).toBe(1);
    const sheet = openJob(root, "P").document.sections.flatMap((s) => s.sheets).find((s) => s.kind === "plan")!;
    const u = sheet.viewport.underlay!;
    const k = u.placement.widthIn / u.source.width;
    const from = `${u.placement.xIn + 216 * k},${u.placement.yIn + (24 * 72 - 216) * k}`;
    const to = `${u.placement.xIn + (216 + 240 * 9) * k},${u.placement.yIn + (24 * 72 - 216) * k}`;
    const out = await run("sheet", "scale", "P", "B01", "--from", from, "--to", to, "--length", "240'");
    expect(out.printedHint).toMatch(/plan says 1\/16" = 1'-0", but your line makes it 1\/8" = 1'-0"/);
    expect(out.printedHint).toMatch(/--printed/);
  }, 120_000);

  it("--printed alone changes the claim, and none drops it", async () => {
    await run("sheet", "scale", "P", "B01", "--printed", `1/8" = 1'-0"`);
    const printed = () => openJob(root, "P").document.sections.flatMap((s) => s.sheets).find((s) => s.kind === "plan")!.viewport.underlay!.source.printed;
    expect(printed()).toBeCloseTo(1 / 96, 6);
    await run("sheet", "scale", "P", "B01", "--printed", "none");
    expect(printed()).toBeUndefined();
    expect(await fails("sheet", "scale", "P", "B01", "--printed", "big")).toMatch(/--printed takes/);
  }, 120_000);
});

describe("comma tag lists with building names (item 4)", () => {
  beforeAll(async () => {
    await run("job", "new", "S", "--name", "S");
    await run("sheet", "add", "S", "--section", "B", "--floor", "1");
    await run("sheet", "building", "S", "B01", "--building", "Upton MS");
    await run("sheet", "building", "S", "B02", "--building", "Brown ES");
    for (const sheet of ["B01", "B01", "B01", "B02", "B02"]) await run("device", "add", "S", "--block", "C", "--sheet", sheet, "--at", "5,5");
  }, 120_000);

  it("a bare tag after a building-named one is that building's, even when the shell split the building's name", async () => {
    await run("device", "set", "S", "Upton", "MS/C-1-01,C-1-03", "--description", "Upton pair");
    const set = openJob(root, "S").document.devices.filter((one) => one.description === "Upton pair");
    expect(set).toHaveLength(2);
    expect(await fails("device", "set", "S", "C-1-01,C-1-02", "--description", "x")).toMatch(/more than one building/);
  }, 120_000);

  it("device status takes a comma list", async () => {
    await run("device", "status", "S", "Brown ES/C-1-01,C-1-02", "existing");
    const rows = ((await run("device", "list", "S")) as { sheet: string; status: string }[]).map((one) => `${one.sheet} ${one.status}`);
    expect(rows.filter((one) => one.endsWith("existing"))).toEqual(["B02 existing", "B02 existing"]);
  }, 120_000);
});

describe("PoE: a camera mount is no clock, and an owner's existing switch (item 6)", () => {
  it("reads Sapling's SBP 3000 clocks as 15.4 W and a Hanwha SBP mount as no clock", async () => {
    await run("job", "new", "W", "--name", "W");
    await run("device", "add", "W", "--block", "C", "--sheet", "B01", "--at", "5,5", "--model", "Hanwha PNM-9022V with SBP-300WM");
    await run("device", "add", "W", "--block", "C", "--sheet", "B01", "--at", "6,5", "--model", "Sapling SBP-3100");
    const doc = openJob(root, "W").document as never as { devices: never[] };
    const watts = doc.devices.map((d) => poeWattsOf(doc as never, d));
    expect(watts[0]).not.toBe(15.4);
    expect(watts[1]).toBe(15.4);
  }, 120_000);

  it("holds an existing closet's switch by others to no guessed budget, and a new closet's still to 110 W", async () => {
    await run("job", "new", "X", "--name", "X");
    await run("sheet", "scale", "X", "B01", "--scale", '1" = 40\'-0"');
    await run("closet", "add", "X", "--floor", "1", "--name", "MDF");
    await run("closet", "spot", "X", "MDF", "--sheet", "B01", "--at", "2,5");
    await run("closet", "wall", "X", "MDF", "--network", "others");
    await run("device", "add", "X", "--block", "ACP", "--sheet", "B01", "--at", "2.2,5", "--at", "2.2,5.4", "--at", "2.2,5.8", "--location", "MDF", "--model", "AC12");
    await run("closet", "land-all", "X");
    const poe = async () => ((await run("job", "check", "X")).checks.issue.failing ?? []).filter((text: string) => /^PoE: Switch SW-MDF/.test(text));
    expect(await poe()).toHaveLength(1);
    await run("closet", "wall", "X", "MDF", "--wall", "existing");
    expect(await poe()).toEqual([]);
  }, 120_000);
});

describe("the camera detail's cable label and a second library copy (item 7)", () => {
  it.each(MADISON_550_CAMERAS.map((spec) => [spec.code, spec] as const))("%s prints C-YY-ZZ at 4.98 pt at least", (_code, spec) => {
    const labels = generateTypical(spec).drawing.prims.filter((p) => p.t === "text" && /^C-YY-ZZ$/i.test(p.s));
    for (const one of labels) expect(one.t === "text" && one.size).toBeGreaterThanOrEqual(4.98);
  });

  it("typical new --from-library --again makes a second copy under the next code", async () => {
    await run("job", "new", "T", "--name", "T");
    await run("typical", "new", "T", "--from-library", "N1");
    expect(await fails("typical", "new", "T", "--from-library", "N1")).toMatch(/--again/);
    const again = await run("typical", "new", "T", "--from-library", "N1", "--again");
    // The copy takes a number past every library N code: library N2 is an Axis camera, so N2 sent `--typical N2` to the copy (owner OK 2026-12-02).
    expect(again.changes.added).toEqual([`Typical N${nextTypicalNumber(builtinTypicalsLibrary().typicals, "N")}`]);
  }, 120_000);
});

describe("A51, E4 and the fiber hint's words (item 8)", () => {
  it("A51: a strike door with no reader buys its Von Duprin 6000 strike at 12/24 VDC, with no TBD row", async () => {
    await run("job", "new", "A", "--name", "A");
    await run("device", "add", "A", "--block", "DC", "--sheet", "B01", "--at", "5,5", "--door", "101", "--typical", "A51");
    const rows = (await run("schedule", "show", "A", "bom")).groups.flatMap((g: any) => g.rows).map((row: any) => row.cells);
    expect(rows.some((row: any) => /6000/.test(row["Part Number"] ?? "") && /Von Duprin/.test(row.Manufacturer ?? row.Maker ?? ""))).toBe(true);
    expect(rows.some((row: any) => /TBD/.test(JSON.stringify(row)))).toBe(false);
  }, 120_000);

  it("E4: a local door alarm on the door's contact, its D2 cable to the panel", async () => {
    await run("job", "new", "E", "--name", "E");
    await run("device", "add", "E", "--block", "DC", "--sheet", "B01", "--at", "5,5", "--door", "102", "--typical", "E4");
    const rows = (await run("schedule", "show", "E", "bom")).groups.flatMap((g: any) => g.rows).map((row: any) => row.cells);
    expect(rows.some((row: any) => /iLDA/.test(row["Part Number"] ?? ""))).toBe(true);
  }, 120_000);

  it("the fiber backbone hint says N1 is the cable type, not the Typical", () => {
    const text = setWarningText({ kind: "copperBackbone", from: "MDF", to: "IDF 2", code: "A1", feet: 420 } as never);
    expect(text).toContain("Make it fiber (Cable Type N1, 6 strand fiber, not Typical N1): plot riser backbone edit");
    const owners = setWarningText({ kind: "copperBackbone", from: "MDF", to: "IDF 2", code: "A1", feet: 420, existing: true } as never);
    expect(owners).toMatch(/\(Cable Type N1, 6 strand fiber, not Typical N1\): plot riser backbone edit .* --cables N1\.$/);
  });
});
