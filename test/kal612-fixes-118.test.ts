import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { namesNumber, placeWords, roomNumberOf } from "../src/document/camera-must-see.ts";
import { corridorAt, corridorCrossings, corridorNear, distinctRuns, inkGrid, wallRuns } from "../src/document/corridor-walk.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import type { ConePoint } from "../src/document/view-cone-geometry.ts";

/**
 * Blind test set 7 round 2, group 118 (KAL-612 fixes 118): camera coverage. Corridors measured off the plan's own lines
 * (job 01, Galaxy levels 9 to 11), cameras on the floor's other Sheets (job 04, St. Joseph High School, B03 to B06), a
 * room matched by the number in a camera's Location ("Corridor E101", job 04), and a multisensor where corridors meet
 * (jobs 03 and 04, T101 and T106A).
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f118-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...a: string[]): Promise<any> => {
  const r = (await runCommand(root, a)) as any;
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};

/** 1/8" = 1'-0": paper inches for each foot. */
const PER_FT = 0.125;
const p = (xIn: number, yIn: number): ConePoint => ({ xIn, yIn });
const line = (x0: number, y0: number, x1: number, y1: number): ConePoint[] => [p(x0, y0), p(x1, y1)];
const BOX = { x0: 0, y0: 0, x1: 48, y1: 32 };
const gridOf = (lines: ConePoint[][]) => inkGrid(wallRuns(lines, PER_FT), BOX, 0.33 * PER_FT);

/** A corridor 8 ft wide (1 in) and 200 ft long (25 in), walls at y 10 and 11 from x 5 to 30. */
const straight = [line(5, 10, 30, 10), line(5, 11, 30, 11)];

describe("a corridor measured off the plan's lines (item 1)", () => {
  it("walks a straight corridor end to end and reads its width", () => {
    const run = corridorAt(gridOf(straight), p(17.5, 10.5), PER_FT)!;
    expect(run).not.toBeNull();
    expect(run.widthFt).toBeGreaterThan(7);
    expect(run.widthFt).toBeLessThan(9);
    expect(run.lengthFt).toBeGreaterThan(185);
    expect(run.lengthFt).toBeLessThan(215);
  });

  it("walks past a door's opening and the short lines of its frame", () => {
    // A 3 ft door in the top wall, with a 1 ft jamb line on each side.
    const doors = [line(5, 10, 15, 10), line(15.375, 10, 30, 10), line(15, 9.875, 15, 10), line(15.375, 9.875, 15.375, 10), line(5, 11, 30, 11)];
    const run = corridorAt(gridOf(doors), p(22, 10.5), PER_FT)!;
    expect(run.lengthFt).toBeGreaterThan(185);
  });

  it("finds the corridor from a name that sits a little off its middle", () => {
    expect(corridorNear(gridOf(straight), p(17.5, 10.8), PER_FT)?.lengthFt).toBeGreaterThan(185);
  });

  it("measures nothing in an open room or a closet", () => {
    const room = [line(5, 5, 30, 5), line(5, 25, 30, 25), line(5, 5, 5, 25), line(30, 5, 30, 25)];
    expect(corridorAt(gridOf(room), p(17.5, 15), PER_FT)).toBeNull();
    const closet = [line(5, 5, 5.25, 5), line(5, 5.25, 5.25, 5.25), line(5, 5, 5, 5.25), line(5.25, 5, 5.25, 5.25)];
    expect(corridorAt(gridOf(closet), p(5.125, 5.125), PER_FT)).toBeNull();
  });

  it("drops a short line that is no wall (a bench, a letter, a hatch stroke)", () => {
    const walls = wallRuns([...straight, line(17, 10.4, 17.3, 10.4)], PER_FT);
    expect(walls.length).toBe(2);
  });

  it("counts a corridor named twice once: the second run counts only the feet the first did not walk", () => {
    const grid = gridOf(straight);
    const a = corridorAt(grid, p(10, 10.5), PER_FT)!;
    const b = corridorAt(grid, p(25, 10.5), PER_FT)!;
    const own = distinctRuns([a, b], PER_FT);
    expect(own.filter((one) => one === null).length).toBe(1);
    expect(own.find((one) => one !== null)!.lengthFt).toBeGreaterThan(185);
    // A second corridor of its own keeps its feet.
    const other = corridorAt(gridOf([...straight, line(5, 20, 30, 20), line(5, 21, 30, 21)]), p(17.5, 20.5), PER_FT)!;
    expect(distinctRuns([a, other], PER_FT).every((one) => one !== null && one.lengthFt > 185)).toBe(true);
  });
});

