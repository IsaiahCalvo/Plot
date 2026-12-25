import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { hornLineHintText } from "../src/agent/commands-paging-coverage.ts";
import { pagingRoomsHint } from "../src/agent/paging-rooms-hint.ts";
import { paleOf, parsePagingPlan, ZONE_COLORS, zoneColorAt } from "../src/document/paging-plan.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { halfSizeTransform } from "../src/document/print-paper.ts";
import { printRoomTagLines } from "../src/document/print-walls.ts";
import { MIN_TEXT_PT } from "../src/document/set-check.ts";
import { exteriorHornHint, exteriorHornHints } from "../src/document/systems/exterior-horns.ts";
import { roomSize, roomTakes } from "../src/document/systems/speaker-rooms.ts";
import { makePdfPage } from "./underlay-fixtures.ts";

/**
 * KAL-612 fixes 54, blind test set 3 job 04 (Hawthorne Christian paging) round 3, and set 1 job 04 (Amity):
 * 1. `paging room` asks for the speakers EDC hangs in a room (one per 900 sq ft), not Bogen's 400 sq ft, and takes
 *    --high for a high room with no ceiling grid.
 * 2. The outside horn and coverage hints name no customer and quote no answer key.
 * 3. The outside horn hint follows the outdoor horn count the job records (`paging outdoor`).
 * 4. Room names print at 4.5 pt or more on an 11x17 set.
 * 5. Every zone gets its own color, past ten.
 */

const cli = useJob();
const doc = () => readPlot(path.join(cli.root(), FILE)).document as never;
const ring = (w: number, h: number) => [{ xIn: 0, yIn: 0 }, { xIn: w, yIn: 0 }, { xIn: w, yIn: h }, { xIn: 0, yIn: h }];
/** Customer, school and job names an app hint must never print. */
const NAMES = /Amity|Bethany|Orange Campus|Hawthorne|Simon|Schuster|OWNCS|Carteret|Hillsdale|Ringwood|Rockaway|iSonos|NWR7|Pavilion|YMC/;

describe("speakers a room takes, as EDC hangs them", () => {
  it("puts one in each classroom and office, two in a room near 1,500 sq ft", () => {
    // OWNCS PA-S01: Grade 7 room 650 sq ft and office 88 sq ft take one each; Hawthorne zone diagram p1 to p4.
    expect(roomTakes("317 Grade 7", roomSize(ring(26, 25), 1))).toBe(1);
    expect(roomTakes("107 Special Education Office", roomSize(ring(11, 8), 1))).toBe(1);
    expect(roomTakes("Y130 Science Lab", roomSize(ring(38, 29), 1))).toBe(1);
    expect(roomTakes("Y132 Media Center", roomSize(ring(41, 31), 1))).toBe(1);
    expect(roomTakes("Y201 Classroom", roomSize(ring(50, 30), 1))).toBe(2);
    expect(roomTakes("Y401 The Loft", roomSize(ring(81, 41), 1))).toBe(4);
    // 35 by 20 ft is a classroom, not a corridor two speakers long.
    expect(roomTakes("Y134 Classroom", roomSize(ring(35, 20), 1))).toBe(1);
  });

  it("keeps Bogen's row in a corridor and one at least in a high room", () => {
    expect(roomTakes("Corridor 2", roomSize(ring(96, 8), 1))).toBe(5);
    expect(roomTakes("Gym", roomSize(ring(100, 70), 1))).toBe(1);
    expect(roomTakes("Main Area", roomSize(ring(73, 68), 1))).toBe(6);
    expect(roomTakes("Main Area", roomSize(ring(73, 68), 1), true)).toBe(1);
  });
});

describe("paging room --high", () => {
  async function scan(): Promise<void> {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "plot-f54-")), "scan.pdf");
    writeFileSync(file, makePdfPage({ text: "" }));
    await cli.ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    await cli.ok("sheet", "scale", JOB, "B01", "--from", "6,8", "--to", "18,8", "--length", "96'");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--zone", "1");
  }

  it("asks one speaker of a high room, marks a room already outlined, and names --high for a big short room", async () => {
    await scan();
    // 9 by 7 in at 8 ft an inch: a 72 by 56 ft open room, 4,032 sq ft.
    const added = await cli.ok("paging", "room", JOB, "B01", "--name", "Main Area", "--area", "6,4 15,11");
    expect(added.room).toMatchObject({ room: "Main Area", sqFt: 4032, speakersItTakes: 4, speakersInIt: 1 });
    const hint = (await pagingRoomsHint(doc()))!;
    expect(hint).toMatch(/Main Area \(about 4,032 sq ft takes 4, has 1\)/);
    expect(hint).toMatch(/plot paging room <job> B01 --name "Main Area" --high\./);
    const marked = await cli.ok("paging", "room", JOB, "B01", "--name", "main area", "--high");
    expect(marked.rooms).toEqual([expect.objectContaining({ room: "Main Area", speakersItTakes: 1, high: true })]);
    expect(await pagingRoomsHint(doc())).toBeNull();
    const low = await cli.ok("paging", "room", JOB, "B01", "--name", "Main Area", "--low");
    expect(low.rooms[0]).toMatchObject({ speakersItTakes: 4 });
    expect(low.rooms[0].high).toBeUndefined();
    const high = await cli.ok("paging", "room", JOB, "B01", "--name", "Hall B", "--area", "1,1 3,3", "--high");
    expect(high.room).toMatchObject({ room: "Hall B", speakersItTakes: 1, high: true });
  }, 90_000);

  it("refuses a room that is not on the Sheet, and --high with --low", async () => {
    expect((await cli.fails("paging", "room", JOB, "B01", "--name", "Stair Z", "--high")).error).toMatch(/has no room named "Stair Z"/);
    expect((await cli.fails("paging", "room", JOB, "B01", "--name", "Stair Z", "--high", "--low")).error).toMatch(/not both/);
  });
});

