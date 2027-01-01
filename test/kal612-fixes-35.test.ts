import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cableTypeByCode, defaultCableTypes, onDemandCableTypes } from "../src/document/cable-types.ts";
import { cableMaxRunFt, EXTENDED_REACH_MAX_RUN_FT, fartherCable } from "../src/document/max-run.ts";
import { BURIAL_FT, POLE_LOOP_FT, withPoleWords } from "../src/document/pole-rise.ts";
import { HANDHOLE_ADD, siteWork, siteWorkRows } from "../src/document/site-work.ts";
import { allSheets } from "../src/document/sheet.ts";
import { SYMBOL_WORDS } from "../src/document/plan-symbols.ts";
import { lineArt } from "../src/sheet/figures-line.ts";

/**
 * Fixes 35 (KAL-612): blind test set 2, round 3, job 06 (Hillsdale Memorial Park, eleven pole cameras round a field).
 * Each test names the gap it closes. EDC's answer: its design drawing and Verkada calculator 3.7.
 */

const LOT = "Lot";
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, LOT, `${LOT}.plt`), "utf8"));
type Row = { devices?: string[]; cells: Record<string, string> };
const rows = async (table: string): Promise<Row[]> => {
  const shown = (await ok("schedule", "show", LOT, table)) as { rows?: Row[]; groups?: { rows: Row[] }[] };
  return shown.groups ? shown.groups.flatMap((g) => g.rows) : (shown.rows ?? []);
};

/** A park: one plan 400 ft across 13.25 in, an MDF in the stands building. */
beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-fixes35-"));
  await ok("job", "new", LOT, "--name", LOT, "--systems", "Video Surveillance");
  await ok("sheet", "plan", LOT, "B01", "--file", AERIAL);
  await ok("sheet", "scale", LOT, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", LOT, "--floor", "1", "--room", "101");
}, 120_000);
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** The hand-hole Block, made the way block find says. */
const handholeBlock = () => ok("block", "add", LOT, "--name", "Hand-hole (by GC)", "--figure", "handhole", "--category", "Site work by GC", "--prefix", "HH");

describe("item 1: hand-holes and conduit for the GC (job 06 gap 3)", () => {
  it("draws the hand-hole as an octagon, and block find names the one command that makes its Block", async () => {
    expect(SYMBOL_WORDS.handhole).toBe("Ground hand-hole, by GC");
    expect(lineArt("handhole", false)).toContain("M8.8 4 H15.2 L20 8.8");
    const missing = await ok("block", "find", LOT, "hand-hole");
    expect(missing.found).toEqual([]);
    expect(missing.hint).toContain(HANDHOLE_ADD.replace("plot block add <job> ", ""));
    await handholeBlock();
    const found = await ok("block", "find", LOT, "pull", "box");
    expect(found.found).toMatchObject([{ block: "Hand-hole (by GC)", category: "Site work by GC", defaultTypical: null }]);
  }, 60_000);

  it("counts the hand-holes and adds up the conduit by size, a joined branch's trunk once", async () => {
    await handholeBlock();
    await ok("device", "add", LOT, "--block", "Hand-hole (by GC)", "--sheet", "B01", "--at", "18,12", "--at", "22,12", "--at", "22,15");
    await ok("pathway", "add", LOT, "--sheet", "B01", "--kind", "conduit", "--size", '2-1/2"', "--points", "16.75,12 29.75,12");
    // A 1-1/2" branch drawn onto the trunk: its points ride the trunk to its end, and that stretch is not counted again.
    await ok("pathway", "add", LOT, "--sheet", "B01", "--points", "22,15 22,12", "--joins", "B01/1", "--size", '1-1/2"');
    const gc = await ok("pathway", "gc", LOT);
    expect(gc.handholes).toEqual({ count: 3, tags: ["HH-1-01", "HH-1-02", "HH-1-03"] });
    expect(gc.conduit.map((run: { size: string }) => run.size)).toEqual(['2-1/2"', '1-1/2"']);
    expect(gc.conduit[0].feet).toBe(393); // 13 in of plan at 400 ft per 13.25 in
    expect(gc.conduit[1].feet).toBe(91); // 3 in: the branch only
    expect(gc.legend[0]).toEqual({ item: "Ground hand-hole", qty: "3", notes: "Conduit junction box, installed by GC" });
    expect(gc.legend[1]).toEqual({ item: '2-1/2" conduit', qty: "393 ft", notes: "1 run, installed by GC" });
  }, 60_000);

  it("keeps hand-holes out of the BOM, the spec questions and the count checks, and says so beside the Total", async () => {
    await handholeBlock();
    await ok("device", "add", LOT, "--block", "Hand-hole (by GC)", "--sheet", "B01", "--at", "18,12", "--at", "22,12");
    await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", "20,8", "--typical", "N12", "--closet", "MDF");
    const bom = (await ok("schedule", "show", LOT, "bom")) as { total?: string[]; groups: { rows: Row[] }[] };
    expect(bom.groups.flatMap((g) => g.rows).some((row) => row.devices?.some((tag) => tag.startsWith("HH-")))).toBe(false);
    expect(bom.total?.[6]).toMatch(/2 hand-holes by the GC/);
    const check = await ok("job", "check", LOT);
    expect(JSON.stringify(check)).not.toContain("HH-1-01");
  }, 60_000);

  it("prints Site Work by GC on the Legend only once the job has a hand-hole", () => {
    expect(siteWorkRows({ handholes: [], conduit: [{ size: '2"', runs: 1, feet: 40, pathways: ["B01/1"] }], unmeasured: [] })).toEqual([]);
    expect(siteWorkRows({ handholes: ["HH-1-01"], conduit: [{ size: '2"', runs: 2, feet: 1234, pathways: ["B01/1", "B01/2"] }], unmeasured: [] })).toEqual([
      ["Ground hand-hole", "1", "Conduit junction box, installed by GC"],
      ['2" conduit', "1,234 ft", "2 runs, installed by GC"],
    ]);
  });

  it("reads an old job's plan the same way (no scale: not measured)", async () => {
    await ok("sheet", "add", LOT, "--section", "B", "--name", "Sketch", "--floor", "2");
    await handholeBlock();
    await ok("device", "add", LOT, "--block", "Hand-hole (by GC)", "--sheet", "B02", "--at", "5,5");
    await ok("pathway", "add", LOT, "--sheet", "B02", "--kind", "conduit", "--points", "1,1 5,1");
    const work = siteWork(docOf(), allSheets(docOf()));
    expect(work.unmeasured).toEqual(["B02/1"]);
    expect(siteWorkRows(work)[1]).toEqual(['3/4" conduit', "Not measured", "1 run, installed by GC"]);
  }, 60_000);
});

