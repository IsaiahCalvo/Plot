import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/links/types.ts";
import { backboneFeet, backboneFeetKnown } from "../src/document/set-schedules/route-estimate.ts";
import { fiberChainHint } from "../src/document/riser/fiber-chain-hint.ts";
import { planScaleOf } from "../src/document/plan-furniture.ts";
import { allSheets } from "../src/document/sheet.ts";

/**
 * KAL-612 fixes 102 (blind test set 6, round 4, job 01 Battery Parking Garage): floors and backbone.
 * - Plans of one building at two scales (1" = 30'-0" and 1" = 40'-0") line up in real feet once he pins a spot shared
 *   by both (`sheet line-up`), so a backbone between them measures across the floor (bug 1).
 * - The fiber chain takes legs Plot measured before a length he typed, and says when a link is typed (bug 1).
 * - A backbone that measures nothing, or only the rise between floors, is named in the edit's reply and at Issue (bug 2).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function run(...argv: string[]) {
  return runCommand(root, argv);
}

async function ok(...argv: string[]): Promise<any> {
  const reply = await run(...argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const doc = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const closet = (plot: PlotDocument, name: string) => closetsOf(plot as never).find((one) => one.name === name)!;
const feetPerIn = (plot: PlotDocument, id: string): number => 1 / planScaleOf(allSheets(plot).find((one) => one.id === id)!)! / 12;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f102-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/**
 * Floors on one PDF page each, scaled 1 in of Viewport to the feet given: floor 1 at 10 ft, floors 2 and 3 at 20 ft, as
 * a set draws its first floor at 1" = 30'-0" and the decks above at 1" = 40'-0".
 */
async function floors(job: string, scales: readonly string[]): Promise<void> {
  await ok("job", "new", job, "--name", job);
  for (let k = 2; k <= scales.length; k += 1) await ok("sheet", "add", job, "--section", "B", "--name", `Floor ${k}`, "--floor", String(k));
  for (const [k, feet] of scales.entries()) {
    const sheet = `B0${k + 1}`;
    await ok("sheet", "plan", job, sheet, "--file", PLAN, "--page", "1");
    await ok("sheet", "scale", job, sheet, "--from", "10,10", "--to", "11,10", "--length", feet, "--snap", "off");
  }
}

/** MDF on floor 1, IDF 2 on floor 2, a fiber backbone between them with no length typed. */
async function twoClosets(job: string, scales: readonly string[]): Promise<void> {
  await floors(job, scales);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "add", job, "--floor", "2", "--name", "IDF 2");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "4,4");
  await ok("closet", "spot", job, "IDF 2", "--sheet", "B02", "--at", "14,4");
  await ok("riser", "backbone", "edit", job, "--from", "IDF 2", "--cables", "N1");
}