describe("the outside horn hint", () => {
  async function paged(): Promise<void> {
    await cli.ok("sheet", "building", JOB, "B01", "--building", "Main Building");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--at", "14,10", "--at", "16,10", "--zone", "1 Hall");
    await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall");
  }

  it("names no other job or customer, and says how to record the owner's count", async () => {
    await paged();
    const hint = exteriorHornHint(doc())!;
    expect(hint).toMatch(/^Main Building has paging inside but no horn outside\./);
    expect(hint).not.toMatch(NAMES);
    expect(hint).not.toMatch(/\bEDC\b|14 horns/);
    expect(hint).toMatch(/plot paging outdoor <job> --building "Main Building" --horns 0\./);
  }, 60_000);

  it("is quiet when the job records no outdoor horns, as a survey that counts none", async () => {
    await paged();
    const set = await cli.ok("paging", "outdoor", JOB, "--building", "main building", "--horns", "0");
    expect(set.outdoorHorns).toEqual([{ building: "main building", horns: 0 }]);
    expect(exteriorHornHint(doc())).toBeNull();
    expect((await cli.ok("paging", "outdoor", JOB)).outdoorHorns).toEqual([{ building: "main building", horns: 0 }]);
  }, 60_000);

  it("follows a recorded count: asks while fewer hang outside, then stops", async () => {
    await paged();
    await cli.ok("paging", "outdoor", JOB, "--horns", "2");
    await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "8,4", "--zone", "1 Hall", "--location", "Exterior, north of Room 101");
    // One side only, but the count wins: the hint asks for the count, not for another side.
    expect(exteriorHornHints(doc())).toMatchObject([{ kind: "short", wanted: 2 }]);
    expect(exteriorHornHint(doc())).toMatch(/^The job records 2 outdoor horns for Main Building, and 1 hangs outside\./);
    await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "18,4", "--zone", "1 Hall", "--location", "Exterior, north of Room 110");
    expect(exteriorHornHint(doc())).toBeNull();
    await cli.ok("paging", "outdoor", JOB, "--clear");
    expect(exteriorHornHints(doc())).toMatchObject([{ kind: "oneSide", side: "north" }]);
  }, 60_000);

  it("refuses a building no Sheet is in, and a count that is no number", async () => {
    await paged();
    expect((await cli.fails("paging", "outdoor", JOB, "--building", "Annex", "--horns", "1")).error).toMatch(/No Sheet is in a building named "Annex"\. The buildings: Main Building\./);
    expect((await cli.fails("paging", "outdoor", JOB, "--horns", "some")).error).toMatch(/whole number/);
  }, 60_000);

  it("keeps the counts and high rooms when zone colors go on or off", async () => {
    await paged();
    await cli.ok("paging", "outdoor", JOB, "--horns", "0");
    await cli.ok("paging", "colors", JOB, "on");
    await cli.ok("paging", "colors", JOB, "off");
    expect(exteriorHornHint(doc())).toBeNull();
    expect(parsePagingPlan({ highRooms: ["a", "a", 3], outdoorHorns: { "": 0, Gym: -1, Annex: 2.5, Main: 4 } })).toEqual({ highRooms: ["a"], outdoorHorns: { "": 0, Main: 4 } });
  }, 60_000);
});

describe("the coverage hint", () => {
  it("names no customer and quotes no answer key", () => {
    const base = { sheetId: "B01", area: "Warehouse 3", watts: 15, reachFt: 57, topW: 30, topReachFt: 81, horns: 14, feet: 202, lines: 2, lengthFt: 550 };
    for (const kind of ["oneLine", "lines", "strip", "gap"] as const) {
      const text = hornLineHintText({ ...base, kind } as never);
      expect(text).not.toMatch(NAMES);
      expect(text).not.toMatch(/\bEDC\b|3 rows of 4/);
    }
  });
});

describe("room names on an 11x17 set", () => {
  it("print at the issue check's smallest text or larger", () => {
    const lines = printRoomTagLines({ name: "Y132 Media Center", number: "132", area: "", areaMeasured: true });
    for (const line of lines) expect(line.pt * halfSizeTransform().scale).toBeGreaterThanOrEqual(MIN_TEXT_PT);
    expect(lines[1]!.dyIn - lines[0]!.dyIn).toBeGreaterThan(lines[0]!.pt / 72);
  });
});

describe("zone colors", () => {
  it("keep the first ten, and give each of 300 zones its own color and tint", () => {
    expect(ZONE_COLORS.slice(0, 10).map((color) => color.name)).toEqual(["Blue", "Green", "Orange", "Red", "Purple", "Teal", "Brown", "Pink", "Olive", "Gray"]);
    expect(zoneColorAt(10).name).toBe("Navy");
    const hex = (rgb: readonly number[]) => rgb.map((c) => Math.round(c * 255)).join(",");
    const colors = Array.from({ length: 300 }, (_, at) => zoneColorAt(at));
    expect(new Set(colors.map((color) => color.name)).size).toBe(300);
    expect(new Set(colors.map((color) => hex(paleOf(color.rgb)))).size).toBe(300);
    expect(colors.every((color) => color.rgb.every((c) => c >= 0 && c <= 1))).toBe(true);
  });
});
