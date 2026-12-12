import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { printedScalesIn } from "../src/document/printed-scale.ts";

/**
 * KAL-612 fixes 37, item 15 (blind test 2 job 08, OWNCS): the title block prints "SCALE:" and, on the next
 * line, 1/8" = 1'-0". pdf.js joins the words so the address's zip code sits just before the note
 * ("QUEENS, NY 11414  1/8" = 1'-0""), and the mixed-number rule read it as 11414 1/8", too big to be a plan.
 * `sheet plan` then fitted the page with no Drawing Scale and said nothing.
 */

async function titleBlockPdf(file: string, note: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText("SCALE:", { x: 2400, y: 160, size: 10, font });
  page.drawText("78 - 15 LINDEN BLVD.  QUEENS, NY 11414", { x: 2400, y: 200, size: 10, font });
  if (note) page.drawText(note, { x: 2403, y: 148, size: 10, font });
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  writeFileSync(file, await pdf.save());
  return file;
}

describe("a scale note after a zip code", () => {
  it("reads 1/8\" = 1'-0\", not 11414 1/8\"", () => {
    expect(printedScalesIn(`QUEENS, NY 11414  1/8" = 1'-0"  A-101.`)).toEqual([1 / 96]);
    // A real mixed number still reads.
    expect(printedScalesIn(`SCALE: 1 1/2" = 1'-0"`)).toEqual([1.5 / 12]);
    expect(printedScalesIn(`SCALE: 3/16" = 1'-0"`)).toEqual([3 / 16 / 12]);
  });
});

const { ok, root } = useJob();

describe("sheet plan with the scale under SCALE:", () => {
  it("places the page at a standard scale from the note", async () => {
    const file = await titleBlockPdf(path.join(root(), "owncs.pdf"), `1/8" = 1'-0"`);
    const placed = await ok("sheet", "plan", JOB, "B01", "--file", file);
    expect(placed.printed).toBe(`1/8" = 1'-0"`);
    expect(placed.plan.drawingScale).not.toBeNull();
    expect(placed.warning ?? "").not.toMatch(/no printed scale/);
  });

  it("warns when the page prints no scale at all", async () => {
    const file = await titleBlockPdf(path.join(root(), "blank.pdf"), "");
    const placed = await ok("sheet", "plan", JOB, "B01", "--file", file);
    expect(placed.plan.drawingScale ?? null).toBeNull();
    expect(placed.warning).toMatch(/Plot found no printed scale on page 1/);
    // --fit asks for no scale, so it gets no warning.
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    expect(fit.warning ?? "").not.toMatch(/no printed scale/);
  });
});
