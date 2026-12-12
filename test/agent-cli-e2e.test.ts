import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * The gaps a fresh agent hit building a whole job from the command line
 * (docs/ui/build-v4/CLI-E2E.md): the floor plan and its scale, library
 * Typicals named by code, whole-word Block search, coverage and Layers.
 */

/** A 36 x 24 in plan page that prints its scale, like an architect's sheet. */
async function planPdf(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const floor of [1, 2]) {
    const page = pdf.addPage([36 * 72, 24 * 72]);
    page.drawText(`FLOOR ${floor} PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
    page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  }
  writeFileSync(file, await pdf.save());
  return file;
}

const { ok, fails, root } = useJob();

describe("plot sheet plan and sheet scale", () => {
  it("places a PDF page at the largest standard scale that fits and reads its box back", async () => {
    const file = await planPdf(path.join(root(), "plans.pdf"));
    const step = await ok("sheet", "plan", JOB, "B01", "--file", file, "--page", "2");
    expect(step.label).toBe("Place floor plan plans.pdf");
    expect(step.printed).toBe(`1/8" = 1'-0"`);
    // The largest standard scale that fits the 11x17 frame (2026-10-04): 3/64" = 1'-0" reads true on 11x17.
    // Page 2 of the set goes in alone (gap S19-1: a whole set per Sheet bloated the job), so it reads as page 1 of 1.
    expect(step.plan).toMatchObject({ file: "plans.pdf", page: 1, pages: 1, drawingScale: `3/64" = 1'-0"`, box: { w: 29.455, h: 19.636 } });
    // 1 ft on the plan (9 pt) prints 3/64 in on 11x17, 24/11 that in canvas inches.
    expect(step.plan.pointIn * 9).toBeCloseTo((3 / 64) * (24 / 11), 5);
    const listed = (await ok("sheet", "list", JOB)).find((s: { sheet: string }) => s.sheet === "B01");
    expect(listed.plan.drawingScale).toBe(`3/64" = 1'-0"`);
  });

  it("takes a scale you pick, a fit with no scale, then calibrates off two points", async () => {
    const file = await planPdf(path.join(root(), "plans.pdf"));
    const at = await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`);
    expect(at.plan.drawingScale).toBe(`1/16" = 1'-0"`);
    const fit = await ok("sheet", "plan", JOB, "B02", "--file", file, "--fit");
    expect(fit.plan.drawingScale).toBeNull();
    const x0 = fit.plan.box.x + 216 * fit.plan.pointIn;
    const x1 = x0 + 240 * 9 * fit.plan.pointIn;
    const set = await ok("sheet", "scale", JOB, "B02", "--from", `${x0},5`, "--to", `${x1},5`, "--length", "240'", "--snap", `3/32" = 1'-0"`);
    expect(set.label).toBe("Set Drawing Scale");
    expect(set.plan.drawingScale).toBe(`3/32" = 1'-0"`);
  });

  it("says what is wrong with a bad file, page, scale or Sheet", async () => {
    const file = await planPdf(path.join(root(), "plans.pdf"));
    expect((await fails("sheet", "plan", JOB, "B01", "--file", path.join(root(), "nope.pdf"))).error).toContain("There is no file");
    expect((await fails("sheet", "plan", JOB, "B01", "--file", file, "--page", "3"))).toMatchObject({ error: expect.stringContaining("has 2 pages") });
    expect((await fails("sheet", "plan", JOB, "B01", "--file", file, "--scale", "big"))).toMatchObject({ error: expect.stringContaining("takes a scale like") });
    expect((await fails("sheet", "scale", JOB, "B01", "--from", "1,1", "--to", "5,1", "--length", "40'"))).toMatchObject({ error: expect.stringContaining("has no floor plan") });
    await ok("sheet", "plan", JOB, "B01", "--file", file);
    expect((await ok("sheet", "plan", JOB, "B01", "--remove")).label).toBe("Remove floor plan");
  });
});

describe("library Typicals by code", () => {
  it("copies A7 in when a Device names it, and M4 when a Block does", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,5");
    const set = await ok("device", "set", JOB, "CR-1-01", "--typical", "A7");
    expect(set.changes.added).toContain("Typical A7");
    expect((await ok("device", "list", JOB))[0].typical).toBe("A7");
    const block = await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--typical", "M4");
    expect(block.changes.added).toContain("Typical M4");
    expect((await ok("block", "list", JOB)).find((b: { block: string }) => b.block === "GW").defaultTypical).toBe("M4");
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4; rules: Plot is sold to any contractor), owner OK 2026-12-02
    expect((await fails("block", "typical", JOB, "IC", "--typical", "Q99")).error).toContain("no Typical Q99 in this job or the library");
  });

  it("finds Blocks by whole words: lock is not clock", async () => {
    await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks");
    const found = (await ok("block", "find", JOB, "wireless lock")).found.map((b: { block: string }) => b.block);
    expect(found).toEqual(["GW"]);
  });
});

describe("plot device range and sheet layer", () => {
  it("types a gateway's reach, aims two radios and shows the Coverage Layer", async () => {
    await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--typical", "M4");
    await ok("block", "add", JOB, "--name", "PTP", "--figure", "equipment", "--typical", "M9");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,5", "--typical", "C1");
    const shown = await ok("device", "range", JOB, "GW-1-01");
    expect(shown).toMatchObject({ wirelessLock: false, coverage: { role: "gateway", kind: "circle", reachFt: 200 }, coverageLayer: "hidden" });
    const typed = await ok("device", "range", JOB, "GW-1-01", "--reach", "70");
    expect(typed).toMatchObject({ label: "Change coverage", coverage: { reachFt: 70, typed: true } });
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "20,2");
    const aimed = await ok("device", "range", JOB, "PTP-1-01", "--aim", "PTP-1-02");
    expect(aimed.coverage).toMatchObject({ role: "radio", kind: "beam", headingDeg: 90, aimedAt: "PTP-1-02" });
    const layer = await ok("sheet", "layer", JOB, "B01", "Coverage", "--show");
    expect(layer.changes.changed).toEqual(["Sheet B01"]);
    expect((await ok("sheet", "layer", JOB, "B01")).find((l: { layer: string }) => l.layer === "Coverage").hidden).toBe(false);
    expect((await fails("device", "range", JOB, "GW-1-01", "--reach", "far")).error).toContain("takes a number");
  });
});
