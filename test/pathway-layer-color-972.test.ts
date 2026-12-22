import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { layerColor, LAYER_HOME_RUNS, LAYER_PATHWAYS } from "../src/document/layers.ts";
import { findSheet } from "../src/document/sheet.ts";
import { renderPathwayLayerHtml } from "../src/sheet/pathway-layer.ts";

/** KAL-972: every route drew in the Pathways color, so the Home runs Layer's swatch showed another color and changing it did nothing. */
describe("a route draws in its own Layer's color", () => {
  const act = (document: PlotDocument, action: PlotAction) => applyAction({ document, action });
  let doc = act(createProject({ name: "Routes" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  const p = (xIn: number, yIn: number) => ({ xIn, yIn });
  doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "run", kind: "homeRun", points: [p(2, 2), p(8, 2)] });
  doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "pipe", kind: "conduit", points: [p(2, 4), p(8, 4)] });
  const html = (d: PlotDocument) => renderPathwayLayerHtml({ document: d, sheet: findSheet(d, "B1")!, pxPerIn: 96 });
  const inkOf = (d: PlotDocument, id: string) => new RegExp(`data-pathway="${id}" style="--pathway:(#[0-9a-f]{6})"`).exec(html(d))?.[1] ?? /data-pathway-layer[^>]*style="--pathway:(#[0-9a-f]{6})"/.exec(html(d))?.[1];

  it("starts in the color its Layer's swatch shows", () => {
    expect(inkOf(doc, "run")).toBe(layerColor(LAYER_HOME_RUNS, doc.layers));
    expect(inkOf(doc, "pipe")).toBe(layerColor(LAYER_PATHWAYS, doc.layers));
  });

  it("follows a new color on that Layer alone", () => {
    const next = act(doc, { type: "setLayerColor", layerId: LAYER_HOME_RUNS, color: "#15803d" });
    expect(inkOf(next, "run")).toBe("#15803d");
    expect(inkOf(next, "pipe")).toBe(layerColor(LAYER_PATHWAYS, doc.layers));
  });
});
