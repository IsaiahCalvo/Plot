import { appendFileSync, copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { backboneFeet } from "../src/document/set-schedules/route-estimate.ts";

/**
 * KAL-612 fixes 138 (blind test set 8 round 3, job 02 Washington Irving: runs across plans).
 * - Item 1: Area A and Area B plans of one floor were taken as stacked floors when their pages matched by size and
 *   scale, so a run skipped his pin and measured its closet floor leg to where first floor Area A's own run leaves its
 *   page: the second floor Area A run read 24.9 ft where the pins give about 71 ft. The page match a pin chain takes
 *   now needs pages laid out alike (one area, near the same share of the page shown), and a run with feet typed off the
 *   Page no longer marks the closet's spot.
 * - Item 2: so the runs from Area A plans to the MDF on the Area B plan measure through the pins with --beyond 0.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const SCALE = `1/16" = 1'-0"`;
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f138-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** First floor Area A and B and second floor Area A, each cut from a page laid out like the job's (about half shown). */
async function areaJob(): Promise<void> {
  await ok("job", "new", "W", "--name", "W");
  await ok("sheet", "title", "W", "B01", "--field", "drawingTitle", "--value", "First Floor Plan - Area A");
  await ok("sheet", "floor", "W", "B01", "--floor", "1");
  await ok("sheet", "add", "W", "--section", "B", "--name", "First Floor Plan - Area B", "--floor", "1");
  await ok("sheet", "add", "W", "--section", "B", "--name", "Second Floor Plan - Area A", "--floor", "2");
  // Area A's crop on both floors, Area B's overlapping it: each page shows one area, not two plans side by side.
  await ok("sheet", "plan", "W", "B01", "--file", PLAN, "--page", "1", "--crop", "600,300,2600,1900", "--printed", SCALE);
  // Area B is another page of the set: a copy of the plan file with a byte more, so its tag is not on Area A's page.
  const areaB = path.join(root, "area-b.pdf");
  copyFileSync(PLAN, areaB);
  appendFileSync(areaB, "\n%area b\n");
  await ok("sheet", "plan", "W", "B02", "--file", areaB, "--page", "1", "--crop", "400,250,2650,1950", "--printed", SCALE);
  await ok("sheet", "plan", "W", "B03", "--file", PLAN, "--page", "1", "--crop", "600,300,2600,1900", "--printed", SCALE);
  await ok("closet", "add", "W", "--floor", "1", "--name", "MDF");
  await ok("closet", "floor-rule", "W", "--floor", "2", "--closet", "MDF");
  await ok("device", "add", "W", "--block", "C", "--sheet", "B01", "--at", "10,12", "--location", "Corridor");
  await ok("device", "add", "W", "--block", "C", "--sheet", "B03", "--at", "10,12", "--location", "Corridor");
  // First floor Area A's run leaves its page at the matchline, 50 ft short of the MDF.
  await ok("pathway", "add", "W", "--sheet", "B01", "--kind", "homeRun", "--to", "MDF", "--points", "10,12 21,12", "--devices", "C-1-01");
  await ok("pathway", "edit", "W", "B01/1", "--beyond", "50");
  // Second floor Area A's run ends at the riser.
  await ok("pathway", "add", "W", "--sheet", "B03", "--kind", "homeRun", "--to", "MDF", "--points", "10,12 18,12", "--devices", "C-2-01");
}

const second = async () => (await ok("pathway", "list", "W")).find((one: { pathway: string }) => one.pathway === "B03/1");

describe("item 1 and 2: a run from an Area A plan to a closet on another floor's Area B plan", { timeout: 240_000 }, () => {
  it("measures the closet floor leg through the pin, not to where another run leaves its page", async () => {
    await areaJob();
    // MDF on First Floor Area B, the riser spot set in the pin's frame.
    await ok("closet", "spot", "W", "MDF", "--sheet", "B02", "--at", "6,14");
    // First Floor Area A's matchline spot (20,10) is (4,10) on Area B: Area B is drawn 16 in. to the left on its page.
    await ok("sheet", "line-up", "W", "B01", "--at", "20,10", "--to", "B02", "--to-at", "4,10");
    const found = await second();
    // The riser (18,12) on the second floor stacks on (18,12) of First Floor Area A (same page layout), which the pin
    // carries to (2,12) on Area B: 4 + 2 = 6 in. square to the MDF at (6,14). The drawn run is 8 in., so the leg is
    // three quarters of it. The old reading took the first floor run's page edge (21,12) for the MDF: 3 in.
    expect(found.toCloset).toMatchObject({ closet: "MDF", beyondFt: 0, riserFt: 14 });
    expect(found.toCloset.closetFloorFt).toBeCloseTo((found.toCloset.drawnFt * 6) / 8, 0);
    expect((await ok("job", "check", "W")).checks.closetFloorLeg).toBeUndefined();
  });

  it("with no pin yet, counts no leg and names the one pin to set, not the page edge of another run", async () => {
    await areaJob();
    await ok("closet", "spot", "W", "MDF", "--sheet", "B02", "--at", "6,14");
    const found = await second();
    expect(found.toCloset.closetFloorFt).toBeNull();
    // The second floor's Area A plan already lines up with the first floor's on the page: one pin does it.
    expect(found.note).toContain("Pin B01 to B02, MDF's plan, where the two areas meet: plot sheet line-up W B01 --at x,y --to B02 --to-at x,y. B03 already lines up with B01 on the page.");
    expect((await ok("job", "check", "W")).checks.closetFloorLeg).toMatchObject({ ok: true, runs: ["B03/1"] });
  });

  it("keeps fix 131's typed leg: with --beyond, closetFloorFt reads 0 and the riser counts once", async () => {
    await areaJob();
    await ok("closet", "spot", "W", "MDF", "--sheet", "B02", "--at", "6,14");
    await ok("sheet", "line-up", "W", "B01", "--at", "20,10", "--to", "B02", "--to-at", "4,10");
    await ok("pathway", "edit", "W", "B03/1", "--beyond", "71");
    expect((await second()).toCloset).toMatchObject({ beyondFt: 71, riserFt: 14, closetFloorFt: 0 });
  });
});

describe("a backbone between two closets on pinned area plans", { timeout: 240_000 }, () => {
  it("measures from each closet's own floor, not from where another floor's run meets the riser", async () => {
    await ok("job", "new", "B", "--name", "B");
    // The second floor's plan comes first, with its run to IDF 1 ending at the riser, as Washington Irving's
    // sub-basement run to IDF 1 does on B01.
    await ok("sheet", "title", "B", "B01", "--field", "drawingTitle", "--value", "Second Floor Plan - Area A");
    await ok("sheet", "floor", "B", "B01", "--floor", "2");
    await ok("sheet", "add", "B", "--section", "B", "--name", "First Floor Plan - Area A", "--floor", "1");
    await ok("sheet", "add", "B", "--section", "B", "--name", "First Floor Plan - Area B", "--floor", "1");
    const areaB = path.join(root, "area-b.pdf");
    copyFileSync(PLAN, areaB);
    appendFileSync(areaB, "\n%area b\n");
    await ok("sheet", "plan", "B", "B01", "--file", PLAN, "--page", "1", "--crop", "600,300,2600,1900", "--printed", SCALE);
    await ok("sheet", "plan", "B", "B02", "--file", PLAN, "--page", "1", "--crop", "600,300,2600,1900", "--printed", SCALE);
    await ok("sheet", "plan", "B", "B03", "--file", areaB, "--page", "1", "--crop", "400,250,2650,1950", "--printed", SCALE);
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "B", "--floor", "1", "--name", "IDF 1");
    await ok("closet", "spot", "B", "MDF", "--sheet", "B03", "--at", "6,14");
    await ok("closet", "spot", "B", "IDF 1", "--sheet", "B02", "--at", "8,8");
    await ok("closet", "floor-rule", "B", "--floor", "2", "--closet", "IDF 1");
    await ok("device", "add", "B", "--block", "C", "--sheet", "B01", "--at", "10,12", "--location", "Corridor");
    await ok("pathway", "add", "B", "--sheet", "B01", "--kind", "homeRun", "--to", "IDF 1", "--points", "10,12 18,12", "--devices", "C-2-01");
    await ok("sheet", "line-up", "B", "B02", "--at", "20,10", "--to", "B03", "--to-at", "4,10");
    const drawnFt = (await ok("pathway", "list", "B")).find((one: { pathway: string }) => one.pathway === "B01/1").toCloset.drawnFt;
    const plot = openJob(root, "B").document;
    const closet = (name: string) => closetsOf(plot as never).find((one) => one.name === name)!;
    // IDF 1 at (8,8) carries by the pin to (-8,8) on Area B: 14 + 6 = 20 in. square to the MDF at (6,14). The riser end
    // (18,12) would carry to (2,12): 6 in. The run is 8 in. long.
    expect(backboneFeet(plot as never, closet("IDF 1"), closet("MDF"))).toBeCloseTo((drawnFt * 20) / 8, 0);
  });
});
