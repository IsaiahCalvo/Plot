import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { modelProblems } from "../src/document/links/document.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationTable } from "../src/document/panel-layout/draw-tables.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * CLI-E2E-2 (docs/ui/build-v4/CLI-E2E-2.md): three jobs built from blank to
 * an issued set with `plot` alone. Each test holds one gap that run fixed.
 */

const { ok, fails, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;

describe("closets from the command line", () => {
  it("puts the closet tag on a plan, centered on --at, adds one on another plan, and --only moves it", async () => {
    const first = await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "20,8");
    expect(first.changes.changed).toEqual(expect.arrayContaining(["Sheet B01", "Closet MDF"]));
    const spot = doc().closets!.find((closet) => closet.name === "MDF")!.spot!;
    const shape = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === spot.sheetId)!.shapes.find((s) => s.id === spot.shapeId)!;
    expect(JSON.stringify(shape)).toContain("MDF (108)");
    // Another plan gets a tag of its own; B01's stays (a site plan and the building's plan both show it, S21-7).
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B02");
    const both = doc().closets!.find((closet) => closet.name === "MDF")!;
    expect([both.spot!.sheetId, ...(both.moreSpots ?? []).map((one) => one.sheetId)]).toEqual(["B1", "B2"]);
    // --only moves it to that plan alone.
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B02", "--only");
    const moved = doc().closets!.find((closet) => closet.name === "MDF")!;
    expect(moved.spot!.sheetId).toBe("B2");
    expect(moved.moreSpots).toBeUndefined();
    expect(doc().sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!.shapes.some((s) => s.id === spot.shapeId)).toBe(false);
  });

  it("lands every waiting data cable on the closet switch, SW-MDF, as Land all does", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "7,5");
    const landed = await ok("closet", "land-all", JOB);
    expect(landed.label).toBe("Land all");
    const patch = (tag: string) => doc().devices.find((d) => d.name === tag)!.patch;
    expect(patch("C-1-01")).toMatchObject({ switch: "SW-MDF", switchPort: "1" });
    expect(patch("WAP-1-01")).toMatchObject({ switch: "SW-MDF", switchPort: "2" });
    expect((await fails("closet", "land-all", JOB, "MDF")).error).toContain("No data cables homed to MDF wait");
  });
});

describe("naming a Verkada camera Block by its model", () => {
  it("finds Verkada CD53 from CD53 and Verkada CB53-E from CB53", async () => {
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "cb53", "--sheet", "B01", "--at", "8,5");
    const typicals = doc().devices.map((d) => d.typical ?? null);
    expect(doc().devices.map((d) => doc().stencil.blocks.find((b) => b.id === d.blockId)?.name)).toEqual(["Verkada CD53", "Verkada CB53-E"]);
    expect(typicals.length).toBe(2);
    expect((await fails("device", "add", JOB, "--block", "CX99")).error).toContain('There is no Block "CX99"');
  });
});

describe("the Patching Schedule", () => {
  it("prints by itself, on D01 once it has its own Sheet, goes off the set with --off and back with schedule sheets patching", async () => {
    const added = await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--ip", "10.20.1.11");
    // One row rides G's Schedules Sheet (patching-ride.test.ts); --own-sheet gives it D01.
    expect(added.changes.added).not.toContain("Sheet D01");
    expect((await ok("schedule", "sheets", JOB, "patching", "--own-sheet")).changes.added).toEqual(["Sheet D01"]);
    const off = await ok("schedule", "sheets", JOB, "patching", "--off");
    expect(off.label).toBe("Take Patching Schedule off the set");
    expect(off.changes.removed).toEqual(["Sheet D01"]);
    const built = await ok("schedule", "sheets", JOB, "patching");
    expect(built.label).toBe("Put Patching Schedule in the set");
    expect(built.changes.added).toEqual(["Sheet D01"]);
    expect((await fails("schedule", "sheets", JOB, "patching", "--sheet", "I02")).error).toContain("makes its own Sheets");
  });
});

