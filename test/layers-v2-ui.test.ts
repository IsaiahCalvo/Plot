import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { LAYER_CAMERAS, LAYER_DOORS } from "../src/document/layers.ts";
import { sheetViewports } from "../src/document/viewports.ts";
import { renderLayersPanelHtml } from "../src/sheet/layers-panel.ts";
import { pickEnlargedPlan } from "../src/sheet/enlarged-plan-ui.ts";
import { viewportCardHtml } from "../src/sheet/viewport-card.ts";
import "../src/sheet/layer-match.ts";
import { exactShortName } from "../src/shell/command-registry.ts";
import { iconNames } from "../src/shell/icons.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

function job(): PlotDocument {
  return apply(
    createProject({ name: "Layers Two UI" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF", crop: { xIn: 3, yIn: 3, widthIn: 3, heightIn: 2 }, paperInPerWorldIn: 1 },
  );
}
const panel = (document: PlotDocument) => renderLayersPanelHtml({ document, sheet: findSheet(document, S)! });

describe("the Layers panel, Layers 2", () => {
  it("folds a system's Layer with no Block on this Page under Not on this Page, and shows it once it is hidden", () => {
    const html = panel(job());
    const at = html.indexOf("data-layer-fold-rows");
    expect(html).toMatch(/Not on this Page \(\d+\)/);
    // The camera is on this Page, so Cameras stays in the list; Doors has no Block here, so it folds.
    expect(html.indexOf('data-layer-id="layer-cameras"')).toBeLessThan(at);
    expect(html.indexOf('data-layer-id="layer-doors"')).toBeGreaterThan(at);
    expect(html).toMatch(/data-layer-fold-rows hidden/);
    // A hidden Layer stays in sight, so he can turn it back on.
    const iso = applyAction({ document: job(), action: { type: "isolateLayers", sheetId: S, layerIds: [LAYER_CAMERAS] } });
    const hidden = panel(iso);
    const after = hidden.indexOf("data-layer-fold-rows");
    expect(after === -1 || hidden.indexOf('data-layer-id="layer-doors"') < after).toBe(true);
  });

  it("gives every row a printer toggle that stays in view while the Layer won't print", () => {
    const before = panel(job());
    expect(before).toContain(`data-layer-print="layer-cameras" aria-pressed="false" aria-label="Don't print Cameras"`);
    const after = panel(applyAction({ document: job(), action: { type: "setLayerPrint", layerId: LAYER_CAMERAS, print: false } }));
    expect(after).toContain('aria-label="Print Cameras"');
    expect(after).toMatch(/layer-row[^"]*is-noprint[^"]*" role="listitem" data-layer-id="layer-cameras"/);
    expect(after).toContain("#ic-printOff");
  });

  it("shows what Isolate kept, with Unisolate, only while isolated", () => {
    expect(panel(job())).not.toContain("data-layer-iso");
    const iso = applyAction({ document: job(), action: { type: "isolateLayers", sheetId: S, layerIds: [LAYER_CAMERAS, LAYER_DOORS] } });
    const html = panel(iso);
    expect(html).toContain("Isolated: Cameras and Doors");
    expect(html).toContain("data-layer-uniso");
  });

  it("adds the framed eye only while a view is picked, and the card counts what it hides", () => {
    const document = apply(job(), { type: "enlargedPlan", sheetId: S, op: "layers", id: "v2", hiddenLayerIds: [LAYER_DOORS] });
    expect(panel(document)).not.toContain("data-layer-view-hide");
    pickEnlargedPlan("v2");
    try {
      const html = panel(document);
      expect(html).toContain("Framed eye: hide in the MDF view only");
      expect(html).toContain('data-layer-view-hide="layer-doors" aria-pressed="true" aria-label="Show Doors in this view"');
      expect(html).toContain('aria-label="Hide Cameras in this view only"');
    } finally {
      pickEnlargedPlan(null);
    }
    const sheet = findSheet(document, S)!;
    const card = viewportCardHtml({ layers: document.layers, devices: document.devices }, sheet, sheetViewports(sheet)[1]!);
    expect(card).toContain("Layers · 1 hidden");
  });
});

describe("the typed Layer commands", () => {
  it("answer to AutoCAD's names", () => {
    expect(exactShortName("LAYISO")?.label).toBe("Isolate Layers");
    expect(exactShortName("layuniso")?.label).toBe("Unisolate Layers");
    expect(exactShortName("LAYMCH")?.label).toBe("Match Layer");
  });

  it("have their icons in the sprite", () => {
    expect(iconNames()).toEqual(expect.arrayContaining(["printOff", "viewEye", "viewEyeOff"]));
  });
});
