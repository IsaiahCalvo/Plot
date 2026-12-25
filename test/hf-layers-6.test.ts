// Layers piece 6: the north arrow, bar scale and key plan on a display-only plan furniture Layer.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planFurniture } from "../src/document/plan-furniture.ts";
import { defaultLayers, isDisplayOnlyLayer, isShapeHidden, LAYER_PLAN_FURNITURE, LAYER_PICTURES } from "../src/document/layers.ts";

let root = "";
const JOB = "L6";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const b01 = () => allSheets(docOf()).find((s) => !!s.viewport.underlay)!;

describe("the plan furniture Layer", { timeout: 240000 }, () => {
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-hf-layers6-"));
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  }, 120000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("is built in and display only", () => {
    expect(defaultLayers().find((l) => l.id === LAYER_PLAN_FURNITURE)?.name).toBe("Arrow and scale");
    expect(isDisplayOnlyLayer(LAYER_PLAN_FURNITURE)).toBe(true);
  });

  it("hidden on a plan, draws no arrow, bar or key plan, and job check asks for them", async () => {
    expect(planFurniture(docOf(), b01())).not.toBeNull();
    expect((await ok("job", "check", JOB)).checks.plans.ok).toBe(true);
    await ok("act", JOB, "--action", JSON.stringify({ type: "setSheetLayerHidden", sheetId: b01().id, layerId: LAYER_PLAN_FURNITURE, hidden: true }));
    expect(planFurniture(docOf(), b01())).toBeNull();
    const plans = (await ok("job", "check", JOB)).checks.plans;
    expect(plans.ok).toBe(false);
    expect(plans.missing[0].missing).toEqual(["north arrow", "bar scale"]);
  });

  it("hides his own key plan picture with it", () => {
    const sheet = { layerStates: [{ layerId: LAYER_PLAN_FURNITURE, hidden: true, locked: false }], keyPlanOwn: { shapeId: "key" } };
    expect(isShapeHidden(sheet, { id: "key", layerId: LAYER_PICTURES })).toBe(true);
    expect(isShapeHidden(sheet, { id: "photo", layerId: LAYER_PICTURES })).toBe(false);
  });
});
