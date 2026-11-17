import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Hub job 157 gap 4 (Center Square): `sheet plan --fit` on a Sheet that already has a Drawing Scale keeps the scaled
 * box, so sheet scale points worked out from the first fit shrank the plan. The reply warns, with the --file form too,
 * gives the box to measure from and says how to really refit; and that refit works.
 */

const { ok, root } = useJob();

async function planPdf(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  writeFileSync(file, await pdf.save());
  return file;
}

async function scaled(): Promise<{ file: string; fit: any }> {
  const file = await planPdf(path.join(root(), "plan.pdf"));
  const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
  const x0 = fit.plan.box.x + 216 * fit.plan.pointIn;
  const x1 = x0 + 240 * 9 * fit.plan.pointIn;
  await ok("sheet", "scale", JOB, "B01", "--from", `${x0},5`, "--to", `${x1},5`, "--length", "240'", "--snap", `3/32" = 1'-0"`);
  return { file, fit };
}

describe("sheet plan --fit on a Sheet with a Drawing Scale (hub job 157 gap 4)", () => {
  it("warns with --file too, gives the box it kept, and names the refit", async () => {
    const { file, fit } = await scaled();
    const again = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    expect(again.plan.drawingScale).toBe(`3/32" = 1'-0"`);
    expect(again.plan.box).not.toEqual(fit.plan.box);
    expect(again.warning).toContain("--fit kept B01's Drawing Scale");
    expect(again.warning).toContain(`${again.plan.box.w} x ${again.plan.box.h} in at ${again.plan.box.x}, ${again.plan.box.y}`);
    expect(again.warning).toContain("plot sheet resize-plan <job> B01 --fit");
  });

  it("refits with resize-plan --fit, as the warning says, and the Devices ride along", async () => {
    const { fit } = await scaled();
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,8");
    const kept = await ok("sheet", "plan", JOB, "B01", "--fit");
    const rel = (box: { x: number; y: number; w: number }, at: [number, number]) => [(at[0] - box.x) / box.w, (at[1] - box.y) / box.w];
    const at = (await ok("device", "list", JOB, "--sheet", "B01"))[0].at;
    await ok("sheet", "resize-plan", JOB, "B01", "--fit");
    const refit = await ok("sheet", "plan", JOB, "B01", "--fit");
    for (const key of ["x", "y", "w", "h"] as const) expect(refit.plan.box[key]).toBeCloseTo(fit.plan.box[key], 1);
    const moved = (await ok("device", "list", JOB, "--sheet", "B01"))[0].at;
    const [a, b] = [rel(kept.plan.box, at), rel(refit.plan.box, moved)];
    expect(b[0]).toBeCloseTo(a[0]!, 3);
    expect(b[1]).toBeCloseTo(a[1]!, 3);
  });

  it("the usage says what --fit does on a scaled Sheet", async () => {
    const help = await runCommand(root(), ["sheet", "plan", "--help"]);
    expect(JSON.stringify(help)).toContain("--fit keeps that scale and box");
  });
});