describe("item 2: long pole runs on extended-reach CAT6, and one PoE++ switch (job 06 gap 4)", () => {
  it("gives A8 (Paige GameChanger, EDC's Hillsdale cable) 656 ft, and offers it for an outdoor run past 295 ft", () => {
    const types = defaultCableTypes();
    expect(cableTypeByCode(types, "A8")).toBeUndefined(); // a new job seeds EDC's list as before
    const a8 = onDemandCableTypes().find((type) => type.code === "A8")!;
    expect(a8).toMatchObject({ maker: "Paige", partNumber: "258320804", installation: "Outdoor, Direct Burial" });
    expect(cableMaxRunFt(a8)).toBe(EXTENDED_REACH_MAX_RUN_FT);
    expect(cableMaxRunFt(cableTypeByCode(types, "A7")!)).toBe(295);
    const host = { cableTypes: types } as never;
    expect(fartherCable(host, "A7", 500)).toBe("A8");
    expect(fartherCable(host, "A7", 700)).toBeNull();
    expect(fartherCable(host, "A1", 400)).toBeNull();
  });

  it("brings A8 into the job's Cable Types only when a Device or a Typical is set to it", async () => {
    const codes = async () => (await ok("cable", "list", LOT)) as unknown;
    expect(JSON.stringify(await codes())).not.toContain('"A8"');
    await ok("device", "add", LOT, "--block", "CH63-E", "--sheet", "B01", "--at", "25,12", "--typical", "R17", "--closet", "MDF");
    await ok("device", "set", LOT, "C-1-01", "--cable", "A8");
    expect(docOf().cableTypes.filter((type) => type.code === "A8").map((type) => type.partNumber)).toEqual(["258320804"]);
    expect(docOf().devices[0]!.cable).toMatchObject({ kind: "list" });
    await ok("typical", "edit", LOT, "R17", "--default-cable", "A8");
    expect(docOf().cableTypes.filter((type) => type.code === "A8").length).toBe(1);
  }, 60_000);

  it("names A8 in the pole Typicals' notes as the copper choice up to 656 ft", async () => {
    for (const code of ["R17", "S1", "R21", "R25"]) {
      const shown = await ok("typical", "show", LOT, `library:${code}`);
      expect(shown.notes.join(" "), code).toMatch(/656 ft: extended-reach outdoor CAT6 \(A8\), with no pole switch/);
    }
  }, 60_000);

  it("hangs the PoE++ JL809A and no injectors in a closet of five 802.3bt cameras on EDC's network", async () => {
    await ok("closet", "wall", LOT, "MDF", "--network", "edc");
    for (const at of ["17,8", "18,8", "19,8", "20,8", "21,8"]) await ok("device", "add", LOT, "--block", "CH52-E", "--sheet", "B01", "--at", at, "--closet", "MDF");
    const boxes = ((await ok("gear", "list", LOT, "MDF")).closets as { boxes: { kind: string; model: string }[] }[])[0]!.boxes;
    expect(boxes.filter((b) => b.kind === "networkSwitch").map((b) => b.model)).toEqual(["JL809A"]);
    expect(boxes.filter((b) => b.kind === "poeInjector")).toEqual([]);
  }, 60_000);

  it("keeps the 8-port JL681A and an injector a camera for four drops or fewer (Haven at Davidson)", async () => {
    await ok("closet", "wall", LOT, "MDF", "--network", "edc");
    for (const at of ["17,8", "18,8", "19,8", "20,8"]) await ok("device", "add", LOT, "--block", "CH52-E", "--sheet", "B01", "--at", at, "--closet", "MDF");
    const boxes = ((await ok("gear", "list", LOT, "MDF")).closets as { boxes: { kind: string; model: string }[] }[])[0]!.boxes;
    expect(boxes.filter((b) => b.kind === "networkSwitch").map((b) => b.model)).toEqual(["JL681A"]);
    expect(boxes.filter((b) => b.kind === "poeInjector").length).toBe(4);
  }, 60_000);
});

