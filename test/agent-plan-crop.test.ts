import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** plot sheet plan --crop and --uncrop (Crop plan, AutoCAD XCLIP). */
let root = "";
const JOB = "Crop";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} went through`);
  return reply.error;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-crop-"));
  await ok("job", "new", JOB, "--name", "Crop Job");
  await ok("sheet", "add", JOB, "--section", "B", "--name", "Second", "--floor", "2");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("plot sheet plan --crop", { timeout: 120000 }, () => {
  it("places a cropped page at a larger scale than the whole page, centered by the part it keeps", async () => {
    const whole = (await ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", '1/8" = 1\'-0"')).plan;
    const cropped = (await ok("sheet", "plan", JOB, "B02", "--file", PLAN, "--printed", '1/8" = 1\'-0"', "--crop", "0,0,1512,1080")).plan;
    expect(cropped.crop).toEqual({ x0: 0, y0: 0, x1: 1512, y1: 1080 });
    expect(cropped.feetPerInch).toBeLessThan(whole.feetPerInch);
    expect(cropped.shown.x).toBeCloseTo(cropped.box.x, 2);
    expect(whole.crop).toBeUndefined();
  });

  it("crops the plan already there without moving it, and --uncrop shows it all", async () => {
    const before = (await ok("sheet", "plan", JOB, "B01", "--crop", "100,100,900,700")).plan;
    expect(before.crop).toEqual({ x0: 100, y0: 100, x1: 900, y1: 700 });
    const after = (await ok("sheet", "plan", JOB, "B01", "--uncrop")).plan;
    expect(after.crop).toBeUndefined();
    expect(after.box).toEqual(before.box);
    expect(await refused("sheet", "plan", JOB, "B01", "--uncrop")).toContain("has no crop");
  });

  it("refuses a crop that is not four numbers, or misses the page", async () => {
    expect(await refused("sheet", "plan", JOB, "B01", "--crop", "1,2,3")).toContain("x0,y0,x1,y1");
    // A scale or a spot with no --file used to be dropped without a word (hub, 2026-11-12).
    expect(await refused("sheet", "plan", JOB, "B01", "--crop", "100,100,900,700", "--scale", '3/16" = 1\'-0"', "--at=1,1")).toMatch(/--scale and --at go with --file.*nothing changed/);
    expect(await refused("sheet", "plan", JOB, "B01", "--crop", "5000,5000,6000,6000")).toContain("frame part of the page");
  });
});
