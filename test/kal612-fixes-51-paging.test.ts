import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { hornCoverageHint } from "../src/agent/commands-paging-coverage.ts";
import { pagingRoomsHint } from "../src/agent/paging-rooms-hint.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { hornLineHints } from "../src/document/systems/horn-coverage.ts";
import { roomSize, speakersForRoom } from "../src/document/systems/speaker-rooms.ts";
import { makePdfPage } from "./underlay-fixtures.ts";

/**
 * KAL-612 fixes 51 (blind test set 3: job 03 Simon & Schuster warehouse paging, job 04 Hawthorne paging add-on):
 * - Horns on a tap below their top tap hear that the top tap covers the floor with fewer horns (S&S gap 2).
 * - Two or more lines of horns get a coverage hint, not only one line (S&S gap 6).
 * - On a scanned plan, rooms outlined with `paging room` are counted by size, and the "check by eye" line clears
 *   once a plan's rooms are outlined (Hawthorne gaps 3 and 9).
 */

let root = "";
const plot = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};

/** A warehouse job at 1" = 100'-0" on 11x17 (a Viewport inch is about 45.8 ft): horns at 15 W in Warehouse 3, a row of x spots for each y. */
async function warehouse(job: string, ys: readonly number[], xs: readonly number[]): Promise<void> {
  mkdirSync(path.join(root, job));
  await plot("job", "new", job, "--name", `${job} Warehouse Paging`, "--systems", "Paging");
  await plot("sheet", "scale", job, "B01", "--scale", "1\" = 100'-0\"");
  const at = ys.flatMap((y) => xs.flatMap((x) => ["--at", `${x},${y}`]));
  await plot("device", "add", job, "--block", "HRN", "--sheet", "B01", ...at, "--zone", "1", "--location", "Warehouse 3", "--tap", "15 W @ 70 V");
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f51-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const SEVEN = [4, 6, 8, 10, 12, 14, 16];

describe("horn lines and the top tap", () => {
  it("hints at two lines farther apart than two reaches", async () => {
    await warehouse("Apart", [5, 9.4], SEVEN);
    const hints = hornLineHints(docOf("Apart") as never);
    expect(hints).toHaveLength(1);
    expect(hints[0]).toMatchObject({ kind: "lines", lines: 2, feet: 202, watts: 15, reachFt: 57, topW: 30, topReachFt: 81 });
    expect(hornCoverageHint(docOf("Apart"))).toMatch(/^Warehouse 3 on B01: its 14 horns hang in 2 lines, each 550 ft long or more, up to 202 ft apart\./);
  });

  it("hints at two close lines that only reach a long strip", async () => {
    await warehouse("Strip", [5, 7], SEVEN);
    const hints = hornLineHints(docOf("Strip") as never);
    expect(hints[0]).toMatchObject({ kind: "strip", feet: 206, lengthFt: 550 });
    expect(hornCoverageHint(docOf("Strip"))).toMatch(/reach a strip about 206 ft deep and 550 ft long/);
  });

  it("says the top tap takes about half the horns", async () => {
    expect(hornCoverageHint(docOf("Strip"))).toMatch(/At 30 W, the horn's top tap, it reaches about 81 ft, so the same floor takes about half the horns/);
  });

  it("leaves a grid of rows within two reaches alone", async () => {
    // EDC-like rows 78 ft apart, horns 71 ft apart along them: the 3 x 8 grid Plot's tool sized on Warehouse 2.
    await warehouse("Grid", [5, 6.7, 8.4], [4, 5.55, 7.1, 8.65, 10.2, 11.75, 13.3, 14.85]);
    expect(hornLineHints(docOf("Grid") as never)).toEqual([]);
  });

  it("gives paging coverage's grid at the top tap", async () => {
    const result = await plot("paging", "coverage", "Strip", "B01", "--area", "3.5,4.5 16.5,7.5");
    expect(result.gridToCover).toMatchObject({ spacingFt: 80, rows: 2, columns: 8, horns: 16 });
    expect(result.gridAtTopTap).toMatchObject({ watts: 30, reachFt: 81, spacingFt: 114, rows: 2, columns: 6, horns: 12 });
    expect(result.topTap).toMatch(/^At 30 W, the horn's top tap, a horn reaches about 81 ft, so a 2 x 6 grid of 12 horns covers this floor \(360 W\), where your tap takes 16 \(240 W\)\./);
  });

  it("says nothing of a top tap when the horns hang on it", async () => {
    await warehouse("Top", [5, 9.4], SEVEN);
    await plot("device", "set", "Top", ...Array.from({ length: 14 }, (_, i) => `HRN-1-${String(i + 1).padStart(2, "0")}`), "--tap", "30 W @ 70 V");
    expect(hornCoverageHint(docOf("Top"))).not.toMatch(/top tap/);
    const result = await plot("paging", "coverage", "Top", "B01", "--area", "3.5,4.5 16.5,7.5");
    expect(result.gridAtTopTap).toBeUndefined();
  });
});

describe("speakers a room takes, by Bogen's spacing", () => {
  it("matches Bogen's Easy Design chart at a 10 ft ceiling and runs a corridor in one row", () => {
    const ring = (w: number, h: number) => [{ xIn: 0, yIn: 0 }, { xIn: w, yIn: 0 }, { xIn: w, yIn: h }, { xIn: 0, yIn: h }];
    expect(speakersForRoom("Library", roomSize(ring(100, 70), 1))).toBe(18);
    expect(speakersForRoom("Corridor", roomSize(ring(100, 8), 1))).toBe(5);
    expect(speakersForRoom("Toilet", roomSize(ring(8, 6), 1))).toBe(1);
    expect(speakersForRoom("Gym", roomSize(ring(100, 70), 1))).toBe(1);
  });
});

describe("rooms outlined on a scanned plan", () => {
  it("counts each outlined room and clears the scan line once the plan's rooms are outlined", async () => {
    const job = "Scan";
    mkdirSync(path.join(root, job));
    await plot("job", "new", job, "--name", job);
    const scan = path.join(root, "scan.pdf");
    writeFileSync(scan, makePdfPage({ text: "" }));
    await plot("sheet", "plan", job, "B01", "--file", scan, "--fit");
    await plot("sheet", "scale", job, "B01", "--from", "6,8", "--to", "18,8", "--length", "96'");
    await plot("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--zone", "1");
    expect(await pagingRoomsHint(docOf(job))).toMatch(/^Plot can't read room names on B01: its plan is a scan/);
    // 12 by 1 in at 8 ft an inch is a 96 by 8 ft corridor: one speaker each 20 ft takes 5.
    const added = await plot("paging", "room", job, "B01", "--name", "Corridor 2", "--area", "6,7.5 18,8.5");
    expect(added.room).toMatchObject({ room: "Corridor 2", sqFt: 768, speakersItTakes: 5, speakersInIt: 1 });
    const hint = (await pagingRoomsHint(docOf(job)))!;
    expect(hint).toMatch(/^These rooms need more speakers: B01: Corridor 2 \(about 768 sq ft takes 5, has 1\)\./);
    expect(hint).not.toMatch(/can't read room names/);
    await plot("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "10.5,8", "--at", "13,8", "--at", "15.5,8", "--at", "17.5,8", "--zone", "1");
    expect(await pagingRoomsHint(docOf(job))).toBeNull();
    expect((await plot("paging", "room", job, "B01")).rooms).toEqual([expect.objectContaining({ room: "Corridor 2", speakersItTakes: 5, speakersInIt: 5 })]);
  });

  it("refuses a room with no name or no outline", async () => {
    expect((await runCommand(root, ["paging", "room", "Scan", "B01", "--name", "Stair A"])).ok).toBe(false);
    expect((await runCommand(root, ["paging", "room", "Scan", "B01", "--area", "1,1 2,2"])).ok).toBe(false);
    expect((await runCommand(root, ["paging", "room", "Scan", "B01", "--name", "Stair A", "--area", "1,1"])).ok).toBe(false);
  });
});
