import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { allSheets } from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * ClickUp rebuild job 169 (Black Horse Pike) gap 13: EDC's design page holds two floor plans (and a roof aerial), each
 * an embedded picture. A Sheet whose floor plan is one of those pictures takes only the antennas on it, placed
 * through that picture; --clip names a box by hand.
 */

const H = 400; // page height: pdf-lib draws from the bottom left, the reader reads from the top left
const LOWER = makePng({ width: 30, height: 20, r: 230, g: 230, b: 230 });
const SECOND = makePng({ width: 24, height: 20, r: 200, g: 220, b: 240 });

async function designPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const page = doc.addPage([600, H]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  // The lower plan fills x 20..320, y 100..300 (top-left points); the second floor x 340..580, y 100..300.
  page.drawImage(await doc.embedPng(LOWER), { x: 20, y: H - 300, width: 300, height: 200 });
  page.drawImage(await doc.embedPng(SECOND), { x: 340, y: H - 300, width: 240, height: 200 });
  const icon = (cx: number, cy: number, w: number, h: number, color: [number, number, number]) =>
    page.drawRectangle({ x: cx - w / 2, y: H - cy - h / 2, width: w, height: h, color: rgb(...color) });
  const tag = (head: string, rest: string, x: number, y: number) => {
    page.drawText(head, { x: x - 8, y: H - y + 2, size: 7, font });
    page.drawText(rest, { x: x - 10, y: H - y - 7.6, size: 7, font });
  };
  const blue: [number, number, number] = [0, 0.44, 0.75];
  const purple: [number, number, number] = [0.49, 0.39, 0.62];
  icon(100, 150, 26, 26, blue), tag("DM-", "ANT-1", 75, 165);
  icon(200, 150, 26, 26, blue), tag("DM-", "ANT-2", 175, 165);
  icon(100, 250, 36, 31, blue), tag("PAN-", "ANT-13", 72, 268);
  icon(200, 250, 31, 36, blue), tag("PAN-", "ANT-7", 172, 268);
  icon(420, 150, 26, 26, purple), tag("DM-", "ANT-13", 395, 165);
  icon(500, 250, 26, 26, purple), tag("DM-", "ANT-14", 475, 265);
  return doc.save();
}

let root = "";
let pdf = "";
beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-169-"));
  pdf = path.join(root, "design.pdf");
  writeFileSync(pdf, await designPdf());
  writeFileSync(path.join(root, "lower.png"), LOWER);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv);
const ok = async (...argv: string[]) => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r as { ok: true; result: Record<string, unknown> }; };
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, readdirSync(path.join(root, job)).find((n) => n.endsWith(".plt"))!), "utf8"));
const MAP = "DM-ANT blue=C,DM-ANT purple=WAP,PAN-ANT=CR";

describe("rebuild gap 169-13: a design page holding several plans", () => {
  it("places the lower plan's antennas through its picture, with full tags, and skips the second floor's", async () => {
    await ok("job", "new", "J", "--name", "J");
    await ok("sheet", "plan", "J", "B01", "--file", path.join(root, "lower.png"), "--fit");
    const r = await ok("device", "import", "J", "--edc-visio", pdf, "--sheet", "B01", "--page", "1", "--map", MAP);
    expect(r.result.placed).toEqual({ C: 2, CR: 2 });
    const skipped = r.result.skipped as { tag: string; why: string }[];
    expect(skipped.map((s) => s.tag).sort()).toEqual(["DM-ANT-13", "DM-ANT-14"]);
    expect(new Set(skipped.map((s) => s.why))).toEqual(new Set(["not on B01's plan picture"]));
    const doc = docOf("J");
    const sheet = allSheets(doc).find((s) => s.viewport.underlay)!;
    const at = sheet.viewport.underlay!.placement;
    const spot = (old: string) => {
      const d = doc.devices.find((one) => one.fields?.oldTag === old)!;
      if (d.placement.kind !== "placed") throw new Error(`${old} is not placed`);
      return { u: (d.placement.xIn - at.xIn) / at.widthIn, v: (d.placement.yIn - at.yIn) / at.heightIn };
    };
    // DM-ANT-1's icon at page (100, 150): (100 - 20) / 300 across, (150 - 100) / 200 down the picture.
    expect(spot("DM-ANT-1").u).toBeCloseTo(80 / 300, 2);
    expect(spot("DM-ANT-1").v).toBeCloseTo(50 / 200, 2);
    expect(spot("PAN-ANT-7").u).toBeCloseTo(180 / 300, 2);
    expect(spot("PAN-ANT-13").v).toBeCloseTo(150 / 200, 2);
    // PAN-ANT-13 here and DM-ANT-13 upstairs stay two Devices: the second floor's is skipped, not merged.
    expect(doc.devices.filter((d) => /ANT-13$/.test(d.fields?.oldTag ?? "")).length).toBe(1);
  }, 90_000);

  it("--clip on a Sheet whose plan is the page itself leaves out what lies outside the box; a misshapen box on a picture is refused", async () => {
    await ok("sheet", "plan", "J", "B01", "--file", pdf, "--page", "1", "--fit");
    const r = await ok("device", "import", "J", "--edc-visio", pdf, "--sheet", "B01", "--page", "1", "--clip", "330,90,590,310", "--map", MAP, "--dry-run");
    expect(r.result.placed).toEqual({ WAP: 2 });
    expect((r.result.skipped as { why: string }[]).filter((s) => s.why === "outside --clip").length).toBe(4);
    await ok("job", "new", "K", "--name", "K");
    await ok("sheet", "plan", "K", "B01", "--file", path.join(root, "lower.png"), "--fit");
    const bad = await run("device", "import", "K", "--edc-visio", pdf, "--sheet", "B01", "--page", "1", "--clip", "0,0,100,300", "--map", MAP);
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toContain("another shape than B01's plan picture");
  }, 90_000);
});
