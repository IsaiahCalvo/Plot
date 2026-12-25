import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 121 end to end: `camera coverage` on drawn corridors. One floor cut into two halves whose pages overlap
 * (job 01, Galaxy level 9), a dual head swapped in for a dome (jobs 03 and 04), the tags each row counted (job 04), and
 * the words of a callout and of a note about another floor (job 02).
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f121-"));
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

const ROOMS = ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110", "111", "112"];

/**
 * A 36 x 24 in page at 1/8" = 1'-0" (9 pt a foot), its plan slid `dx` points: a corridor 8 ft wide and 200 ft long with
 * CORRIDOR over C100 in it, twelve rooms numbered along its north side, and a callout's title and a note away from it.
 */
async function halfPlan(file: string, dx: number): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText(`FIRST FLOOR PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
  // Lines stop at the page's edge, as a page cut at its match line draws them.
  const wall = (x0: number, y0: number, x1: number, y1: number) => page.drawLine({ start: { x: Math.max(0, x0 + dx), y: y0 }, end: { x: Math.max(0, x1 + dx), y: y1 }, thickness: 2 });
  wall(300, 872, 2100, 872);
  wall(300, 800, 2100, 800);
  // Drawn twice at one spot, as some PDFs print a room's name: still one corridor.
  page.drawText("CORRIDOR", { x: 1300 + dx, y: 840, size: 12, font });
  page.drawText("CORRIDOR", { x: 1300 + dx, y: 840, size: 12, font });
  page.drawText("C100", { x: 1316 + dx, y: 826, size: 12, font });
  ROOMS.forEach((one, i) => page.drawText(`ROOM ${one}`, { x: 1100 + i * 100 + dx, y: 1000 + (i % 2) * 30, size: 10, font }));
  // A callout's title, its WB/A814 bubble under it, and a note naming the floor above.
  page.drawText("LINK", { x: 520 + dx, y: 470, size: 12, font });
  page.drawText("CORRIDOR", { x: 500 + dx, y: 456, size: 12, font });
  page.drawText("TO GYM BLDG", { x: 490 + dx, y: 442, size: 12, font });
  page.drawText("2nd FL. MAIN", { x: 900 + dx, y: 470, size: 12, font });
  page.drawText("CORRIDOR", { x: 905 + dx, y: 456, size: 12, font });
  page.drawText("ABOVE", { x: 925 + dx, y: 442, size: 12, font });
  writeFileSync(file, await pdf.save());
  return file;
}

describe("camera coverage on two halves of one floor (items 2, 3, 5 and 6)", () => {
  let k = 0;
  let x0 = 0;
  let y0 = 0;
  const at = (x: number, y: number) => `${(x0 + x * k).toFixed(3)},${(y0 + (24 * 72 - y) * k).toFixed(3)}`;
  const rooms = async (sheet: string) => (await run("camera", "coverage", "H", sheet)).rooms;
  beforeAll(async () => {
    await run("job", "new", "H", "--name", "H");
    await run("sheet", "plan", "H", "B01", "--file", await halfPlan(path.join(root, "west.pdf"), 0));
    await run("sheet", "scale", "H", "B01", "--printed", `1/8" = 1'-0"`);
    await run("sheet", "add", "H", "--section", "B", "--name", "First Floor East", "--floor", "1");
    await run("sheet", "plan", "H", "B02", "--file", await halfPlan(path.join(root, "east.pdf"), -1000));
    await run("sheet", "scale", "H", "B02", "--printed", `1/8" = 1'-0"`);
    // The engineer's indoor dual head (CM3), from the library Typical `block find` names.
    const typical = /--typical (R\d+)/.exec(String((await run("block", "find", "H", "6.0C-H5DH-DO1-IR")).hint))![1]!;
    await run("block", "add", "H", "--name", "Avigilon 6.0C-H5DH-DO1-IR", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", typical);
    const plan1 = (await run("sheet", "list", "H")).find((one: any) => one.sheet === "B01").plan;
    [k, x0, y0] = [plan1.pointIn, plan1.box.x, plan1.box.y];
  }, 120_000);

  it("reads no corridor in a callout's title or a note about the floor above", async () => {
    const r = await rooms("B01");
    expect(r.places).toHaveLength(1);
    expect(r.places[0]).toMatchObject({ place: "CORRIDOR", from: "the plan's words, measured off its lines", takes: 4 });
    expect(r.toOutline).toBeUndefined();
  }, 120_000);

  it("counts a corridor both halves show once, on the Sheet that measures more of it, and names the line-up step", async () => {
    const west = await rooms("B01");
    expect(west.drawnTwice).toEqual([expect.objectContaining({ alsoOn: "B02", countedHere: true })]);
    expect(west.hint).toMatch(/drawn on B02 too, and Plot counts it on this Sheet only/);
    expect(west.hint).toMatch(/plot sheet line-up "H" B01 --at [\d.]+,[\d.]+ --to B02 --to-at [\d.]+,[\d.]+/);
    const east = await rooms("B02");
    expect(east.drawnTwice).toEqual([expect.objectContaining({ alsoOn: "B01", countedHere: false })]);
    expect((east.places ?? []).some((one: any) => one.kind === "corridor")).toBe(false);
  }, 120_000);

  it("lists the cameras each corridor counted, and clears once the hint's dual heads go in", async () => {
    // An indoor dome in a room keeps the Sheet an indoor one (a Sheet of outdoor cameras alone gets no room counts).
    await run("device", "add", "H", "--block", "Verkada CD53", "--sheet", "B01", "--at", at(700, 1300));
    await run("device", "add", "H", "--block", "Avigilon 6.0C-H5DH-DO1-IR", "--sheet", "B01", "--at", at(800, 836));
    let r = await rooms("B01");
    expect(r.places[0]).toMatchObject({ takes: 4, has: 2, counted: [expect.stringMatching(/^C-\S+ \(2 heads\)$/)] });
    expect(r.places[0].or).toMatchObject({ takes: 2 });
    await run("device", "add", "H", "--block", "Avigilon 6.0C-H5DH-DO1-IR", "--sheet", "B01", "--at", at(1700, 836));
    r = await rooms("B01");
    expect(r.places).toBeUndefined();
    expect(r.corridors).toEqual([expect.objectContaining({ takes: 4, has: 4, counted: [expect.stringMatching(/heads/), expect.stringMatching(/heads/)] })]);
    expect(r.hint).toMatch(/has the cameras it takes: see corridors/);
  }, 120_000);

  it("still counts it once when the halves are lined up, now with the cameras on both", async () => {
    const step = (await rooms("B01")).drawnTwice[0].lineUp as string;
    await run(...step.replace(/^plot /, "").split(" ").map((one) => one.replace(/^"|"$/g, "")));
    const west = await rooms("B01");
    expect(west.drawnTwice).toEqual([{ at: expect.any(String), alsoOn: "B02", countedHere: true }]);
    expect(west.hint).toMatch(/The two plans are lined up, so the cameras on both count/);
    const east = await rooms("B02");
    expect(east.drawnTwice).toEqual([expect.objectContaining({ alsoOn: "B01", countedHere: false })]);
    expect((east.places ?? []).some((one: any) => one.kind === "corridor")).toBe(false);
  }, 120_000);
});
