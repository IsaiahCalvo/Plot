import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-738, Bellmawr B01 (blind test 02, round 3, gap 7): Burke's basement, first and second floor plans sit on one
 * Sheet as floor areas. INT-15 in the basement measured straight across the page to the first-floor MDF, about 180 ft,
 * and `closet spot --riser` in the basement area moved the MDF's tag instead of marking the riser. A riser tag now
 * stands in the basement area beside the MDF's own tag, and a basement cable measures to it, then 14 ft up a floor.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-738-riser-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = (await runCommand(root, argv)) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rows = async (job: string): Promise<Record<string, Record<string, string>>> => {
  const cable = await ok("schedule", "show", job, "cable");
  return Object.fromEntries(cable.groups.flatMap((g: any) => g.rows.map((r: any) => [r.cells["Cable Tag"], r.cells])));
};
const feet = (text: string): number => Number(/(\d+) ft/.exec(text)?.[1] ?? NaN);

describe("a riser on a Sheet of several floors", () => {
  it("stands beside the closet's own tag, and a basement cable measures to it, then up", { timeout: 180_000 }, async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("sheet", "scale", "R", "B01", "--scale", "1\" = 10'-0\"");
    await ok("sheet", "area", "add", "R", "B01", "--rect", "0,0,8,6", "--floor", "P1", "--name", "Basement Floor Plan");
    await ok("closet", "add", "R", "--floor", "1", "--room", "101");
    await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "20,12");
    await ok("device", "add", "R", "--block", "Verkada CD53", "--sheet", "B01", "--at", "4,3", "--at", "18,12");
    let cables = await rows("R");
    // The basement camera does not measure across the page to the first-floor tag.
    expect(cables["C-P1-01"]!.Length ?? "", JSON.stringify(cables["C-P1-01"])).toBe("");
    const first = Object.keys(cables).find((tag) => tag !== "C-P1-01")!;
    expect(Object.keys(cables).length, Object.keys(cables).join()).toBe(2);
    const upstairs = cables[first]!.Length!;
    expect(feet(upstairs)).toBeGreaterThan(0);
    await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "5,4", "--riser");
    const closet = (await ok("closet", "list", "R")).closets[0];
    expect(closet.devices).toBe(2);
    cables = await rows("R");
    // 1.4 in on the plan at 10 ft an inch, 14 ft up a floor, slack, rounded up to 5 ft.
    const down = cables["C-P1-01"]!;
    expect(down.Pathway).toMatch(/up 1 floor/);
    expect(feet(down.Length!)).toBeGreaterThanOrEqual(25);
    expect(feet(down.Length!)).toBeLessThanOrEqual(45);
    // The first-floor camera still measures to the MDF's own tag, which stayed put.
    expect(cables[first]!.Length).toBe(upstairs);
  });
});
