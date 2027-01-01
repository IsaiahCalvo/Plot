import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { backboneFeet } from "../src/document/set-schedules/route-estimate.ts";
import { allSheets } from "../src/document/sheet.ts";

/**
 * KAL-612 fixes 106 (blind test set 6, round 5, job 01 Battery Parking Garage):
 * - Plans drawn turned against each other line up by two spots both show, or one spot and a turn (limit 1: the original
 *   garage SE-100 and the addition SE-108 are drawn turned, and one pin maps the scale only).
 * - `sheet line-up` says where each closet lands on the other plan, so a pin can be checked (limit 2).
 * - The no-length hint says a pin needs a spot both plans show.
 * One spot keeps fixes 102's map exactly (test/kal612-fixes-102.test.ts).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
let root = "";

const run = (...argv: string[]) => runCommand(root, argv);
async function ok(...argv: string[]): Promise<any> {
  const reply = await run(...argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const closet = (plot: PlotDocument, name: string) => closetsOf(plot as never).find((one) => one.name === name)!;
const across = (job: string): number | null => {
  const plot = doc(job);
  return backboneFeet(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"));
};

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f106-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/**
 * A building (B01, a PDF plan) and its addition (B02, another drawing) on floor 1, both at 1 in = 10 ft. The MDF is on
 * B01 at 4,14 and IDF 2 on B02 at 14,10, with a fiber backbone between them and no length typed.
 */
async function addition(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "add", job, "--section", "B", "--name", "Addition", "--floor", "1");
  await ok("sheet", "plan", job, "B01", "--file", PLAN, "--page", "1");
  await ok("sheet", "scale", job, "B01", "--from", "10,10", "--to", "11,10", "--length", "10'", "--snap", "off");
  await ok("sheet", "plan", job, "B02", "--file", AERIAL);
  await ok("sheet", "scale", job, "B02", "--from", "10,10", "--to", "11,10", "--length", "10'", "--snap", "off");
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF 2");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "4,14");
  await ok("closet", "spot", job, "IDF 2", "--sheet", "B02", "--at", "14,10");
  await ok("riser", "backbone", "edit", job, "--from", "IDF 2", "--cables", "N1");
}

// B02's east is B01's south: B02 is drawn turned 90° clockwise from B01's view of it. IDF 2, 4 in east of the pinned
// spot on B02, stands 4 in south of it on B01 (10,14): 6 in, 60 ft, from the MDF. Unturned it would land at 14,10: 140 ft.
const TURNED = ["--at", "10,10", "--to", "B01", "--to-at", "10,10", "--at", "12,10", "--to-at", "10,12"];

