// Look pass 2 items 5 and 7 (Nov 9): symbols print at Schneider's 2.8 mm on every job, a horn reads
// apart from a speaker and shows its aim, and camera cones stop at the Viewport frame.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { DEFAULT_SYMBOL_SIZE_IN, OLD_DEFAULT_SYMBOL_SIZE_IN } from "../src/document/device.ts";
import { applyAction } from "../src/document/index.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { parsePlot, projectSymbolSizeIn, type PlotDocument } from "../src/document/model.ts";
import { figureSvg } from "../src/sheet/figures.ts";

let root = "";
const JOB = "Sizes";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const file = (): string => path.join(root, JOB, `${JOB}.plt`);
const docOf = (): PlotDocument => parsePlot(readFileSync(file(), "utf8"));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-symbol-size-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8", "--at", "12,8");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("symbol size, horns and aim", { timeout: 120000 }, () => {
  it("starts a job at the size whose ink prints near Schneider's 0.11 in on 11x17", () => {
    const doc = docOf();
    expect(projectSymbolSizeIn(doc)).toBe(DEFAULT_SYMBOL_SIZE_IN);
    // A symbol's ink fills about 16 of its 24 units; 11x17 prints the canvas at 11/24.
    const inkIn = DEFAULT_SYMBOL_SIZE_IN * (16 / 24) * (11 / 24);
    expect(inkIn).toBeGreaterThan(0.1);
    expect(inkIn).toBeLessThan(0.13);
    const placed = doc.devices.find((device) => device.placement.kind === "placed")!;
    expect(placed.placement.kind === "placed" && Math.max(placed.placement.widthIn, placed.placement.heightIn)).toBeCloseTo(DEFAULT_SYMBOL_SIZE_IN, 6);
  });

  it("moves a job saved at the old default to the new size once, about each symbol's middle", () => {
    const raw = JSON.parse(readFileSync(file(), "utf8"));
    const before = docOf().devices.map((device) => device.placement);
    raw.symbolSizeIn = OLD_DEFAULT_SYMBOL_SIZE_IN;
    delete raw.symbolSizeEdition;
    const old = parsePlot(JSON.stringify(raw));
    expect(projectSymbolSizeIn(old)).toBe(DEFAULT_SYMBOL_SIZE_IN);
    expect(old.symbolSizeEdition).toBe(2);
    old.devices.forEach((device, index) => {
      const was = before[index]!;
      if (device.placement.kind !== "placed" || was.kind !== "placed") return;
      expect(device.placement.xIn).toBe(was.xIn);
      expect(device.placement.yIn).toBe(was.yIn);
      expect(device.placement.widthIn).toBeCloseTo(was.widthIn, 6);
    });
    // A size he chose after the change stays, even the old default.
    raw.symbolSizeEdition = 2;
    expect(projectSymbolSizeIn(parsePlot(JSON.stringify(raw)))).toBe(OLD_DEFAULT_SYMBOL_SIZE_IN);
    // Any other size he chose before it stays too.
    delete raw.symbolSizeEdition;
    raw.symbolSizeIn = 0.5;
    expect(projectSymbolSizeIn(parsePlot(JSON.stringify(raw)))).toBe(0.5);
  });

  it("draws a horn apart from a speaker in both sets, with sound arcs at its mouth", () => {
    for (const style of ["line", "edc"] as const) {
      const horn = figureSvg("horn", "", style);
      expect(horn).not.toBe(figureSvg("speaker", "", style));
      expect(horn).toContain("M7.2 7.2");
    }
  });

  it("names a camera with no plan by kind and model in the Legend, and counts it", async () => {
    await ok("device", "add", JOB, "--block", "C");
    const raw = JSON.parse(readFileSync(file(), "utf8"));
    // A job with no plan: every Device is on the Schedule only, and he shows the row.
    for (const device of raw.devices) device.placement = { kind: "unplaced" };
    const doc = parsePlot(JSON.stringify(raw));
    const block = doc.stencil.blocks.find((item) => doc.devices.some((device) => device.blockId === item.id))!;
    const shown = applyAction({ document: doc, action: { type: "editFront", edit: { field: "legendRow", blockId: block.id, shown: true } } });
    const rows = legendSymbolRows(shown).rows.filter((row) => row.blockId === block.id);
    expect(rows.reduce((sum, row) => sum + row.placed, 0)).toBe(3);
    for (const row of rows) expect(row.name).toMatch(/camera/i);
    await ok("undo", JOB);
  });

  it("aims Devices with one command and one undo", async () => {
    await ok("device", "aim", JOB, "C-1-01", "C-1-02", "--deg", "450");
    expect(docOf().devices.filter((device) => device.rotationDeg === 90)).toHaveLength(2);
    // A camera's cone turns with it (Greenwich PD gap 1).
    const cameras = docOf().devices.filter((device) => device.rotationDeg === 90 && device.view);
    expect(cameras.length).toBeGreaterThan(0);
    for (const camera of cameras) expect(camera.view!.headingDeg).toBe(90);
    await ok("undo", JOB);
    expect(docOf().devices.filter((device) => device.rotationDeg === 90)).toHaveLength(0);
  });
});
