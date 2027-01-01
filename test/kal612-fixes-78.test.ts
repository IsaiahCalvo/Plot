import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { gapSpots, gapSpotWords, headingTo } from "../src/document/camera-gaps.ts";
import { upsWords } from "../src/document/enclosure-ups-hint.ts";
import { planPlaceKind, planPlaces } from "../src/document/plan-places.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { POLE_TIE_SYMBOLS } from "../src/document/view-cone-resolve.ts";
import { upsPlaceLines } from "../src/document/wall-fields/draw-enclosure.ts";

/**
 * KAL-612 fixes 78: blind test 5 round 4 (round-4-summary.md), job 01, Red Bank Marine Park cameras. A gap's dome at the
 * gap's edge, aimed across it (item 1); spots for the overlap's cameras, and buildings and lots from the plan's own words
 * (item 2); a camera tied to a pole set one symbol off, as `block find` advises (item 3); the UPS hint's line fits 60
 * characters and G02's box names the place (item 4).
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-78-"));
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
const height = async (job: string, tag: string): Promise<string> => {
  const table = await ok("schedule", "show", job, "camera");
  return table.groups.flatMap((g: any) => g.rows).find((row: any) => row.devices.includes(tag)).cells["Mount Height"];
};
const dist = (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
const grid = (x0: number, y0: number, w: number, h: number, step = 0.1) => {
  const out: { xIn: number; yIn: number }[] = [];
  for (let y = y0; y < y0 + h - 1e-9; y += step) for (let x = x0; x < x0 + w - 1e-9; x += step) out.push({ xIn: x, yIn: y });
  return out;
};
// 1 in of plan is 10 ft (perFt 0.1): a 100 ft reach is 10 in.
const dome = { product: "Verkada CD63-E", heightFt: 14, reachFt: 100, sqFtEach: 5000, sweepDeg: 90, onJob: false };

describe("a gap's dome stands at the gap's edge, aimed across it (item 1)", () => {
  it("gives aims as device aim takes them: clockwise from up, y down", () => {
    const o = { xIn: 5, yIn: 5 };
    expect([headingTo(o, { xIn: 5, yIn: 4 }), headingTo(o, { xIn: 6, yIn: 5 }), headingTo(o, { xIn: 5, yIn: 6 }), headingTo(o, { xIn: 4, yIn: 5 })]).toEqual([0, 90, 180, 270]);
  });

  it("puts the new pole off the gap's middle, aimed at it, and the dome sees the whole gap", () => {
    // A 3 x 3 in gap (30 x 30 ft), 900 samples of 25 sq ft each.
    const gap = grid(10, 10, 3, 3);
    const [spot, ...more] = gapSpots(gap, 25, 0.1, dome, [], []);
    expect(more).toEqual([]);
    expect(spot!.mount.kind).toBe("pole");
    // Round 4 bug 1: the old spot was the gap's middle, aimed at itself.
    expect(dist(spot!.at, spot!.aimAt)).toBeGreaterThan(1.5);
    expect(spot!.aimDeg).toBe(headingTo(spot!.at, spot!.aimAt));
    expect(spot!.seesSqFt).toBe(gap.length * 25);
    expect(gapSpotWords(spot!)).toMatch(/^on a new pole at [\d.]+,[\d.]+, aimed \d+°$/);
  });

  it("keeps the new pole inside the area, and names one spot for a gap one dome sees", () => {
    const gap = grid(10, 10, 3, 3);
    const westOnly = (p: { xIn: number }) => p.xIn <= 10;
    const [spot, ...more] = gapSpots(gap, 25, 0.1, dome, [], [], westOnly);
    expect(spot!.at.xIn).toBeLessThanOrEqual(10);
    expect(spot!.aimDeg).toBeGreaterThan(0);
    expect(spot!.aimDeg).toBeLessThan(180);
    expect(more).toEqual([]);
  });
});

describe("buildings and lots in the plan's own words (item 2)", () => {
  it("reads a building or a parking lot, never a sign, a note or a tax lot", () => {
    expect(planPlaceKind("MASONRY BUILDING")).toBe("building");
    expect(planPlaceKind("EXISTING BATH HOUSE")).toBe("building");
    expect(planPlaceKind("HMA PARKING LOT")).toBe("lot");
    expect(planPlaceKind("HMA DRIVEWAY & PARKING LOT")).toBe("lot");
    expect(planPlaceKind("N/F BOROUGH OF RED BANK MARINE PARK BLOCK 9 LOT 5.01")).toBeNull();
    expect(planPlaceKind("BLOCK 9 LOT 32.01")).toBeNull();
    expect(planPlaceKind("SIGN 4HR METER PARKING")).toBeNull();
    expect(planPlaceKind("SIGN NO PARKING")).toBeNull();
    expect(planPlaceKind("NOTE: CONTRACTOR SHALL COORDINATE WITH THE CITY AND UTILITY")).toBeNull();
    expect(planPlaceKind("PLAYGROUND")).toBeNull();
  });

  it("hangs a gap's dome on a building the plan names, on the side that faces the gap", () => {
    const places = planPlaces([
      { text: "MASONRY BUILDING", x0: 14, y0: 10, x1: 14.4, y1: 10.3 },
      { text: "BLOCK 9 LOT 5", x0: 12, y0: 12, x1: 13, y1: 12.3 },
    ]);
    expect(places).toHaveLength(1);
    expect(places[0]!.fromPlan).toBe("building");
    const [spot] = gapSpots(grid(10, 10, 3, 3), 25, 0.1, dome, [], places);
    expect(spot!.mount).toEqual({ kind: "area", name: "MASONRY BUILDING", fromPlan: "building" });
    expect(spot!.at.xIn).toBe(14);
    expect(gapSpotWords(spot!)).toMatch(/^on "MASONRY BUILDING" \(the plan's words\) at 14,[\d.]+, aimed 2\d\d°$/);
    const lots = planPlaces([{ text: "HMA PARKING LOT", x0: 14, y0: 10, x1: 15, y1: 10.3 }], ["lot"]);
    const [onLot] = gapSpots(grid(10, 10, 3, 3), 25, 0.1, dome, [], lots);
    // A lot spot counts no new pole, so the words say none: Carteret and Red Bank hang lot cameras on light poles (owner OK 2026-12-02).
    expect(gapSpotWords(onLot!)).toMatch(/^at "HMA PARKING LOT" \(the plan's words\), on a light pole there, at /);
    expect(planPlaces([{ text: "HMA PARKING LOT", x0: 14, y0: 10, x1: 15, y1: 10.3 }], ["building"])).toEqual([]);
  });

  it("caps the spots it names, and keeps them clear of where a camera stands", () => {
    const seenOnce = [...grid(2, 2, 3, 3), ...grid(30, 30, 3, 3)];
    expect(gapSpots(seenOnce, 25, 0.1, dome, [], [], () => true, 1)).toHaveLength(1);
    const clear = (p: { xIn: number; yIn: number }) => dist(p, { xIn: 3.5, yIn: 1 }) >= 2.5;
    expect(gapSpots(seenOnce, 25, 0.1, dome, [], [], clear).every((spot) => clear(spot.at))).toBe(true);
  });
});

describe("the UPS hint's line and G02's UPS box (item 4)", () => {
  it("gives a description that always fits the 60 characters gear set takes", () => {
    // Normal case in the app's own sentence (docs/ui/writing-rules.md, the owner's rules of 2026-10-02; owner OK 2026-12-02).
    expect(upsWords("MASONRY BUILDING")).toBe("1500 VA UPS, in MASONRY BUILDING, feeds the enclosure");
    const long = upsWords("the masonry building beside the electrical cabinet");
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long).toMatch(/^1500 VA UPS in the masonry building/);
    expect(upsWords("x".repeat(80)).length).toBeLessThanOrEqual(60);
  });

  it("says where the UPS stands once its words name a place, in two lines at most", () => {
    expect(upsPlaceLines("1500 VA UPS, indoors, feeds the Enclosure")).toEqual(["Indoors, feeds the box"]);
    expect(upsPlaceLines("1500 VA UPS, in the masonry building, feeds the Enclosure")).toEqual(["In the masonry building, feeds the box"]);
    expect(upsPlaceLines("1500 VA UPS, in MASONRY BUILDING, feeds the Enclosure").join(" ")).toMatch(/^In MASONRY BUILDING,? feeds the box$/);
    expect(upsPlaceLines("1500 VA UPS by the owner")).toEqual(["Feeds the box"]);
    expect(upsPlaceLines(`1500 VA UPS in ${"the long hall ".repeat(6)}`).length).toBeLessThanOrEqual(2);
  });
});

const POLES = "Pole Tie";
describe("a camera hangs on a pole set one symbol off, as block find says (item 3)", () => {
  beforeAll(async () => {
    await ok("job", "new", POLES, "--name", POLES, "--systems", "Video Surveillance");
    await ok("sheet", "plan", POLES, "B01", "--file", AERIAL);
    // 1 in = 36.7 ft, the Red Bank plan's scale: half an inch is 18 ft, past the 5 ft tie.
    await ok("sheet", "scale", POLES, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "486'");
  }, 180_000);

  it("says to place the pole about one symbol off, inside the two-symbol tie", async () => {
    expect(POLE_TIE_SYMBOLS).toBe(2);
    const found = await ok("block", "find", POLES, "pole");
    expect(JSON.stringify(found)).toContain("about one symbol off the camera's spot");
    expect(JSON.stringify(found)).toContain("A camera within two symbols of a pole hangs on it, at the pole's height");
  }, 120_000);

  it("prints 20 ft for a dome whose pole stands half an inch off, and leaves other cameras alone", async () => {
    await ok("device", "add", POLES, "--block", "Verkada CD63-E", "--sheet", "B01", "--at", "20,10", "--at", "21,10.6", "--at", "25,5");
    const before = await height(POLES, "C-1-01");
    expect(before).not.toBe("20 ft");
    await ok("block", "add", POLES, "--name", "Camera pole", "--figure", "cameraPole", "--category", "Camera poles", "--prefix", "POLE");
    // Round 4 bug 2: the pole 0.4 in left and 0.3 in down of the dome, 18 ft at this scale.
    await ok("device", "add", POLES, "--block", "Camera pole", "--sheet", "B01", "--at", "20.4,10.3", "--at", "26,5");
    expect(await height(POLES, "C-1-01")).toBe("20 ft");
    // C-1-02 stands 0.67 in from POLE-1-01 but the pole's nearest camera is C-1-01, 43 ft from it: it keeps its own.
    expect(await height(POLES, "C-1-02")).toBe(before);
    // POLE-1-02 stands 1 in (37 ft, more than two symbols) from C-1-03: no tie.
    expect(await height(POLES, "C-1-03")).toBe(before);
  }, 180_000);
});
