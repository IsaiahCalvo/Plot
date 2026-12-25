import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { landsWords } from "../src/agent/commands-gear.ts";
import { wallTwinCode } from "../src/document/camera-wall-twin.ts";
import { ENCLOSURE_NOTE, MIXED_NOTE } from "../src/document/enclosure-poe-note.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { planEdge } from "../src/document/plan-boundary.ts";
import { joinLots } from "../src/document/plan-lots.ts";
import { blockLotKeys, jobLotMarks } from "../src/document/plan-tax-lots.ts";
import { siteCableMix } from "../src/document/site-cable-hint.ts";

/**
 * KAL-612 fixes 84: blind test 5 round 7, job 01, Red Bank Marine Park cameras. The joined site edge takes in the job's
 * own lots and says what it may leave out (item 1); a multisensor on a building's outside takes the outdoor wall mount
 * and the site cable (item 2); the site cable hint counts an indoor run out of an outdoor enclosure (item 3); the corner
 * detail's power note follows the enclosure's switch (item 4); gear list's count words (item 5).
 */
type P = { xIn: number; yIn: number };
const pt = (xIn: number, yIn: number): P => ({ xIn, yIn });
const ring = (x0: number, y0: number, x1: number, y1: number): P[] => [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1), pt(x0, y0)];
const word = (text: string, x: number, y: number) => ({ text, x0: x - 0.5, y0: y - 0.1, x1: x + 0.5, y1: y + 0.1 });

// Three lots in a row, the park's: A and B hold cameras, C (a lawn) holds none. D, a neighbor's, sits under A.
const lots = [ring(0, 0, 10, 10), ring(10, 0, 20, 10), ring(20, 0, 30, 10), ring(0, 10, 10, 20)];
const cams = [pt(5, 5), pt(15, 5)];
// As Red Bank's bid plan writes them: the title block's list off the lots, a label in each lot.
const words = [
  word("BLOCK 9, LOTS, 5, 5.01, 5.02 & 5.04", 50, 50),
  word("N/F BOROUGH PARK BLOCK 9 LOT 5.01", 5, 2),
  word("N/F BOROUGH PARK BLOCK 9 LOT 5", 15, 2),
  word("BLOCK 9 LOT 5.02 RIPARIAN GRANT", 25, 5),
  word("N/F BOAT CLUB BLOCK 9 LOT 2.02", 5, 15),
];
const onLot = (p: P) => p.xIn >= 0 && p.xIn <= 30 && p.yIn >= 0 && p.yIn <= 20;

describe("the joined site edge holds the job's own lots and says what it leaves out (item 1)", () => {
  it("reads a block and its lots off the plan's words", () => {
    expect(blockLotKeys("BLOCK 9, LOTS, 5, 5.01, 5.02 & 5.04")).toEqual(["9/5", "9/5.01", "9/5.02", "9/5.04"]);
    expect(blockLotKeys("N/F MONMOUTH BOAT CLUB UNION STREET BLOCK 9 LOT 2.01")).toEqual(["9/2.01"]);
    expect(blockLotKeys("HMA PARKING LOT")).toEqual([]);
  });

  it("marks only the labels of lots the plan lists as the job's, from a list that stands on no lot", () => {
    expect(jobLotMarks(words, onLot).map((p) => `${p.xIn},${p.yIn}`)).toEqual(["5,2", "15,2", "25,5"]);
    // With no list, nothing is the job's: a lot label alone joins nothing.
    expect(jobLotMarks(words.slice(1), onLot)).toEqual([]);
  });

  it("joins a touching lot the plan lists as the job's, and lists a neighbor's lot as left out", () => {
    const joined = joinLots(lots, cams, jobLotMarks(words, onLot))!;
    expect(joined).toMatchObject({ lots: 3, siteLots: 1 });
    const xs = joined.ring!.map((p) => p.xIn);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 30]);
    expect(joined.ring !== null && "left" in joined ? joined.left : null).toEqual([{ sqIn: 100, at: expect.objectContaining({}) }]);
    const left = (joined as unknown as { left: { at: P }[] }).left[0]!.at;
    expect(left.xIn > 0 && left.xIn < 10 && left.yIn > 10 && left.yIn < 20).toBe(true);
  });

  it("with no list, keeps the camera lots and lists every touching lot with no camera", () => {
    const joined = joinLots(lots, cams) as unknown as { lots: number; siteLots?: number; left: { sqIn: number }[] };
    expect(joined.lots).toBe(2);
    expect(joined.siteLots).toBeUndefined();
    expect(joined.left.map((one) => one.sqIn)).toEqual([100, 100]);
  });

  it("carries the joined lots and the left lots through planEdge", () => {
    const runs = lots.map((points) => ({ layer: "RB202Base_MPR (2)|parcels", points }));
    const { found } = planEdge(runs, cams, true, words);
    expect(found).toMatchObject({ lots: 3, siteLots: 1, sqIn: 300 });
    expect(found!.left).toHaveLength(1);
    // With no words, as before: the camera lots alone, and the lots it leaves out named.
    expect(planEdge(runs, cams).found).toMatchObject({ lots: 2, sqIn: 200 });
  });
});