describe("plans drawn turned line up by two spots (job 01 limit 1)", { timeout: 240_000 }, () => {
  it("turns the map by the two spots, and says the turn", async () => {
    await addition("A");
    const reply = await ok("sheet", "line-up", "A", "B02", ...TURNED);
    expect(reply.lineUp).toEqual({ sheet: "B02", to: "B01", spots: 2, turnDeg: 90 });
    expect(reply.note).toContain("B01 turned 90° clockwise from B02");
    expect(reply.warning).toBeUndefined();
    expect(across("A")).toBeCloseTo(60, 1);
  });

  it("maps the same both ways: a pin held by the other plan runs backward", async () => {
    await addition("B");
    const reply = await ok("sheet", "line-up", "B", "B01", "--at", "10,10", "--to", "B02", "--to-at", "10,10", "--at", "10,12", "--to-at", "12,10");
    expect(reply.lineUp.turnDeg).toBe(-90);
    expect(reply.note).toContain("turned 90° counterclockwise");
    expect(across("B")).toBeCloseTo(60, 1);
  });

  it("takes one spot and --turn for the same line-up", async () => {
    await addition("C");
    const reply = await ok("sheet", "line-up", "C", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10", "--turn", "90");
    expect(reply.lineUp).toEqual({ sheet: "B02", to: "B01", spots: 1, turnDeg: 90 });
    expect(across("C")).toBeCloseTo(60, 1);
  });

  it("keeps one spot as fixes 102 made it: no turn, and the same reply", async () => {
    await addition("D");
    const reply = await ok("sheet", "line-up", "D", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10");
    expect(reply.lineUp).toEqual({ sheet: "B02", to: "B01" });
    expect(reply.note).toContain("each at its own scale");
    expect(across("D")).toBeCloseTo(140, 1);
    const sheet = allSheets(doc("D")).find((one) => one.id === "B2")!;
    expect(sheet.lineUp).not.toHaveProperty("at2");
    expect(sheet.lineUp).not.toHaveProperty("turnDeg");
  });

  it("keeps both spots through a save and a reopen, and a new pin takes their place", async () => {
    await addition("E");
    await ok("sheet", "line-up", "E", "B02", ...TURNED);
    const sheet = allSheets(doc("E")).find((one) => one.id === "B2")!;
    expect(sheet.lineUp?.at2?.u).toBeGreaterThan(0);
    expect(sheet.lineUp?.to2?.v).toBeGreaterThan(0);
    await ok("sheet", "line-up", "E", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10");
    expect(allSheets(doc("E")).find((one) => one.id === "B2")!.lineUp).not.toHaveProperty("at2");
    expect(across("E")).toBeCloseTo(140, 1);
  });
});

describe("two spots it can't use are refused, and spots that disagree with the scales warn", { timeout: 240_000 }, () => {
  it("refuses two spots too close, a --turn beside two spots, and a spot short of its pair", async () => {
    await addition("R");
    const close = await run("sheet", "line-up", "R", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10", "--at", "10.5,10", "--to-at", "10,10.5");
    expect(close.ok ? "" : close.error).toBe("The two spots on B02 are 5 ft apart. Pick two spots at least 10 ft apart, so they fix the turn between the plans.");
    const both = await run("sheet", "line-up", "R", "B02", ...TURNED, "--turn", "90");
    expect(both.ok ? "" : both.error).toContain("Two spots set the turn themselves");
    const short = await run("sheet", "line-up", "R", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10", "--at", "12,10");
    expect(short.ok ? "" : short.error).toContain("Give one --to-at for each --at");
    const bad = await run("sheet", "line-up", "R", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10", "--turn", "east");
    expect(bad.ok ? "" : bad.error).toContain("--turn takes degrees clockwise");
  });

  it("warns when the spots stand farther apart on one plan than the other, and lines up by the spots", async () => {
    await addition("W");
    const reply = await ok("sheet", "line-up", "W", "B02", "--at", "10,10", "--to", "B01", "--to-at", "10,10", "--at", "13,10", "--to-at", "10,12");
    expect(reply.warning).toBe("The two spots are 30 ft apart on B02 and 20 ft apart on B01, at each plan's scale. Plot lines the plans up by the spots. Check that each spot is the same point of the building on both plans, or check each plan's scale with sheet scale.");
    // 4 in east on B02 is 4 x 2/3 in south on B01: 10,12.667, 1.333 in (13.3 ft) up and 6 in (60 ft) across from the MDF.
    expect(across("W")).toBeCloseTo(73.3, 1);
  });
});

describe("the reply says where each closet lands on the other plan (job 01 limit 2)", { timeout: 240_000 }, () => {
  it("lands IDF 2 on B01 and the MDF on B02, each with the closet nearest there", async () => {
    await addition("L");
    const reply = await ok("sheet", "line-up", "L", "B02", ...TURNED);
    expect(reply.lands).toEqual([
      { closet: "IDF 2", on: "B02", at: "14.000,10.000", to: "B01", lands: "10.000,14.000", nearest: "MDF", feetOff: 60 },
      { closet: "MDF", on: "B01", at: "4.000,14.000", to: "B02", lands: "14.000,16.000", nearest: "IDF 2", feetOff: 60 },
    ]);
    expect(reply.note).toContain("Check lands: where each closet falls on the other plan");
  });

  it("says when a closet lands off the other plan", async () => {
    await addition("O");
    await ok("closet", "add", "O", "--floor", "1", "--name", "IDF 3");
    await ok("closet", "spot", "O", "IDF 3", "--sheet", "B02", "--at", "1,3");
    const reply = await ok("sheet", "line-up", "O", "B02", "--at", "10,10", "--to", "B01", "--to-at", "4,20", "--dry-run");
    const far = reply.lands.find((one: { closet: string }) => one.closet === "IDF 3");
    expect(far).toMatchObject({ on: "B02", to: "B01", offPlan: true });
    // IDF 2 (14,10) lands at 8,20, off B01's plan too.
    expect(reply.note).toContain("IDF 2, IDF 3 land off the other plan. That is right when that plan shows only part of the floor; if not, check the spots.");
  });
});

describe("the no-length hint says a pin needs a spot both plans show", { timeout: 240_000 }, () => {
  it("in the backbone edit and at Issue", async () => {
    await addition("H");
    const reply = await ok("riser", "backbone", "edit", "H", "--from", "IDF 2", "--cables", "N1");
    expect(reply.warning).toContain("A pin needs a spot both plans show, such as a column or a stair corner. If they share one, pin them together there: plot sheet line-up H B02 --at x,y --to B01 --to-at x,y. Give --at and --to-at twice when one plan is drawn turned.");
    const lines = (await ok("job", "issue", "H")).warnings.filter((line: string) => /backbone/i.test(line));
    expect(lines[0]).toContain("A pin needs a spot both plans show, such as a column or a stair corner.");
    expect(lines[0]).toContain("Give --at and --to-at twice when one plan is drawn turned.");
  });
});
