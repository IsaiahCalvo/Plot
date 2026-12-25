import { writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { scaleOfLabel, standardScales } from "../src/document/scale.ts";
import { chooseNotesCorner, emptyOccupancy, markBusy, markHard } from "../src/document/notes-spot.ts";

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

/** A white RGB PNG, written by hand (no image library in the repo). */
function whitePng(width: number, height: number): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Uint8Array): number => {
    let c = 0xffffffff;
    for (const b of bytes) c = crcTable[(c ^ b) & 255]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, width);
  new DataView(ihdr.buffer).setUint32(4, height);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = new Uint8Array((width * 3 + 1) * height).fill(255);
  for (let y = 0; y < height; y += 1) raw[y * (width * 3 + 1)] = 0;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlibSync(raw)), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const { ok, root } = useJob();

describe("standard scales on Arch D (S11)", () => {
  it("reads a label true on the paper it names", () => {
    // Arch D prints twice 11x17 (S27): 1/8" on Arch D is 1/16" on 11x17, in canvas inches 24/11 that.
    expect(scaleOfLabel(`1/8" = 1'-0"`, "arch-d")).toBeCloseTo((1 / 96) * (12 / 11), 12);
    expect(scaleOfLabel(`1/8" = 1'-0"`, "arch-d")).toBeCloseTo(scaleOfLabel(`1/16" = 1'-0"`)!, 12);
    expect(scaleOfLabel(`1/8" = 1'-0"`)).toBeCloseTo((1 / 96) * (24 / 11), 12);
    expect(standardScales("engineering", "arch-d").find((s) => s.label === `1" = 20'-0"`)!.paperInPerWorldIn).toBeCloseTo((1 / 240) * (12 / 11), 12);
  });

  it("places and snaps an Arch D set's plan at a scale true on Arch D", async () => {
    await ok("act", JOB, "--action", JSON.stringify({ type: "setPrintPaper", paper: "archD" }));
    const file = await planPdf(path.join(root(), "plan.pdf"));
    const placed = await ok("sheet", "plan", JOB, "B01", "--file", file);
    // The 30 x 20 in plan at 1/8" fits the frame at 3/64" on 11x17, which reads 3/32" = 1'-0" on Arch D.
    expect(placed.plan.drawingScale).toBe(`3/32" = 1'-0"`);
    expect(placed.plan.pointIn * 9).toBeCloseTo((3 / 32) * (12 / 11), 4);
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

describe("re-placing the same picture keeps its spot (Avon 11)", () => {
  it("keeps the snapped plan where it is, under its Devices", async () => {
    const file = path.join(root(), "plan.png");
    writeFileSync(file, whitePng(400, 300));
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const box = fit.plan.box;
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${box.x + 2},${box.y + 2}`);
    const snapped = await ok("sheet", "scale", JOB, "B01", "--from", `${box.x + 1},${box.y + 1}`, "--to", `${box.x + 5},${box.y + 1}`, "--length", "40'", "--snap", `1/16" = 1'-0"`);
    const again = await ok("sheet", "plan", JOB, "B01", "--file", file);
    expect(again.plan.box).toEqual(snapped.plan.box);
    expect(again.plan.drawingScale).toBe(`1/16" = 1'-0"`);
  });
});

describe("one floor over two Sheets (South Amboy 6)", () => {
  it("measures a cable on B02 to the closet whose tag is on B01", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor East", "--floor", "1");
    const sheets = (await ok("sheet", "list", JOB)).filter((s: { kind: string }) => s.kind === "plan").map((s: { sheet: string }) => s.sheet);
    const east = sheets.find((s: string) => s !== "B01" && s !== "B02")!;
    const left = await ok("sheet", "plan", JOB, east, "--file", file, "--scale", `1/16" = 1'-0"`, "--at", "-20,0");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    expect(left.plan.box.x).toBeCloseTo(-20, 3);
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", east, "--at", "10,8");
    const issued = await ok("job", "issue", JOB);
    const warnings: string[] = issued.warnings ?? [];
    expect(warnings.filter((w) => /no length|its tag on/i.test(w))).toEqual([]);
  });
});

describe("one floor over two Sheets at two sizes (South Amboy, Nov 10)", () => {
  it("a snap on one Sheet leaves the other its true scale, and its cables still measure to the closet", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor East", "--floor", "1");
    const plans = async () => (await ok("sheet", "list", JOB)).filter((s: { kind: string }) => s.kind === "plan");
    const east = (await plans()).map((s: { sheet: string }) => s.sheet).find((s: string) => s !== "B01" && s !== "B02")!;
    await ok("sheet", "plan", JOB, east, "--file", file, "--scale", `1/16" = 1'-0"`, "--at", "-20,0");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", east, "--at", "10,8");
    const before = (await plans()).find((s: { sheet: string }) => s.sheet === "B01");
    // The east Sheet is cut again half as big again: 3/32" where the page was 1/16".
    const k = 24 / 11;
    const run = 5;
    const feet = run / (k / 16);
    await ok("sheet", "scale", JOB, east, "--from", "8,8", "--to", `${8 + run},8`, "--length", `${feet}'`, "--snap", `3/32" = 1'-0"`);
    const after = await plans();
    const west = after.find((s: { sheet: string }) => s.sheet === "B01");
    const cut = after.find((s: { sheet: string }) => s.sheet === east);
    expect(cut.plan.drawingScale).toBe(`3/32" = 1'-0"`);
    // B01 was not resized, so it keeps the scale it had: the snap's label is the east Sheet's alone.
    expect(west.plan.drawingScale).toBe(before.plan.drawingScale);
    expect(west.plan.feetPerInch).toBeCloseTo(before.plan.feetPerInch, 2);
    expect(cut.plan.feetPerInch).toBeCloseTo(before.plan.feetPerInch / 1.5, 2);
    expect(west.plan.box.w).toBeCloseTo(before.plan.box.w, 6);
    expect(cut.plan.box.w / west.plan.box.w).toBeCloseTo(1.5, 3);
    const issued = await ok("job", "issue", JOB);
    const warnings: string[] = issued.warnings ?? [];
    expect(warnings.filter((w) => /no length|its tag on/i.test(w))).toEqual([]);
  });
});

describe("two crops of one page that do not meet (Rocket Sports gap 1)", () => {
  it("scaling the second crop leaves the first its own scale", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`, "--crop", "0,0,1200,1728");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Site Plan", "--floor", "1");
    const plans = async () => (await ok("sheet", "list", JOB)).filter((s: { kind: string }) => s.kind === "plan");
    const site = (await plans()).map((s: { sheet: string }) => s.sheet).find((s: string) => s !== "B01" && s !== "B02")!;
    await ok("sheet", "plan", JOB, site, "--file", file, "--scale", `1/16" = 1'-0"`, "--crop", "1400,0,2592,1728");
    const before = (await plans()).find((s: { sheet: string }) => s.sheet === "B01");
    // The aerial reads at about a third of the plan's scale.
    await ok("sheet", "scale", JOB, site, "--from", "8,8", "--to", "13,8", "--length", "300'");
    const after = await plans();
    const plan = after.find((s: { sheet: string }) => s.sheet === "B01");
    const aerial = after.find((s: { sheet: string }) => s.sheet === site);
    expect(aerial.plan.feetPerInch).toBeCloseTo(300 / 5, 1);
    expect(plan.plan.drawingScale).toBe(before.plan.drawingScale);
    expect(plan.plan.feetPerInch).toBeCloseTo(before.plan.feetPerInch, 3);
  });

  it("crops that share part of the page still take one scale", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`, "--crop", "0,0,1400,1728");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor East", "--floor", "1");
    const plans = async () => (await ok("sheet", "list", JOB)).filter((s: { kind: string }) => s.kind === "plan");
    const east = (await plans()).map((s: { sheet: string }) => s.sheet).find((s: string) => s !== "B01" && s !== "B02")!;
    await ok("sheet", "plan", JOB, east, "--file", file, "--scale", `1/16" = 1'-0"`, "--crop", "1300,0,2592,1728");
    await ok("sheet", "scale", JOB, east, "--from", "8,8", "--to", "13,8", "--length", "300'");
    const after = await plans();
    const west = after.find((s: { sheet: string }) => s.sheet === "B01");
    const cut = after.find((s: { sheet: string }) => s.sheet === east);
    expect(west.plan.feetPerInch).toBeCloseTo(cut.plan.feetPerInch, 3);
  });
});

describe("two drawings on one page, cropped with a margin (hub jobs 163 gap 9, 164 gap 1)", () => {
  it("scaling one keeps the other's own, different scale", async () => {
    const file = await planPdf(path.join(root(), "plan.pdf"));
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--scale", `1/16" = 1'-0"`, "--crop", "0,0,1400,1728");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Floor 2", "--floor", "2");
    const plans = async () => (await ok("sheet", "list", JOB)).filter((s: { kind: string }) => s.kind === "plan");
    const second = (await plans()).map((s: { sheet: string }) => s.sheet).find((s: string) => s !== "B01" && s !== "B02")!;
    await ok("sheet", "plan", JOB, second, "--file", file, "--scale", `1/16" = 1'-0"`, "--crop", "1300,0,2592,1728");
    // Each drawing measured off its own two points: they read differently.
    await ok("sheet", "scale", JOB, "B01", "--from", "8,8", "--to", "13,8", "--length", "100'");
    const before = (await plans()).find((s: { sheet: string }) => s.sheet === "B01");
    await ok("sheet", "scale", JOB, second, "--from", "8,8", "--to", "13,8", "--length", "300'");
    const after = await plans();
    expect(after.find((s: { sheet: string }) => s.sheet === "B01").plan.feetPerInch).toBeCloseTo(before.plan.feetPerInch, 3);
    expect(after.find((s: { sheet: string }) => s.sheet === second).plan.feetPerInch).toBeCloseTo(300 / 5, 1);
  });
});

describe("notes on a Sheet the plan fills (Watchung 3)", () => {
  const overlaps = (a: { xIn: number; yIn: number; widthIn: number; heightIn: number }, b: typeof a) =>
    a.xIn < b.xIn + b.widthIn && b.xIn < a.xIn + a.widthIn && a.yIn < b.yIn + b.heightIn && b.yIn < a.yIn + a.heightIn;

  it("may cover plan lines, never the key plan", () => {
    const grid = emptyOccupancy({ xIn: 1, yIn: 1, widthIn: 32, heightIn: 22 });
    markBusy(grid, grid.area, 1);
    const keyPlan = { xIn: 29.3, yIn: 20.4, widthIn: 3.6, heightIn: 1.75 };
    markHard(grid, keyPlan);
    const { box } = chooseNotesCorner(grid, { widthIn: 6.4, heightIn: 4.7 });
    expect(overlaps(box, keyPlan)).toBe(false);
  });

  it("still takes a clear corner when the plan leaves one", () => {
    const grid = emptyOccupancy({ xIn: 1, yIn: 1, widthIn: 32, heightIn: 22 });
    const keyPlan = { xIn: 29.3, yIn: 20.4, widthIn: 3.6, heightIn: 1.75 };
    markHard(grid, keyPlan);
    const pick = chooseNotesCorner(grid, { widthIn: 6.4, heightIn: 4.7 });
    expect(pick.corner).not.toBeNull();
    expect(overlaps(pick.box, keyPlan)).toBe(false);
  });
});