describe("spots where corridors meet (item 5)", () => {
  const across = (top: boolean) => [
    ...(top ? [line(5, 10, 17, 10), line(18, 10, 30, 10), line(17, 2, 17, 10), line(18, 2, 18, 10)] : [line(5, 10, 30, 10)]),
    line(5, 11, 17, 11),
    line(18, 11, 30, 11),
    line(17, 11, 17, 25),
    line(18, 11, 18, 25),
  ];
  const meet = (lines: ConePoint[][]) => {
    const grid = gridOf(lines);
    const runs = [corridorAt(grid, p(9, 10.5), PER_FT)!, corridorAt(grid, p(17.5, 20), PER_FT)!];
    expect(runs.every(Boolean)).toBe(true);
    return corridorCrossings(runs, PER_FT);
  };

  it("finds a T where a corridor runs into another, 3 ways", () => {
    const [one, ...rest] = meet(across(false));
    expect(rest).toEqual([]);
    expect(one!.arms).toBe(3);
    expect(Math.abs(one!.at.xIn - 17.5)).toBeLessThan(1);
    expect(Math.abs(one!.at.yIn - 10.5)).toBeLessThan(1);
  });

  it("finds a crossing, 4 ways", () => {
    const found = meet(across(true));
    expect(found.length).toBe(1);
    expect(found[0]!.arms).toBe(4);
  });

  it("finds none where two corridors run side by side", () => {
    const grid = gridOf([...straight, line(5, 20, 30, 20), line(5, 21, 30, 21)]);
    expect(corridorCrossings([corridorAt(grid, p(17.5, 10.5), PER_FT)!, corridorAt(grid, p(17.5, 20.5), PER_FT)!], PER_FT)).toEqual([]);
  });
});

describe("a room matched by its number (item 4)", () => {
  const w = (text: string, x0: number, y0: number, high = 0.1) => ({ text, x0, y0, x1: x0 + text.length * 0.08, y1: y0 + high });

  it("reads the number printed just under a room's name", () => {
    const name = w("CORRIDOR", 10, 5);
    const words = [name, w("E101", 10.16, 5.14), w("E205", 10.16, 7)];
    expect(roomNumberOf(name, words)).toBe("e101");
  });

  it("reads no number that stands to one side, far below, or is a plain word", () => {
    const name = w("CORRIDOR", 10, 5);
    expect(roomNumberOf(name, [name, w("E101", 12, 5.14)])).toBeNull();
    expect(roomNumberOf(name, [name, w("E101", 10.16, 5.6)])).toBeNull();
    expect(roomNumberOf(name, [name, w("NORTH", 10.16, 5.14)])).toBeNull();
  });

  it("matches a Location that names the number as a word of its own", () => {
    expect(namesNumber(` ${placeWords("Corridor E101")} `, "e101")).toBe(true);
    expect(namesNumber(` ${placeWords("Corridor E1015")} `, "e101")).toBe(false);
    expect(namesNumber(` ${placeWords("Corridor")} `, null)).toBe(false);
  });
});

/**
 * A 36 x 24 in plan at 1/8" = 1'-0" (9 pt a foot): a corridor 8 ft wide and 200 ft long, CORRIDOR over 101 in it, and a
 * stem corridor running off it at a T, its own CORRIDOR name in it.
 */
