import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, PDFName, PDFNumber, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** A plan with no scale note in its words still places at scale when the PDF stores one for measuring (pdf-measure.ts). */

const { ok, root } = useJob();

async function measuredPlan(file: string, withMeasure: boolean): Promise<string> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([17 * 72, 11 * 72]);
  page.drawRectangle({ x: 72, y: 72, width: 15 * 72, height: 9 * 72, borderWidth: 4 });
  if (withMeasure) {
    const ctx = pdf.context;
    const format = ctx.obj({ Type: "NumberFormat", U: PDFString.of("ft"), C: PDFNumber.of(96 / 72 / 12) });
    const measure = ctx.obj({ Type: "Measure", Subtype: "RL", R: PDFString.of("1/8 in = 1 ft"), X: [format] });
    page.node.set(PDFName.of("VP"), ctx.obj([ctx.obj({ Type: "Viewport", BBox: [36, 36, 17 * 72 - 36, 11 * 72 - 36], Measure: measure })]));
  }
  writeFileSync(file, await pdf.save());
  return file;
}

describe("placing a plan whose PDF stores its scale", () => {
  it("reads 1/8\" = 1'-0\" from the PDF's measure when its words print no scale", async () => {
    const placed = (await ok("sheet", "plan", JOB, "B01", "--file", await measuredPlan(path.join(root(), "measured.pdf"), true))) as Record<string, unknown>;
    expect(placed.printed).toBe(`1/8" = 1'-0"`);
    // The plan goes on at the largest standard scale that fits, as it does for a printed scale note.
    expect((placed.plan as { drawingScale: string }).drawingScale).toBe(`3/32" = 1'-0"`);
  });
});
