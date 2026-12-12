import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { planLegend } from "../src/document/plan-legend.ts";
import { paperTagsFor } from "../src/document/print-devices.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { CONE_DRAW_MOST_IN, deviceViewCone, sheetPlanScale } from "../src/document/view-cone-resolve.ts";

/**
 * Polish plan W1 and the plan legend: a cone on a plan with no Walls is drawn
 * short so it does not bury the drawing (Cape May PD B01 drew them 11 to 18 in
 * long), and a tag bubble keeps off the on-plan legend's box.
 */

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const far = (cone: { tip: { xIn: number; yIn: number } }, at: { xIn: number; yIn: number }): number => Math.hypot(cone.tip.xIn - at.xIn, cone.tip.yIn - at.yIn);

describe("a cone on a plan with no Walls", () => {
  const base = demo();
  const sheet = allSheets(base).find((one) => one.id === "B1")!;
  const cam = base.devices.find((device) => device.name === "C-1-01")!;
  const at = cam.placement as { xIn: number; yIn: number };
  // A large-scale plan, 3/16" to the foot, where the Observe reach is far longer than the cap.
  const big = (document: PlotDocument): PlotDocument => {
    const one = allSheets(document).find((item) => item.id === "B1")!;
    const scale = sheetPlanScale(one)!;
    const grown = JSON.parse(JSON.stringify(document).replaceAll(`"paperInPerWorldIn":${scale}`, `"paperInPerWorldIn":${1 / 64}`));
    return parsePlot(JSON.stringify(grown));
  };

  it("draws no longer than the cap, and keeps the true reach", () => {
    const document = big(base);
    const one = allSheets(document).find((item) => item.id === "B1")!;
    expect(sheetPlanScale(one)).toBe(1 / 64);
    const cone = deviceViewCone(document, one, document.devices.find((device) => device.id === cam.id)!)!;
    expect(far(cone, at)).toBeCloseTo(CONE_DRAW_MOST_IN, 6);
    expect(cone.drawnM! * 39.3701 * (1 / 64)).toBeCloseTo(CONE_DRAW_MOST_IN, 3);
    expect(cone.reachM).toBeGreaterThan(cone.drawnM!);
  });

  it("draws the whole reach once he types Stop at or traces a Wall", () => {
    const whole = deviceViewCone(base, sheet, cam)!;
    const typed = applyAction({ document: base, action: { type: "setDeviceView", deviceId: cam.id, view: { reachFt: 500 } } });
    const cone = deviceViewCone(typed, allSheets(typed).find((one) => one.id === "B1")!, typed.devices.find((device) => device.id === cam.id)!)!;
    expect(cone.drawnM).toBeUndefined();
    expect(far(cone, at)).toBeGreaterThanOrEqual(far(whole, at) - 1e-9);
  });
});

describe("the cone rule itself", () => {
  it("cuts the fan and its bands at the cap, never the reach it reports", async () => {
    const { viewCone } = await import("../src/document/view-cone-geometry.ts");
    const { lensForProduct } = await import("../src/document/typical-gen/camera-lens.ts");
    const lens = lensForProduct("Axis P3265-LV")!;
    const input = { lens, view: undefined, heightM: 2.7, paperInPerWorldIn: 1 / 64, apex: { xIn: 10, yIn: 10 }, bands: true };
    const whole = viewCone(input)!;
    const short = viewCone({ ...input, drawMostIn: 4 })!;
    expect(whole.drawnM).toBeUndefined();
    expect(far(whole, input.apex)).toBeGreaterThan(4);
    expect(far(short, input.apex)).toBeCloseTo(4, 6);
    expect(short.reachM).toBe(whole.reachM);
    for (const band of short.bands!) expect(band.reachM).toBeLessThan(short.drawnM!);
    // A cone already shorter than the cap is left alone.
    expect(viewCone({ ...input, drawMostIn: 400 })!.drawnM).toBeUndefined();
  });
});

describe("bubbles and the plan legend", { timeout: 120000 }, () => {
  let root = "";
  const JOB = "Clear";
  const ok = async (...argv: string[]): Promise<unknown> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  };
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-legend-clear-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"));
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("moves a bubble off the legend's box when the legend shows", async () => {
    const read = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
    const plan = (doc: PlotDocument) => allSheets(doc).find((one) => drawingNumber(one.id) === "B01")!;
    // Find the box first, then set cameras just above it, where a bubble's first choice (straight down or beside) lands on it.
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "20,6");
    await ok("sheet", "layer", JOB, "B01", "Plan legend", "--show");
    let doc = read();
    const first = planLegend(doc, plan(doc))!.box;
    const y = first.y - 0.25;
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${(first.x + 0.6).toFixed(2)},${y.toFixed(2)}`, "--at", `${(first.x + 1.6).toFixed(2)},${y.toFixed(2)}`, "--at", `${(first.x + 2.6).toFixed(2)},${y.toFixed(2)}`);
    doc = read();
    const box = planLegend(doc, plan(doc))!.box;
    const tags = paperTagsFor(doc, plan(doc));
    expect(tags.size).toBe(4);
    for (const device of doc.devices) {
      const tag = tags.get(device.id)!;
      const p = device.placement as { xIn: number; yIn: number };
      const cx = p.xIn + (tag.box.left + tag.box.right) / 2;
      const cy = p.yIn + (tag.box.top + tag.box.bottom) / 2;
      const r = (tag.box.right - tag.box.left) / 2;
      const nx = Math.max(box.x, Math.min(cx, box.x + box.w));
      const ny = Math.max(box.y, Math.min(cy, box.y + box.h));
      expect(Math.hypot(cx - nx, cy - ny), device.name).toBeGreaterThanOrEqual(r - 1e-6);
    }
  });
});
