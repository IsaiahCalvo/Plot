// KAL-612 fixes 125, end to end: camera coverage on a school plan whose job holds the bid's camera types.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/**
 * A 36 x 24 in plan at 1/8" = 1'-0": a 200 ft corridor with a stem off it at a T (as fixes 118 and 122 draw it), a
 * STAIR word and a VESTIBULE word away from both. The job holds the school bid's indoor dome (N60), dual head (R40),
 * 3-sensor (R42) and fisheye (P30), as jobs 03 and 04 do.
 */
async function schoolPlan(file: string): Promise<string> {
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
  page.drawText("CORRIDOR", { x: 1508, y: 500, size: 10, font });
  page.drawText("STAIR", { x: 400, y: 300, size: 12, font });
  page.drawText("VESTIBULE", { x: 2300, y: 1200, size: 12, font });
  writeFileSync(file, await pdf.save());
  return file;
}

const root = mkdtempSync(path.join(tmpdir(), "plot-f125-cli-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
const AV = (model: string) => `Avigilon ${model}`;
let at = (_x: number, _y: number) => "";

describe("camera coverage names the bid's dual head, aims crossings and offers swaps (jobs 03 and 04)", () => {
  beforeAll(async () => {
    await ok("job", "new", "S", "--name", "S");
    await ok("sheet", "plan", "S", "B01", "--file", await schoolPlan(path.join(root, "plan.pdf")));
    await ok("sheet", "scale", "S", "B01", "--printed", `1/8" = 1'-0"`);
    const plan = (await ok("sheet", "list", "S")).find((one: any) => one.sheet === "B01").plan;
    at = (x, y) => `${(plan.box.x + x * plan.pointIn).toFixed(3)},${(plan.box.y + (24 * 72 - y) * plan.pointIn).toFixed(3)}`;
    for (const [name, code] of [["CM1", "N60"], ["CM3", "R40"], ["CM5", "R42"], ["CM9", "P30"]]) {
      await ok("block", "add", "S", "--name", name!, "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", code!);
    }
    // A dome and a 3-sensor in rooms away from the corridors, so the job hangs both inside.
    await ok("device", "add", "S", "--block", "CM1", "--sheet", "B01", "--at", at(2400, 1500), "--location", "Office 120");
    await ok("device", "add", "S", "--block", "CM5", "--sheet", "B01", "--at", at(2200, 1500), "--location", "Library 130");
  }, 120_000);

  const rooms = async () => (await ok("camera", "coverage", "S", "B01")).rooms;
  const main = (r: any) => r.places.find((one: any) => one.lengthFt > 150);

  it("names the dual head first along a corridor, with a spot and aim for each, and the dome under or", async () => {
    const row = main(await rooms());
    expect(row).toMatchObject({ takes: 4, has: 0, camera: AV("6.0C-H5DH-DO1-IR"), add: 2, or: { camera: AV("4.0C-H6A-D1"), takes: 4 } });
    expect(row.spots).toHaveLength(2);
    for (const spot of row.spots) expect(spot.aimDeg === 90 || spot.aimDeg === 89 || spot.aimDeg === 91).toBe(true);
  }, 120_000);

  it("gives the crossing's 3-sensor a head down each way, with the step that aims it", async () => {
    const r = await rooms();
    const cross = r.crossings[0];
    expect(cross).toMatchObject({ ways: 3, camera: AV("9.0C-H5A-3MH"), aimDeg: expect.any(Number) });
    expect(cross.headsDeg).toHaveLength(3);
    // The T: east, west and south down the stem.
    for (const deg of [90, 180, 270]) expect(cross.headsDeg.some((one: number) => Math.abs(one - deg) <= 15)).toBe(true);
    expect(r.hint).toMatch(/aim a head down each way with plot device view "S" <its tag> --heads \d+,\d+,\d+/);
  }, 120_000);

  it("offers one dual head in place of two domes once the aimed crossing camera looks down the corridor", async () => {
    const r = await rooms();
    await ok("device", "add", "S", "--block", "CM5", "--sheet", "B01", "--at", r.crossings[0].at, "--location", "Corridor at the T");
    const tag = (await ok("device", "list", "S")).filter((one: any) => one.block === "CM5").pop().device;
    await ok("device", "view", "S", tag, "--heads", r.crossings[0].headsDeg.join(","));
    await ok("device", "add", "S", "--block", "CM1", "--sheet", "B01", "--at", at(500, 836), "--at", at(1000, 836), "--location", "Corridor 101");
    const after = await rooms();
    const corridor = after.corridors.find((one: any) => one.lengthFt > 150);
    expect(corridor.has).toBeGreaterThanOrEqual(corridor.takes);
    expect(corridor.swap).toMatchObject({ camera: AV("6.0C-H5DH-DO1-IR"), takes: 1, for: [expect.any(String), expect.any(String)] });
    expect(after.hint).toMatch(/A dual head \(Avigilon 6\.0C-H5DH-DO1-IR\) looks both ways down a corridor, so it can take the place of two domes/);
  }, 120_000);

  it("offers the job's fisheye in place of the dome in a vestibule, never the stair's", async () => {
    await ok("device", "add", "S", "--block", "CM1", "--sheet", "B01", "--at", at(2340, 1196), "--location", "Vestibule");
    const reply = await ok("camera", "coverage", "S", "B01");
    expect(reply.mustSee.fisheyeSwaps).toEqual([expect.objectContaining({ place: "VESTIBULE", camera: AV("8.0C-H5A-FE-DO1") })]);
    expect(reply.mustSee.hint).toMatch(/In a vestibule or foyer, a fisheye \(Avigilon 8\.0C-H5A-FE-DO1\) on the ceiling sees the whole room/);
  }, 120_000);
});
