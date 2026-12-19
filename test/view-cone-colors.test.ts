// Cone colors follow EDC's System Surveyor surveys (YMCA Camp Mason, Maria Varisco): by camera model,
// and by head on a multi-lens camera, until he picks a color for the View cones Layer.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyAction } from "../src/document/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { LAYER_COLORS, LAYER_VIEW_CONES } from "../src/document/layers.ts";
import { CONE_HEAD_COLORS, CONE_MODEL_COLORS, coneColors, coneColorsByModel } from "../src/document/view-cone-colors.ts";

describe("view cone colors", () => {
  const document = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  const camera = document.devices.find((device) => device.name === "C-1-01")!;

  it("draws the first model in the Layer's own color, so a one-model job looks as it did", () => {
    expect(coneColorsByModel(document)).toBe(true);
    expect(CONE_MODEL_COLORS[0]).toBe(LAYER_COLORS[LAYER_VIEW_CONES]);
    expect(CONE_MODEL_COLORS).toContain(coneColors(document, camera, 1)[0]);
    expect(new Set(CONE_MODEL_COLORS).size).toBe(CONE_MODEL_COLORS.length);
  });

  it("gives each head of a multi-lens camera a color of its own", () => {
    const heads = coneColors(document, camera, 4);
    expect(heads).toEqual(CONE_HEAD_COLORS.slice(0, 4));
    expect(new Set(heads).size).toBe(4);
  });

  it("uses his color for every cone once he picks one for the Layer", () => {
    const picked = applyAction({ document, action: { type: "setLayerColor", layerId: LAYER_VIEW_CONES, color: "#dc2626" } });
    expect(coneColorsByModel(picked)).toBe(false);
    expect(coneColors(picked, camera, 4)).toEqual(["#dc2626", "#dc2626", "#dc2626", "#dc2626"]);
  });
});