describe("a multisensor on a building's outside takes the outdoor wall mount (item 2)", () => {
  const ch63 = { id: "block-vk-ch63", defaultTypicalId: "lib-camera-vk-r5" };
  const ch53 = { id: "block-vk-ch53", defaultTypicalId: "lib-camera-vk-r1" };

  it("reads a spot on a plan building, or an outside wall Location, as the outdoor wall", () => {
    expect(wallTwinCode([], ch63, "Masonry building, wall mount", true)).toBe("R14");
    expect(wallTwinCode([], ch63, "Exterior wall, north side", false)).toBe("R14");
    expect(wallTwinCode([], ch53, "Exterior wall, north side", false)).toBe("R9");
    expect(wallTwinCode([], ch53, "Outside corner of the building", false)).toBe("R13");
  });

  it("keeps the pendant indoors, under a roof, on a pole, and for a bare outside word", () => {
    expect(wallTwinCode([], ch63, "Lobby wall", true)).toBeNull();
    expect(wallTwinCode([], ch63, "Exterior canopy at the entrance", true)).toBeNull();
    expect(wallTwinCode([], ch63, "Pole 3, plaza", true)).toBeNull();
    // Bellmawr's five CH53-E read "Exterior" with no wall word: they keep R1 as before (blind test 02 round 16).
    expect(wallTwinCode([], ch53, "Exterior", false)).toBeNull();
    expect(wallTwinCode([], { id: "block-vk-ch63", defaultTypicalId: "lib-camera-vk-r17" }, "Exterior wall", false)).toBeNull();
  });
});

describe("gear list counts in words (item 5)", () => {
  it("names up to three Devices, and gives the count past that", () => {
    const of = (...tags: string[]) => ({ lands: tags.map((tag) => ({ tag })) }) as never;
    expect(landsWords(of("C-1-08"))).toBe("C-1-08 lands on it");
    expect(landsWords(of("C-1-01", "C-1-02"))).toBe("C-1-01 and C-1-02 land on it");
    expect(landsWords(of("1", "2", "3", "4"))).toBe("4 Devices land on it");
  });
});

const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-84-"));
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

describe("a building camera homed to the outdoor enclosure (items 2 to 4)", () => {
  beforeAll(async () => {
    await ok("job", "new", "RB", "--name", "RB", "--systems", "Video Surveillance");
    await ok("closet", "add", "RB", "--floor", "1", "--name", "Camera Enclosure", "--kind", "outdoor");
    await ok("device", "add", "RB", "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "10,10", "--location", "Exterior wall, east side", "--closet", "Camera Enclosure");
    await ok("device", "add", "RB", "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "14,10", "--location", "Pole 1, lawn", "--closet", "Camera Enclosure");
  }, 120_000);

  it("gives the wall camera the outdoor wall mount, Outdoor, and the site cable", async () => {
    const row = rowsOf(await ok("schedule", "show", "RB", "camera")).find((one) => one["Block Name"] === "C-1-01")!;
    expect(row).toMatchObject({ "In/Out": "Outdoor", Surface: "Wall", Cables: "A7", "Part Number 3": "ACC-MNT-CORNER-1" });
  }, 60_000);

  it("says on device set --surface Wall that a pendant stays a pendant, with the mount to give it", async () => {
    await ok("device", "add", "RB", "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "18,10", "--location", "Plaza", "--closet", "Camera Enclosure");
    const set = await ok("device", "set", "RB", "C-1-03", "--surface", "Wall");
    expect(set.hints.join(" ")).toContain("--typical library:R14");
  }, 60_000);

  it("prints the corner detail's power note as the enclosure's switch, which buys no injector", async () => {
    const doc = openJob(root, "RB").document;
    const code = doc.typicals.find((one) => one.library?.id === "lib-camera-vk-r14")!;
    const shown = await ok("typical", "show", "RB", `${code.family}${code.number}`);
    expect(shown.notesAsPrinted.join(" ")).toContain(ENCLOSURE_NOTE);
    expect(shown.notesAsPrinted.join(" ")).not.toContain(MIXED_NOTE);
  }, 60_000);

  it("counts an indoor run out of the outdoor enclosure in the site cable hint", async () => {
    await ok("device", "set", "RB", "C-1-01", "--cable", "A1", "--cableLength", "24");
    await ok("device", "set", "RB", "C-1-02", "C-1-03", "--cable", "A8", "--cableLength", "400");
    const mix = siteCableMix(openJob(root, "RB").document as never)!;
    expect(mix).toMatchObject({ farther: "A8", tags: ["C-1-01"], indoor: { codes: ["A1"], feet: 24, tags: ["C-1-01"] } });
    const check = await ok("job", "check", "RB");
    expect(check.checks.siteCable.hint).toContain("plot device set <job> C-1-01 --cable A8");
  }, 60_000);
});
