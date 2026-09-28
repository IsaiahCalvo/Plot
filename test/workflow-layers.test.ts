import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, serializePlot } from "../src/document/index.ts";
import { layerColor, LAYER_CAMERAS, LAYER_SHAPES } from "../src/document/layers.ts";
import { layerContentCount } from "../src/document/layer-actions.ts";

function job() {
  let document = applyAction({
    document: createProject({ name: "Layer Site" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 4 } });
  document = applyAction({ document, action: { type: "drawLine", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } } });
  return document;
}

describe("Layers he makes (audit 8, spec story 90)", () => {
  it("adds a Layer at the top with the next free name and its own colour", () => {
    const document = applyAction({ document: job(), action: { type: "addLayer", id: "layer-mine" } });
    expect(document.layers[0]).toMatchObject({ id: "layer-mine", name: "Layer 1" });
    expect(layerColor("layer-mine", document.layers)).toMatch(/^#[0-9a-f]{6}$/);
    const second = applyAction({ document, action: { type: "addLayer" } });
    expect(second.layers[0]!.name).toBe("Layer 2");
  });

  it("moves a picked Device and Shape onto another Layer, and the PLT keeps it", () => {
    let document = applyAction({ document: job(), action: { type: "addLayer", id: "layer-demo", name: "Demo", color: "#dc2626" } });
    const device = document.devices[0]!;
    const shape = findSheet(document, "B1")!.shapes[0]!;
    document = applyAction({
      document,
      action: { type: "moveItemsToLayer", sheetId: "B1", layerId: "layer-demo", items: [{ kind: "device", id: device.id }, { kind: "shape", id: shape.id }] },
    });
    expect(document.devices[0]!.layerId).toBe("layer-demo");
    expect(document.devices[1]!.layerId).toBe(LAYER_CAMERAS);
    expect(findSheet(document, "B1")!.shapes[0]!.layerId).toBe("layer-demo");
    expect(layerContentCount(document, "layer-demo")).toBe(2);
    const reopened = parsePlot(serializePlot(document));
    expect(reopened.layers.find((layer) => layer.id === "layer-demo")).toEqual({ id: "layer-demo", name: "Demo", color: "#dc2626" });
    expect(reopened.devices[0]!.layerId).toBe("layer-demo");
  });

  it("deletes a Layer and moves its things, or takes them with it", () => {
    let document = applyAction({ document: job(), action: { type: "addLayer", id: "layer-demo", name: "Demo" } });
    const shape = findSheet(document, "B1")!.shapes[0]!;
    document = applyAction({
      document,
      action: { type: "moveItemsToLayer", sheetId: "B1", layerId: "layer-demo", items: [{ kind: "device", id: document.devices[0]!.id }, { kind: "shape", id: shape.id }] },
    });
    const moved = applyAction({ document, action: { type: "deleteLayer", layerId: "layer-demo", moveTo: LAYER_SHAPES } });
    expect(moved.layers.some((layer) => layer.id === "layer-demo")).toBe(false);
    expect(moved.devices).toHaveLength(2);
    expect(moved.devices[0]!.layerId).toBe(LAYER_SHAPES);
    const gone = applyAction({ document, action: { type: "deleteLayer", layerId: "layer-demo", moveTo: null } });
    expect(gone.devices).toHaveLength(1);
    expect(findSheet(gone, "B1")!.shapes).toHaveLength(0);
  });

  it("keeps Plot's own Layers, reorders the list and recolours a pill", () => {
    const document = job();
    expect(() => applyAction({ document, action: { type: "deleteLayer", layerId: LAYER_CAMERAS, moveTo: LAYER_SHAPES } })).toThrow(/stays/);
    const moved = applyAction({ document, action: { type: "moveLayer", layerId: LAYER_SHAPES, toIndex: 0 } });
    expect(moved.layers[0]!.id).toBe(LAYER_SHAPES);
    expect(moved.layers).toHaveLength(document.layers.length);
    const red = applyAction({ document: moved, action: { type: "setLayerColor", layerId: LAYER_CAMERAS, color: "#DC2626" } });
    expect(layerColor(LAYER_CAMERAS, red.layers)).toBe("#dc2626");
    expect(() => applyAction({ document, action: { type: "setLayerColor", layerId: LAYER_CAMERAS, color: "red" } })).toThrow();
  });
});
