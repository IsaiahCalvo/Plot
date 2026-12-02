import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { smallPlanHint } from "../src/document/plan-paper-hint.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { catalogProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { findGear } from "../src/document/wall-fields/catalog.ts";
import { openJob } from "../src/agent/session.ts";

/**
 * KAL-612 fixes 136 (blind test set 8: sheets and catalog).
 * - Item 1, jobs 01 and 02: a plan that prints under 1/16" = 1'-0" on its paper gets a hint naming Arch D.
 * - Item 2, job 02: a home run whose leg on the closet's floor Plot can't place names the plans to pin, and job check
 *   lists it; the pins chain across two area plans of the closet's floor.
 * - Item 3, job 03: the Genetec head end's Streamvault archivers, Cisco 9300 switches and Tripp Lite IP KVM are
 *   catalog boxes.
 * - Item 4, job 03: the i-PRO WV-S2552L has a library Typical (N45) and a Block in one step.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f136-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("item 1: a plan too small to read on its paper (jobs 01 and 02)", { timeout: 240_000 }, () => {
  it("names Arch D when a plan prints at 3/64 in. on 11x17, and stays quiet at 1/16 in.", async () => {
    await ok("job", "new", "S", "--name", "S");
    const placed = await ok("sheet", "plan", "S", "B01", "--file", PLAN, "--page", "1", "--printed", `1/8" = 1'-0"`, "--scale", `3/64" = 1'-0"`);
    expect(placed.plan.drawingScale).toBe(`3/64" = 1'-0"`);
    expect(placed.paperHint).toMatch(/^B01 prints at 3\/64" = 1'-0" on 11x17, under the 1\/16" = 1'-0"/);
    expect(placed.paperHint).toContain(`Arch D prints the same page twice as big, at 3/32" = 1'-0": plot job issue S --paper arch-d.`);
    const check = (await ok("job", "check", "S")).checks;
    expect(check.planScale).toMatchObject({ ok: true, plans: [{ sheet: "B01", prints: `3/64" = 1'-0"`, onArchD: `3/32" = 1'-0"` }] });

    // At 1/16 in. on 11x17, the scale SE-011 prints every floor plan at, nothing is said.
    const again = await ok("sheet", "plan", "S", "B01", "--printed", `1/8" = 1'-0"`, "--scale", `1/16" = 1'-0"`);
    expect(again.paperHint).toBeUndefined();
    expect((await ok("job", "check", "S")).checks.planScale).toBeUndefined();
  });

  it("reads the set's paper: on Arch D a 3/64 in. plan reads, and a site plan's engineer's scale never counts", async () => {
    await ok("job", "new", "D", "--name", "D");
    await ok("sheet", "plan", "D", "B01", "--file", PLAN, "--page", "1", "--printed", `1/8" = 1'-0"`, "--scale", `3/64" = 1'-0"`);
    const doc = openJob(root, "D").document;
    expect(smallPlanHint(doc, "D")?.sheets.map((one) => one.sheet)).toEqual(["B01"]);
    // The same job on Arch D prints that plan at 3/32 in.: it reads.
    const { printPaper: _paper, ...archD } = doc;
    expect(smallPlanHint(archD, "D")).toBeNull();
    await ok("sheet", "plan", "D", "B01", "--printed", `1" = 40'-0"`, "--scale", `1" = 100'-0"`);
    expect(smallPlanHint(openJob(root, "D").document, "D")).toBeNull();
  });
});

describe("item 2: a closet floor leg on area plans (job 02)", { timeout: 240_000 }, () => {
  it("names the plans to pin, lists the run at job check, and measures through the chained pins", async () => {
    const SCALE = `1/16" = 1'-0"`;
    await ok("job", "new", "W", "--name", "W");
    await ok("sheet", "title", "W", "B01", "--field", "drawingTitle", "--value", "First Floor Plan - Area A");
    await ok("sheet", "floor", "W", "B01", "--floor", "1");
    await ok("sheet", "add", "W", "--section", "B", "--name", "First Floor Plan - Area B", "--floor", "1");
    await ok("sheet", "add", "W", "--section", "B", "--name", "Basement Plan - Area B", "--floor", "-1");
    await ok("sheet", "plan", "W", "B01", "--file", PLAN, "--page", "1", "--printed", SCALE);
    await ok("sheet", "plan", "W", "B02", "--file", PLAN, "--page", "1", "--printed", SCALE);
    // The basement is one of two plans cut from one page, so it stacks on neither whole-page plan.
    await ok("sheet", "plan", "W", "B03", "--file", PLAN, "--page", "1", "--crop", "100,100,1400,2060", "--printed", SCALE);
    await ok("closet", "add", "W", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "W", "MDF", "--sheet", "B01", "--at", "12,10");
    await ok("closet", "floor-rule", "W", "--floor", "-1", "--closet", "MDF");
    await ok("device", "add", "W", "--block", "C", "--sheet", "B03", "--at", "6,10", "--location", "Corridor");
    await ok("pathway", "add", "W", "--sheet", "B03", "--kind", "homeRun", "--to", "MDF", "--points", "6,10 8,10", "--devices", "C-P1-01");
    const run = async () => (await ok("pathway", "list", "W")).find((one: { pathway: string }) => one.pathway === "B03/1");

    let found = await run();
    expect(found.toCloset.closetFloorFt).toBeNull();
    expect(found.note).toContain("Pin B03 to B02, the Area B plan on MDF's floor, at a spot both show");
    expect(found.note).toContain("plot sheet line-up W B03 --at x,y --to B02 --to-at x,y, then plot sheet line-up W B02 --at x,y --to B01 --to-at x,y.");
    const check = (await ok("job", "check", "W")).checks;
    expect(check.closetFloorLeg).toMatchObject({ ok: true, runs: ["B03/1"] });
    expect(check.closetFloorLeg.hint).toMatch(/^Home run B03\/1 counts no feet on the closet's floor/);

    // Pinned B03 to B02 and B02 to B01, the pins chain: the leg on the first floor measures, and the hint goes.
    await ok("sheet", "line-up", "W", "B02", "--at", "4,10", "--to", "B01", "--to-at", "4,10");
    found = await run();
    expect(found.note).toContain("Pin B03 to B02, the Area B plan on MDF's floor, at a spot both show, such as a stair corner: plot sheet line-up W B03");
    await ok("sheet", "line-up", "W", "B03", "--at", "8,10", "--to", "B02", "--to-at", "10,10");
    found = await run();
    expect(found.toCloset.closetFloorFt).toBeGreaterThan(0);
    expect((await ok("job", "check", "W")).checks.closetFloorLeg).toBeUndefined();

    // Feet typed off the Page stand for that leg: closetFloorFt reads 0 (kal612-fixes-131 pins it), and no hint.
    await ok("sheet", "line-up", "W", "B03", "--off");
    await ok("pathway", "edit", "W", "B03/1", "--beyond", "40");
    expect((await run()).toCloset).toMatchObject({ beyondFt: 40, closetFloorFt: 0 });
  });
});

describe("item 3: a Genetec head end's boxes are in the catalog (job 03)", () => {
  it("finds each part the spec names, as its own kind", () => {
    expect(findGear("SV-2040E-R12-96T-12-410")).toMatchObject({ kind: "nvr", maker: "Genetec", units: 2 });
    expect(findGear("SV-2030E-R6S-D480-336")).toMatchObject({ kind: "nvr", maker: "Genetec", units: 1 });
    expect(findGear("C9300-48P")).toMatchObject({ kind: "networkSwitch", maker: "Cisco", label: "PoE Switch, 48P" });
    expect(findGear("C9300-24P")).toMatchObject({ kind: "networkSwitch", maker: "Cisco", label: "PoE Switch, 24P" });
    expect(findGear("B020-U16-19-IP")).toMatchObject({ kind: "kvm", maker: "Tripp Lite", size: { h: 1.73, w: 17, d: 27.1 }, amps: 0.8 });
  });

  it("swaps a closet's recorder and switch to them by part number, with no typed words", { timeout: 240_000 }, async () => {
    await ok("job", "new", "H", "--name", "H");
    await ok("sheet", "plan", "H", "B01", "--file", PLAN, "--page", "1", "--printed", `1/16" = 1'-0"`);
    await ok("closet", "add", "H", "--floor", "1", "--name", "IDF-1");
    await ok("closet", "spot", "H", "IDF-1", "--sheet", "B01", "--at", "2,2");
    for (const x of ["5", "7"]) await ok("device", "add", "H", "--block", "C", "--sheet", "B01", "--at", `${x},5`);
    await ok("pathway", "add", "H", "--sheet", "B01", "--kind", "homeRun", "--to", "IDF-1", "--points", "7,5 2,5 2,2", "--devices", "C-1-01,C-1-02");
    await ok("gear", "add", "H", "IDF-1", "B020-U16-19-IP");
    const boxes = async () => (await ok("gear", "list", "H", "IDF-1")).closets[0].boxes as { tag: string; kind: string; model: string; description: string }[];
    const nvr = (await boxes()).find((box) => box.kind === "nvr");
    const sw = (await boxes()).find((box) => box.kind === "networkSwitch");
    await ok("gear", "set", "H", "IDF-1", nvr!.tag, "--model", "SV-2040E-R12-96T-12-410");
    await ok("gear", "set", "H", "IDF-1", sw!.tag, "--model", "C9300-24P");
    const after = await boxes();
    expect(after.find((box) => box.tag === nvr!.tag)).toMatchObject({ model: "SV-2040E-R12-96T-12-410", description: expect.stringMatching(/^Streamvault SV-2040E 2U/) });
    expect(after.find((box) => box.tag === sw!.tag)).toMatchObject({ model: "C9300-24P", description: expect.stringMatching(/^Catalyst 9300 24-Port/) });
    expect(after.find((box) => box.kind === "kvm")).toMatchObject({ model: "B020-U16-19-IP", description: expect.stringMatching(/IP KVM/) });
  });
});

describe("item 4: the i-PRO WV-S2552L (job 03)", { timeout: 240_000 }, () => {
  it("knows the camera, and block find makes its Block on N45 in one step", async () => {
    expect(catalogProduct("i-PRO WV-S2552L")).toMatchObject({ power: "802.3af Class 0, 12.5 W", exterior: true });
    expect(lensForModel("i-PRO WV-S2552L")).toBeTruthy();
    await ok("job", "new", "C", "--name", "C");
    const found = await ok("block", "find", "C", "WV-S2552L");
    expect(found.library).toEqual([expect.objectContaining({ code: "N45", model: "i-PRO WV-S2552L" })]);
    await ok("block", "add", "C", "--name", "i-PRO WV-S2552L", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N45");
    expect((await ok("typical", "show", "C", "N45")).parts[0]).toBe("1. i-PRO, 5MP Vandal Resistant Outdoor Dome Camera, WV-S2552L");
  });
});
