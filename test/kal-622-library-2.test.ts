import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** KAL-622, second round: the closet catalog, paging, booster coax and the --fit trap. */

const { ok, root } = useJob();

async function planPdf(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  writeFileSync(file, await pdf.save());
  return file;
}

/** Center Square, hub job 157 gap 4: --fit on a scaled Sheet kept the scaled box and said nothing. */
describe("sheet plan --fit on a scaled Sheet", () => {
  it("warns that it kept the Drawing Scale and box, and gives the box", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    expect(fit.warning ?? "").not.toContain("--fit kept");
    const x0 = fit.plan.box.x + 216 * fit.plan.pointIn;
    const x1 = x0 + 240 * 9 * fit.plan.pointIn;
    await ok("sheet", "scale", JOB, "B01", "--from", `${x0},5`, "--to", `${x1},5`, "--length", "240'", "--snap", `3/32" = 1'-0"`);
    const again = await ok("sheet", "plan", JOB, "B01", "--fit");
    expect(again.plan.drawingScale).toBe(`3/32" = 1'-0"`);
    expect(again.warning).toContain(`--fit kept B01's Drawing Scale (3/32" = 1'-0")`);
    expect(again.warning).toContain(`${again.plan.box.w} x ${again.plan.box.h} in`);
  });
});
