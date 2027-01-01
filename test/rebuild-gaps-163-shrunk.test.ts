import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Hub job 163 gap 7 (Great Meadows): a System Surveyor page shows the architect's 24 x 36 sheet shrunk, so its scale
 * note ("1" = 20'-0"") is not the page's. `sheet plan --shrunk` says how big the page shows the sheet, and the
 * printed scale is shrunk to match.
 */

const { ok, fails, root } = useJob();

/** An 18 x 12 page showing a 36 x 24 sheet at half size, its note still reading 1" = 20'-0". */
async function surveyorPage(file: string): Promise<string> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([18 * 72, 12 * 72]);
  page.drawText(`FIRST FLOOR PLAN   SCALE: 1" = 20'-0"`, { x: 72, y: 60, size: 12, font });
  // A 200 ft wall: 10 in on the real sheet, 5 in on this page.
  page.drawRectangle({ x: 72, y: 200, width: 5 * 72, height: 200, borderWidth: 2 });
  writeFileSync(file, await doc.save());
  return file;
}

describe("a page that shows the architect's sheet shrunk (hub job 163 gap 7)", () => {
  it("--shrunk with a percent or the sheet's size gives the page's true scale", async () => {
    const file = await surveyorPage(path.join(root(), "ss.pdf"));
    const plain = await ok("sheet", "plan", JOB, "B01", "--file", file);
    expect(plain.printed).toBe(`1" = 20'-0"`);
    // 1" = 20' shown at half size is 1" = 40'.
    const bySize = await ok("sheet", "plan", JOB, "B01", "--file", file, "--shrunk", "24x36");
    expect(bySize.printed).toBe(`1" = 40'-0"`);
    const byPercent = await ok("sheet", "plan", JOB, "B02", "--file", file, "--shrunk", "50%");
    expect(byPercent.printed).toBe(`1" = 40'-0"`);
    // Each reads the 200 ft wall true: its length on the Sheet times feet per Viewport inch.
    for (const placed of [bySize, byPercent]) expect(5 * 72 * placed.plan.pointIn * placed.plan.feetPerInch).toBeCloseTo(200, 0);
    // Without --shrunk the same wall read 100 ft.
    expect(5 * 72 * plain.plan.pointIn * plain.plan.feetPerInch).toBeCloseTo(100, 0);
  });

  it("refuses a shrink it can't read, and one with no printed scale", async () => {
    const file = await surveyorPage(path.join(root(), "ss.pdf"));
    expect((await fails("sheet", "plan", JOB, "B01", "--file", file, "--shrunk", "half")).error).toContain("--shrunk takes how big the page shows");
    const bare = path.join(root(), "bare.pdf");
    const doc = await PDFDocument.create();
    doc.addPage([17 * 72, 11 * 72]);
    writeFileSync(bare, await doc.save());
    expect((await fails("sheet", "plan", JOB, "B01", "--file", bare, "--shrunk", "50%")).error).toContain("--shrunk goes with --printed");
  });
});
