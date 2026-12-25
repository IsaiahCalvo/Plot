import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Hub jobs 163 gap 9 (Great Meadows) and 164 gap 1 (Paterson), round 2: two drawings on one PDF page, each on its own
 * Sheet. 13c9a186 kept a scale measured off two points; a scale placed from the printed one, or a whole-page Sheet
 * beside a crop, was still overwritten with no word when the other Sheet was scaled.
 */

const { ok, root } = useJob();

/** One Arch D page with two drawings side by side, as a System Surveyor page or a page of two scans. */
async function twoDrawings(file: string): Promise<string> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([36 * 72, 24 * 72]);
  page.drawRectangle({ x: 100, y: 100, width: 1000, height: 1000, borderWidth: 4 });
  page.drawRectangle({ x: 1500, y: 100, width: 900, height: 900, borderWidth: 4 });
  writeFileSync(file, await doc.save());
  return file;
}

const plans = async () => (await ok("sheet", "list", JOB)).filter((s: { kind: string }) => s.kind === "plan");
const plan = async (sheet: string) => (await plans()).find((s: { sheet: string }) => s.sheet === sheet).plan;

describe("two drawings on one page keep their own scales (hub jobs 163 gap 9, 164 gap 1)", () => {
  it("a basement at 3/16\" beside a floor at 1/8\", placed from their printed scales, crops touching", async () => {
    const file = await twoDrawings(path.join(root(), "ss-page-3.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--printed", `3/16" = 1'-0"`, "--scale", `1/16" = 1'-0"`, "--crop", "0,0,1400,1728");
    await ok("sheet", "plan", JOB, "B02", "--file", file, "--printed", `1/8" = 1'-0"`, "--scale", `1/16" = 1'-0"`, "--crop", "1300,0,2592,1728");
    const basement = await plan("B01");
    const set = await ok("sheet", "scale", JOB, "B02", "--from", "8,8", "--to", "13,8", "--length", "300'");
    expect((await plan("B02")).feetPerInch).toBeCloseTo(60, 1);
    expect((await plan("B01")).feetPerInch).toBeCloseTo(basement.feetPerInch, 3);
    expect(set.note).toContain("B01 shows the same PDF page as B02 but kept its own scale");
    expect(set.warning ?? "").not.toContain("also changed");
  });

  it("a whole page measured on one Sheet keeps its scale when a crop of it is scaled", async () => {
    const file = await twoDrawings(path.join(root(), "two-scans.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    await ok("sheet", "scale", JOB, "B01", "--from", "8,8", "--to", "13,8", "--length", "100'");
    await ok("sheet", "plan", JOB, "B02", "--file", file, "--fit", "--crop", "1300,0,2592,1728");
    const whole = await plan("B01");
    await ok("sheet", "scale", JOB, "B02", "--from", "8,8", "--to", "13,8", "--length", "300'");
    expect((await plan("B01")).feetPerInch).toBeCloseTo(whole.feetPerInch, 3);
    expect((await plan("B02")).feetPerInch).toBeCloseTo(60, 1);
  });

  it("a floor cut in two still shares its scale, and the reply names the other Sheet it changed", async () => {
    const file = await twoDrawings(path.join(root(), "one-floor.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--printed", `1/8" = 1'-0"`, "--scale", `1/16" = 1'-0"`, "--crop", "0,0,1400,1728");
    await ok("sheet", "plan", JOB, "B02", "--file", file, "--printed", `1/8" = 1'-0"`, "--scale", `1/16" = 1'-0"`, "--crop", "1300,0,2592,1728");
    const set = await ok("sheet", "scale", JOB, "B02", "--from", "8,8", "--to", "13,8", "--length", "300'");
    expect((await plan("B01")).feetPerInch).toBeCloseTo((await plan("B02")).feetPerInch, 3);
    expect(set.warning).toContain("This also changed the scale of B01, which shows the same PDF page as B02");
  });
});