describe("plans at two scales line up by a pinned spot (job 01 bug 1)", { timeout: 240_000 }, () => {
  it("measures the backbone across the floor in real feet, each plan at its own scale", async () => {
    await twoClosets("S", ["10'", "20'"]);
    let plot = doc("S");
    // Twice the scale: the pages do not stack, so Plot knows only the rise.
    expect(backboneFeet(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))).toBe(14);
    expect(backboneFeetKnown(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))).toBeNull();
    // IDF 2's spot on floor 2 is the spot 8 in east of the MDF on floor 1.
    const reply = await ok("sheet", "line-up", "S", "B02", "--at", "14,4", "--to", "B01", "--to-at", "12,4");
    expect(reply.lineUp).toEqual({ sheet: "B02", to: "B01" });
    expect(reply.note).toContain("each at its own scale");
    plot = doc("S");
    const feet = backboneFeet(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))!;
    expect(feet).toBeCloseTo(8 * feetPerIn(plot, "B1") + 14, 1);
    expect(backboneFeetKnown(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))).toBe(feet);
    // A spot 1 in off on floor 2 is 20 ft there, so the leg grows by 20 ft, not by 10 (page inches).
    await ok("sheet", "line-up", "S", "B02", "--at", "13,4", "--to", "B01", "--to-at", "12,4");
    plot = doc("S");
    expect(backboneFeet(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))).toBeCloseTo(feet + feetPerIn(plot, "B2"), 1);
    // --off takes the pin away: the rise alone again.
    await ok("sheet", "line-up", "S", "B02", "--off");
    plot = doc("S");
    expect(backboneFeetKnown(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))).toBeNull();
  });

  it("carries through a plan of another floor that stacks on the pinned one", async () => {
    await floors("T", ["10'", "20'", "20'"]);
    await ok("closet", "add", "T", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "T", "--floor", "3", "--name", "IDF 3");
    await ok("closet", "spot", "T", "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "spot", "T", "IDF 3", "--sheet", "B03", "--at", "14,4");
    await ok("sheet", "line-up", "T", "B02", "--at", "14,4", "--to", "B01", "--to-at", "12,4");
    const plot = doc("T");
    // B03 stacks on B02 (one page, one scale), so IDF 3 stands over the pinned spot: 8 in across floor 1, two floors up.
    expect(backboneFeetKnown(plot as never, closet(plot, "IDF 3"), closet(plot, "MDF"))).toBeCloseTo(8 * feetPerIn(plot, "B1") + 28, 1);
  });

  it("refuses a pin it can't use, in plain words", async () => {
    await floors("R", ["10'"]);
    await ok("sheet", "add", "R", "--section", "B", "--name", "Floor 2", "--floor", "2");
    const same = await run("sheet", "line-up", "R", "B01", "--at", "5,5", "--to", "B01", "--to-at", "6,6");
    expect(same.ok).toBe(false);
    const bare = await run("sheet", "line-up", "R", "B01", "--at", "5,5", "--to", "B02", "--to-at", "6,6");
    expect(bare.ok ? "" : bare.error).toContain("B02 has no floor plan");
    const off = await run("sheet", "line-up", "R", "B01", "--at", "500,5", "--to", "B01", "--to-at", "6,6");
    expect(off.ok).toBe(false);
  });

  it("keeps the pin through a save and a reopen", async () => {
    await twoClosets("K", ["10'", "20'"]);
    await ok("sheet", "line-up", "K", "B02", "--at", "14,4", "--to", "B01", "--to-at", "12,4");
    const sheet = allSheets(doc("K")).find((one) => one.id === "B2")!;
    expect(sheet.lineUp?.sheetId).toBe("B1");
    expect(sheet.lineUp?.at.u).toBeGreaterThan(0);
  });
});

/** MDF and IDF 1 on floor 1, IDF 2 over IDF 1 on floor 2, IDF 3 over it on floor 3; each runs its own fiber to the MDF. */
async function column(job: string, scales: readonly string[]): Promise<void> {
  await floors(job, scales);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "4,4");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF 1");
  await ok("closet", "spot", job, "IDF 1", "--sheet", "B01", "--at", "13,4");
  for (const floor of ["2", "3"]) {
    await ok("closet", "add", job, "--floor", floor, "--name", `IDF ${floor}`);
    await ok("closet", "spot", job, `IDF ${floor}`, "--sheet", `B0${floor}`, "--at", "13,4");
  }
  for (const name of ["IDF 1", "IDF 2", "IDF 3"]) await ok("riser", "backbone", "edit", job, "--from", name, "--cables", "N1");
}

describe("the fiber chain prefers legs Plot measured over a typed length (job 01 bug 1)", { timeout: 300_000 }, () => {
  it("links IDF 2 to the closet under it, not by the short home run typed to the MDF", async () => {
    await column("C", ["10'", "10'", "10'"]);
    // A home run he typed, shorter than any leg Plot measures: before, it decided the chain.
    await ok("riser", "backbone", "edit", "C", "--from", "IDF 2", "--length", "20");
    const chain = fiberChainHint(doc("C") as never, "C")!;
    expect(chain.links.map((one) => `${one.from}>${one.to}`)).toEqual(["IDF 1>MDF", "IDF 2>IDF 1", "IDF 3>IDF 2"]);
    expect(chain.links.some((one) => one.typed)).toBe(false);
    expect(chain.hint).not.toContain("you typed");
  });

  it("uses a typed length only where nothing measured reaches, and says so", async () => {
    // Floor 2 at twice the scale and not pinned: nothing measures to IDF 2 or past it.
    await column("D", ["10'", "20'", "20'"]);
    await ok("riser", "backbone", "edit", "D", "--from", "IDF 2", "--length", "300");
    await ok("riser", "backbone", "edit", "D", "--from", "IDF 3", "--length", "320");
    const chain = fiberChainHint(doc("D") as never, "D job")!;
    const typed = chain.links.find((one) => one.from === "IDF 2")!;
    expect(typed).toMatchObject({ to: "MDF", typed: true });
    expect(chain.hint).toContain("IDF 2 to MDF (your typed length)");
    expect(chain.hint).toContain("The link IDF 2 to MDF uses the length you typed");
    expect(chain.hint).toContain('plot sheet line-up "D job" <sheet> --at x,y --to <sheet> --to-at x,y');
  });
});