describe("a step that changes nothing", () => {
  it("saves no empty undo step", async () => {
    const before = await ok("history", JOB);
    const same = await ok("sheet", "north", JOB, "B01", "--deg", "0");
    expect(same.changed).toBe(false);
    expect((await ok("history", JOB)).undo).toEqual(before.undo);
  });
});

describe("job issue lists what the desk's Issue lists", () => {
  it("names a PIM on an AC62 and a cable with no far end", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC62");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,5", "--door", "106", "--typical", "C2", "--panel", "ACP-1-01");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,5");
    const issued = await ok("job", "issue", JOB);
    expect(issued.warnings.some((line: string) => line.startsWith("ACP-1-01: No wireless locks on the AC62"))).toBe(true);
    expect(issued.warnings.some((line: string) => /^Not landed: C-1-01's cable/.test(line))).toBe(true);
  });

  it("gives a C2 battery lock no relay on the panel", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,5", "--door", "106", "--typical", "C2");
    const build = panelJob(doc()).builds[0]!;
    const row = terminationTable(build, () => null).rows.find((cells) => cells[2] === "106")!;
    expect(row[6]).toBe("None (battery lock)");
  });
});

describe("the link checker on school systems", () => {
  it("takes strobes, speakers and clocks as landed on their head ends, and names the symbol", async () => {
    await ok("device", "add", JOB, "--block", "LENS IP", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "ST-I", "--sheet", "B01", "--at", "6,5");
    await ok("device", "add", JOB, "--block", "ST-E", "--sheet", "B01", "--at", "7,5");
    await ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "8,5");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "9,5", "--zone", "1 Halls");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,5", "--zone", "1 Halls");
    const words = modelProblems(doc()).map((finding) => finding.text);
    expect(words.filter((text) => /undefined/.test(text))).toEqual([]);
    expect(words.filter((text) => /^Wrong Typical: (ST|CW)/.test(text))).toEqual([]);
    expect(words.filter((text) => /\((S1|U1)\) has no far end/.test(text))).toEqual([]);
    expect(words.filter((text) => /cables share tag ZN-/.test(text))).toEqual([]);
  });

  it("never reads a switch name as a rack number in a cable label", async () => {
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("closet", "land-all", JOB);
    const cable = await ok("schedule", "show", JOB, "cable");
    const tags = cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells["Cable Tag"]));
    expect(tags.filter((tag: string) => /^PA-/.test(tag)).length).toBeGreaterThan(0);
    expect(tags.filter((tag: string) => /SW-/.test(tag))).toEqual([]);
  });
});

type TextGeom = { origin: { xIn: number; yIn: number }; widthIn: number; heightIn: number; text: string; background?: string };

describe("a seeded system riser", () => {
  it("keeps every line label out of the boxes and off the other labels", async () => {
    await ok("device", "add", JOB, "--block", "LENS IP", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "ATS", "--sheet", "B01", "--at", "6,5", "--typical", "X8");
    const made = await ok("sheet", "diagram", JOB, "--system", "lens");
    const number: string = made.changes.added[0].replace("Sheet ", "");
    const sheet = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === number.replace(/^([A-Z])0*/, "$1"))!;
    const texts = sheet.shapes.flatMap((shape) => (shape.geom.kind === "text" ? [shape.geom as unknown as TextGeom] : []));
    const boxes = texts.filter((t) => t.widthIn > 2 && t.heightIn >= 0.5 && t.background === undefined);
    const labels = texts.filter((t) => t.widthIn === 1.5);
    expect(labels.length).toBeGreaterThan(3);
    const overlap = (a: TextGeom, b: TextGeom) =>
      a.origin.xIn < b.origin.xIn + b.widthIn - 0.01 && b.origin.xIn < a.origin.xIn + a.widthIn - 0.01 && a.origin.yIn < b.origin.yIn + b.heightIn - 0.01 && b.origin.yIn < a.origin.yIn + a.heightIn - 0.01;
    expect(labels.flatMap((label) => boxes.filter((box) => overlap(label, box)).map((box) => `${label.text} over ${box.text}`))).toEqual([]);
    expect(labels.flatMap((a, i) => labels.slice(i + 1).filter((b) => overlap(a, b)).map((b) => `${a.text} over ${b.text}`))).toEqual([]);
  });
});
