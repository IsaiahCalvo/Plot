import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { scaleOfLabel, standardScales } from "../src/document/scale.ts";

/**
 * Shared gaps from the ClickUp rebuilds: S11 (Saddle River, a set issued on Arch D got 11x17 scales
 * blown up, 1" = 9'-9 3/8"), S3 (Manchester, `sheet scale --snap` left the Devices off their doors)
 * and Noor-Ul-Iman 12 (a snap that pushes the plan past the Viewport said nothing).
 */

async function planPdf(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  page.drawText(`FLOOR 1 PLAN   SCALE: 1/8" = 1'-0"`, { x: 216, y: 1600, size: 28, font });
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  writeFileSync(file, await pdf.save());
  return file;
}

const { ok, root } = useJob();

describe("standard scales on Arch D (S11)", () => {
  it("reads a label true on the paper it names", () => {
    expect(scaleOfLabel(`1/8" = 1'-0"`, "arch-d")).toBeCloseTo(1 / 96, 12);
    expect(scaleOfLabel(`1/8" = 1'-0"`)).toBeCloseTo((1 / 96) * (24 / 11), 12);
    expect(standardScales("engineering", "arch-d").find((s) => s.label === `1" = 20'-0"`)!.paperInPerWorldIn).toBeCloseTo(1 / 240, 12);
  });

  it("places and snaps an Arch D set's plan at a scale true on Arch D", async () => {
    await ok("act", JOB, "--action", JSON.stringify({ type: "setPrintPaper", paper: "archD" }));
    const file = await planPdf(path.join(root(), "plan.pdf"));
    const placed = await ok("sheet", "plan", JOB, "B01", "--file", file);
    // The 30 x 20 in plan at 1/8" fits Arch D's frame at 3/32" = 1'-0", Arch D's own scale.
    expect(placed.plan.drawingScale).toBe(`3/32" = 1'-0"`);
    expect(placed.plan.pointIn * 9).toBeCloseTo(3 / 32, 4);
    const typed = await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`);
    expect(typed.plan.drawingScale).toBe(`1/16" = 1'-0"`);
    const x0 = typed.plan.box.x + 216 * typed.plan.pointIn;
    const x1 = x0 + 240 * 9 * typed.plan.pointIn;
    const snapped = await ok("sheet", "scale", JOB, "B01", "--from", `${x0},5`, "--to", `${x1},5`, "--length", "240'", "--snap", `1/16" = 1'-0"`);
    expect(snapped.plan.drawingScale).toBe(`1/16" = 1'-0"`);
  });
});

describe("sheet scale --snap takes the plan's contents along (S3)", () => {
  it("moves Devices and runs with the plan, and warns when the plan runs past the Viewport", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const p = fit.plan.pointIn;
    const left = fit.plan.box.x + 216 * p;
    const top = fit.plan.box.y + (24 * 72 - 216 - 120 * 9) * p;
    // A Device on the plan's top right corner of the drawn box.
    const corner = { x: left + 240 * 9 * p, y: top };
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${corner.x},${corner.y}`);
    // Calibrate off the box's top edge, snapping the 240 ft box to 3/64" on 11x17.
    const set = await ok("sheet", "scale", JOB, "B01", "--from", `${left},${top}`, "--to", `${corner.x},${corner.y}`, "--length", "240'", "--snap", `3/64" = 1'-0"`);
    const k = (240 * 12 * (3 / 64 / 12) * (24 / 11)) / (240 * 9 * p);
    const pivot = { x: (left + corner.x) / 2, y: top };
    const device = (await ok("device", "list", JOB))[0];
    expect(device.at[0]).toBeCloseTo(pivot.x + (corner.x - pivot.x) * k, 2);
    expect(device.at[1]).toBeCloseTo(top, 2);
    expect(set.warning).toBeUndefined();
    // 1/8" on 11x17 makes the plan far bigger than the frame: the reply says so.
    const big = await ok("sheet", "scale", JOB, "B01", "--from", `${left},${top}`, "--to", `${corner.x},${corner.y}`, "--length", "240'", "--snap", `1/4" = 1'-0"`);
    expect(big.warning).toContain("prints off the sheet");
  });
});