async function corridorPlan(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText(`FIRST FLOOR PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
  const wall = (x0: number, y0: number, x1: number, y1: number) => page.drawLine({ start: { x: x0, y: y0 }, end: { x: x1, y: y1 }, thickness: 2 });
  wall(300, 872, 2100, 872);
  wall(300, 800, 1500, 800);
  wall(1572, 800, 2100, 800);
  wall(1500, 800, 1500, 300);
  wall(1572, 800, 1572, 300);
  page.drawText("CORRIDOR", { x: 700, y: 840, size: 12, font });
  page.drawText("101", { x: 722, y: 826, size: 12, font });
  page.drawText("CORRIDOR", { x: 1508, y: 500, size: 10, font });
  writeFileSync(file, await pdf.save());
  return file;
}

describe("camera coverage on a plan with drawn corridors (items 1, 3, 4 and 5)", () => {
  let k = 0;
  let x0 = 0;
  let y0 = 0;
  /** A spot on the PDF page (points, from the bottom) as Viewport inches "x,y". */
  const at = (x: number, y: number) => `${(x0 + x * k).toFixed(3)},${(y0 + (24 * 72 - y) * k).toFixed(3)}`;
  beforeAll(async () => {
    const plan = await corridorPlan(path.join(root, "corridor.pdf"));
    await run("job", "new", "C", "--name", "C");
    await run("sheet", "plan", "C", "B01", "--file", plan);
    await run("sheet", "scale", "C", "B01", "--printed", `1/8" = 1'-0"`);
    const plan1 = (await run("sheet", "list", "C")).find((one: any) => one.sheet === "B01").plan;
    k = plan1.pointIn;
    x0 = plan1.box.x;
    y0 = plan1.box.y;
  }, 120_000);

  const rooms = async (sheet = "B01") => (await run("camera", "coverage", "C", sheet)).rooms;
  const main = (r: any) => r.places.find((one: any) => one.lengthFt > 150);
  const stem = (r: any) => r.places.find((one: any) => one.lengthFt < 100);
  const dome = (sheet: string, spot: string, ...more: string[]) => run("device", "add", "C", "--block", "Verkada CD53", "--sheet", sheet, "--at", spot, ...more);

  it("measures each named corridor off the drawn walls: 200 ft takes 4, its 55 ft stem 2", async () => {
    const r = await rooms();
    expect(main(r)).toMatchObject({ kind: "corridor", from: "the plan's words, measured off its lines", lengthFt: expect.any(Number), takes: 4, has: 0 });
    expect(Math.abs(main(r).lengthFt - 200)).toBeLessThanOrEqual(10);
    expect(stem(r)).toMatchObject({ takes: 2, has: 0 });
    expect(r.hint).toMatch(/measures each corridor the plan names along the walls it draws/);
    expect(r.crossings).toBeUndefined();
    expect(main(r).or).toBeUndefined();
  }, 120_000);

  it("counts a camera hung in the corridor, and none in a room past its wall", async () => {
    await dome("B01", at(400, 836));
    await dome("B01", at(400, 1000));
    expect(main(await rooms()).has).toBe(1);
  }, 120_000);

  it("counts a camera on a lined-up Sheet of the same floor at its spot on this plan", async () => {
    await run("sheet", "add", "C", "--section", "B", "--name", "First Floor East", "--floor", "1");
    await run("sheet", "plan", "C", "B02", "--file", path.join(root, "corridor.pdf"));
    await run("sheet", "line-up", "C", "B02", "--at", at(1536, 836), "--to", "B01", "--to-at", at(1536, 836));
    await dome("B02", at(1536, 400));
    expect(stem(await rooms()).has).toBe(1);
  }, 120_000);

  it("counts a camera on the floor's other Sheet whose Location names the corridor's number, not one on another floor", async () => {
    await run("sheet", "add", "C", "--section", "B", "--name", "Second Floor", "--floor", "2");
    await run("sheet", "plan", "C", "B03", "--file", path.join(root, "corridor.pdf"));
    await dome("B03", at(2000, 1200), "--location", "Corridor 101");
    expect(main(await rooms()).has).toBe(1);
    await run("sheet", "add", "C", "--section", "B", "--name", "First Floor West", "--floor", "1");
    await run("sheet", "plan", "C", "B04", "--file", path.join(root, "corridor.pdf"));
    await dome("B04", at(2000, 1200), "--location", "Corridor 101");
    expect(main(await rooms()).has).toBe(2);
  }, 120_000);

  it("offers a multisensor where corridors meet once the job hangs one, and drops the spot when one hangs there", async () => {
    await run("device", "add", "C", "--block", "i-PRO WV-S8544L", "--sheet", "B01", "--at", at(2000, 1200));
    const r = await rooms();
    expect(r.crossings).toHaveLength(1);
    expect(r.crossings[0]).toMatchObject({ ways: 3, camera: expect.stringMatching(/^i-PRO /) });
    expect(r.hint).toMatch(/Where corridors meet, a multisensor can look down each way/);
    // Along the corridor, a dual head or better stands for two domes: 200 ft takes 2.
    expect(main(r).or).toMatchObject({ camera: expect.stringMatching(/^i-PRO /), takes: 2 });
    await run("device", "add", "C", "--block", "i-PRO WV-S8544L", "--sheet", "B01", "--at", r.crossings[0].at);
    expect((await rooms()).crossings).toBeUndefined();
  }, 120_000);
});