describe("item 3: a pole camera's cable adds the climb, the trench and the loop (job 06 gap 6)", () => {
  it("adds the pole to the measured length and says so in the Pathway", async () => {
    await ok("device", "add", LOT, "--block", "CH63-E", "--sheet", "B01", "--at", "25,12", "--typical", "R17", "--closet", "MDF");
    await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", "25,9", "--closet", "MDF");
    await ok("pathway", "add", LOT, "--sheet", "B01", "--kind", "homeRun", "--points", "25,12 25,14 20,14", "--to", "MDF", "--devices", "C-1-01");
    await ok("pathway", "add", LOT, "--sheet", "B01", "--kind", "homeRun", "--points", "25,9 25,14 20,14", "--to", "MDF", "--devices", "C-1-02");
    const cable = await rows("cable");
    const pole = cable.find((row) => row.cells.From === "C-1-01")!.cells;
    const wall = cable.find((row) => row.cells.From === "C-1-02")!.cells;
    // 7 in of plan is 212 ft, plus 10 ft of slack; the pole adds its height, 2 ft down and up at each end, and a 10 ft loop.
    const extra = Number(/plus (\d+) ft at the pole/.exec(pole.Pathway ?? "")![1]);
    expect(extra).toBeGreaterThanOrEqual(2 * BURIAL_FT + POLE_LOOP_FT + 8);
    expect(pole.Length).toBe(`${222 + extra} ft`);
    expect(wall.Pathway).not.toMatch(/at the pole/);
    expect(withPoleWords("", 24)).toBe("Plus 24 ft at the pole");
    expect(withPoleWords("Home run to MDF, backbone to ENC-1 (not counted)", 24)).toBe("Home run to MDF, backbone to ENC-1, plus 24 ft at the pole (not counted)");
  }, 60_000);

  it("leaves a typed length alone", async () => {
    await ok("device", "add", LOT, "--block", "CH63-E", "--sheet", "B01", "--at", "25,12", "--typical", "R17", "--closet", "MDF");
    await ok("device", "set", LOT, "C-1-01", "--cableLength", "300");
    const row = (await rows("cable")).find((one) => one.cells.From === "C-1-01")!.cells;
    expect(row.Length).toBe("300 ft");
    expect(row.Pathway).not.toMatch(/at the pole/);
  }, 60_000);
});

describe("item 4: the pole bugs from job 06", () => {
  it("runs fiber (N1) from a pole enclosure, even in the same Building as the MDF (bug 1)", async () => {
    const added = await ok("closet", "add", LOT, "--floor", "1", "--name", "ENC-1", "--room", "Pole P1", "--kind", "pole");
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(JSON.stringify(added)).toMatch(/ENC-1 is a pole enclosure out on the site, so you pull new 6-strand OM3 fiber \(N1\)/);
    const riser = JSON.stringify(await ok("riser", "show", LOT));
    expect(riser).toMatch(/"backbone":"ENC-1 to MDF"[^}]*"cables":"N1"/);
  }, 60_000);

  it("starts the pole Typicals on outdoor CAT6, and keeps their keys until the owner OKs the surge protector (bugs 2 and 3)", async () => {
    for (const code of ["R17", "S1", "R21", "R25"]) {
      const shown = await ok("typical", "show", LOT, `library:${code}`);
      expect(shown.defaultCable, code).toBe("A7");
      expect(shown.parts.some((part: string) => /DTK-MRJPOE/.test(part)), code).toBe(false);
    }
  }, 60_000);

  it("reads a bare text size that would print under 4.5 pt as printed points on 11x17 (bug 4)", async () => {
    const small = await ok("shape", "text", LOT, "B01", "--at", "5,5", "--text", "HH-1", "--size", "7");
    expect(small.shapes[0].sizePt).toBeCloseTo((7 * 24) / 11, 1);
    expect(small.warning).toMatch(/read --size 7 as 7 pt printed on 11x17/);
    const big = await ok("shape", "text", LOT, "B01", "--at", "5,6", "--text", "NOTE", "--size", "12");
    expect(big.shapes[0].sizePt).toBe(12);
    expect(big.warning).toBeUndefined();
  }, 60_000);
});