const backboneWarnings = async (job: string): Promise<string[]> => (await ok("job", "issue", job)).warnings.filter((line: string) => /backbone/i.test(line));

describe("a backbone with no length Plot can trust is named (job 01 bug 2)", { timeout: 240_000 }, () => {
  it("names the rise-only backbone at Issue and in its edit, with the pin and the typed length", async () => {
    await twoClosets("W", ["10'", "20'"]);
    const reply = await ok("riser", "backbone", "edit", "W", "--from", "IDF 2", "--length", "none");
    expect(reply.warning).toBe("The backbone from IDF 2 to MDF counts only the rise between floors, 14 ft: the closets' plans don't line up on the page, so the Cable Schedule comes up short. Type the measured length: plot riser backbone edit W --from \"IDF 2\" --to \"MDF\" --length 400. Or pin the two plans together at a spot they share (a column or a stair): plot sheet line-up W B02 --at x,y --to B01 --to-at x,y.");
    const lines = await backboneWarnings("W");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("The backbone from IDF 2 to MDF counts only the rise between floors (14 ft)");
    expect(lines[0]).toContain("plot sheet line-up <job> B02 --at x,y --to B01 --to-at x,y");
    expect(lines[0]).toContain('plot riser backbone edit <job> --from "IDF 2" --to "MDF" --length 400');
    const check = await ok("job", "check", "W");
    expect(check.checks.issue.failing.some((line: string) => line.includes("counts only the rise"))).toBe(true);
    // Pinned, Plot measures it: no warning, in the edit or at Issue.
    await ok("sheet", "line-up", "W", "B02", "--at", "14,4", "--to", "B01", "--to-at", "12,4");
    expect((await ok("riser", "backbone", "edit", "W", "--from", "IDF 2", "--length", "none")).warning).toBeUndefined();
    expect(await backboneWarnings("W")).toEqual([]);
  });

  it("goes once he types the length", async () => {
    await twoClosets("L", ["10'", "20'"]);
    expect((await ok("riser", "backbone", "edit", "L", "--from", "IDF 2", "--length", "180")).warning).toBeUndefined();
    expect(await backboneWarnings("L")).toEqual([]);
  });

  it("offers the pin for two plans of one floor with no length, and the typed length still", async () => {
    await floors("F", ["10'"]);
    await ok("sheet", "add", "F", "--section", "B", "--name", "Addition", "--floor", "1");
    // Another picture: two Sheets cut from one page share their spots, and these are two drawings.
    await ok("sheet", "plan", "F", "B02", "--file", path.resolve("scripts/demo/demo-aerial.png"));
    await ok("sheet", "scale", "F", "B02", "--from", "10,10", "--to", "11,10", "--length", "20'", "--snap", "off");
    await ok("closet", "add", "F", "--floor", "1", "--name", "MDF");
    await ok("closet", "add", "F", "--floor", "1", "--name", "IDF 2");
    await ok("closet", "spot", "F", "MDF", "--sheet", "B01", "--at", "4,4");
    await ok("closet", "spot", "F", "IDF 2", "--sheet", "B02", "--at", "14,4");
    const reply = await ok("riser", "backbone", "edit", "F", "--from", "IDF 2", "--cables", "N1");
    expect(reply.warning).toContain("The backbone from IDF 2 to MDF has no length");
    const lines = await backboneWarnings("F");
    expect(lines[0]).toContain("The backbone from IDF 2 to MDF has no length");
    expect(lines[0]).toContain("plot sheet line-up <job> <sheet> --at x,y --to <sheet> --to-at x,y");
    // Pinned, the two plans of one floor share their feet: the run across, no rise.
    await ok("sheet", "line-up", "F", "B02", "--at", "14,4", "--to", "B01", "--to-at", "12,4");
    const plot = doc("F");
    expect(backboneFeet(plot as never, closet(plot, "IDF 2"), closet(plot, "MDF"))).toBeCloseTo(8 * feetPerIn(plot, "B1"), 1);
    expect(await backboneWarnings("F")).toEqual([]);
  });
});
