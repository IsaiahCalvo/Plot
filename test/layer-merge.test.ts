import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory, historyLabel } from "../src/document/history.ts";
import { LAYER_DOORS, LAYER_SHAPES } from "../src/document/layers.ts";
import { layerStepName } from "../src/document/layer-step-names.ts";
import type { Shape } from "../src/document/shapes.ts";
import type { Pathway } from "../src/document/pathways.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const stroke: Shape["stroke"] = { color: "#111111", weightIn: 0.01, dash: [] };
const line = (id: string, layerId: string): Shape => ({ id, layerId, stroke, geom: { kind: "line", a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } } }) as Shape;
const route = (id: string, layerId: string): Pathway => ({ id, kind: "conduit", layerId, points: [{ xIn: 2, yIn: 2 }, { xIn: 6, yIn: 2 }], deviceIds: [] }) as unknown as Pathway;

/** Two plan Pages; "Riser" and "Old" are his. Old holds a Line and a route on each Page, a Device, and is in a saved set. */
function job(): PlotDocument {
  let doc = apply(
    createProject({ name: "Merge" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "createSheet", section: "B", name: "Level 2", buildingFloor: 2 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "addLayer", id: "riser", name: "Riser" },
    { type: "addLayer", id: "old", name: "Old" },
  );
  doc = {
    ...doc,
    sections: doc.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) => (sheet.kind === "plan"
        ? { ...sheet, shapes: [...sheet.shapes, line(`${sheet.id}-a`, "old"), line(`${sheet.id}-b`, LAYER_SHAPES)], pathways: [route(`${sheet.id}-r`, "old")] }
        : sheet)),
    })),
  };
  const device = doc.devices[0]!;
  return apply(
    doc,
    { type: "moveItemsToLayer", sheetId: "B1", items: [{ kind: "device", id: device.id }], layerId: "old" },
    { type: "saveLayerSet", sheetId: "B1", name: "All", id: "set-1" },
  );
}

const onLayer = (doc: PlotDocument, layerId: string): string[] => [
  ...doc.devices.filter((device) => device.layerId === layerId).map((device) => device.id),
  ...["B1", "B2"].flatMap((id) => [
    ...findSheet(doc, id)!.shapes.filter((shape) => shape.layerId === layerId).map((shape) => shape.id),
    ...(findSheet(doc, id)!.pathways ?? []).filter((pathway) => pathway.layerId === layerId).map((pathway) => pathway.id),
  ]),
];

describe("Merge Layers (AutoCAD's LAYMRG)", () => {
  it("moves every Shape, route and Device on every Page to the target, deletes the Layer and drops it from saved sets", () => {
    const start = job();
    const was = onLayer(start, "old");
    expect(was).toHaveLength(5);
    const merged = apply(start, { type: "mergeLayer", layerId: "old", into: "riser" });
    expect(merged.layers.some((layer) => layer.id === "old")).toBe(false);
    expect(onLayer(merged, "old")).toEqual([]);
    expect(onLayer(merged, "riser").sort()).toEqual([...was].sort());
    expect(findSheet(merged, "B1")!.shapes.find((shape) => shape.id === "B1-b")!.layerId).toBe(LAYER_SHAPES);
    expect(merged.layerSets![0]!.layers.some((entry) => entry.layerId === "old")).toBe(false);
    expect(merged.layerSets![0]!.layers.some((entry) => entry.layerId === "riser")).toBe(true);
    // It saves and opens the same.
    expect(onLayer(parsePlot(serializePlot(merged)), "riser").sort()).toEqual([...was].sort());
  });

  it("is one undo step that puts it all back, named for both Layers", () => {
    const history = createHistory();
    const start = job();
    history.reset(start);
    const action: Action = { type: "mergeLayer", layerId: "old", into: LAYER_DOORS };
    const merged = applyWithHistory({ history, document: start, action, label: "Merge" });
    expect(onLayer(merged, LAYER_DOORS)).toHaveLength(5);
    expect(layerStepName(action, start, merged)).toBe("Merge Old into Doors");
    expect(historyLabel(action)).toBe("Merge Layers");
    const back = history.undo()!.document;
    expect(back.layers.map((layer) => layer.id)).toEqual(start.layers.map((layer) => layer.id));
    expect(onLayer(back, "old").sort()).toEqual(onLayer(start, "old").sort());
    expect(back.layerSets).toEqual(start.layerSets);
  });

  it("takes Plot's own Layers as a target only, and never itself", () => {
    const start = job();
    expect(() => apply(start, { type: "mergeLayer", layerId: LAYER_DOORS, into: "riser" })).toThrow(/Plot's own Layers/);
    expect(() => apply(start, { type: "mergeLayer", layerId: "old", into: "old" })).toThrow(/another Layer/);
    expect(() => apply(start, { type: "mergeLayer", layerId: "old", into: "gone" })).toThrow();
  });

  it("sends a route back to its own Layer when its Layer is deleted with its things", () => {
    const gone = apply(job(), { type: "deleteLayer", layerId: "old", moveTo: null });
    expect(findSheet(gone, "B2")!.pathways!.map((pathway) => pathway.layerId)).not.toContain("old");
    expect(findSheet(gone, "B2")!.pathways).toHaveLength(1);
  });
});
