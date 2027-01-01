import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { LAYER_SHAPES, parseLayers } from "../src/document/layers.ts";
import { layerLine } from "../src/document/layer-style.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const shapes = (doc: PlotDocument): readonly Shape[] => findSheet(doc, S)!.shapes;
const DASHED = [0.08, 0.05];

/** B01 with two lines: the first By layer for all three parts, the second baked. */
function job(): PlotDocument {
  const doc = apply(
    createProject({ name: "Layer Style" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "drawLine", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } },
    { type: "drawLine", sheetId: S, a: { xIn: 1, yIn: 2 }, b: { xIn: 3, yIn: 2 } },
  );
  const [first] = shapes(doc);
  return apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [first!.id], style: { stroke: { byLayer: { color: true, weight: true, dash: true } } } });
}

describe("a Layer's line and By layer outlines", () => {
  it("a By layer outline takes the Layer's color, weight and dash; a baked one keeps its own", () => {
    const doc = apply(job(), { type: "setLayerColor", layerId: LAYER_SHAPES, color: "#dc2626" }, { type: "setLayerLine", layerId: LAYER_SHAPES, weightIn: 0.03, dash: DASHED });
    const [by, baked] = shapes(doc);
    expect(by!.stroke).toMatchObject({ color: "#dc2626", weightIn: 0.03, dash: DASHED, byLayer: { color: true, weight: true, dash: true } });
    expect(baked!.stroke).toMatchObject({ color: "#16324f", weightIn: 0.015, dash: [] });
    expect(baked!.stroke.byLayer).toBeUndefined();
  });

  it("restyles in one undo step, and saves and reopens", () => {
    const history = createHistory();
    const start = job();
    history.reset(start);
    const thick = applyWithHistory({ history, document: start, action: { type: "setLayerLine", layerId: LAYER_SHAPES, weightIn: 0.05 }, label: "Line" });
    expect(shapes(thick)[0]!.stroke.weightIn).toBe(0.05);
    const reopened = parsePlot(serializePlot(thick));
    expect(reopened.layers.find((layer) => layer.id === LAYER_SHAPES)?.weightIn).toBe(0.05);
    expect(shapes(reopened)[0]!.stroke.byLayer).toEqual({ color: true, weight: true, dash: true });
    expect(shapes(history.undo()!.document)[0]!.stroke.weightIn).toBe(0.015);
  });

  it("picking an outline's own color takes only that part off the Layer", () => {
    const doc = job();
    const id = shapes(doc)[0]!.id;
    const own = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [id], style: { stroke: { color: "#2f6fde" } } }, { type: "setLayerLine", layerId: LAYER_SHAPES, weightIn: 0.02 });
    expect(shapes(own)[0]!.stroke).toMatchObject({ color: "#2f6fde", weightIn: 0.02, byLayer: { weight: true, dash: true } });
    const viaStroke = apply(doc, { type: "setShapeStroke", sheetId: S, shapeId: id, stroke: { weightIn: 0.01 } }, { type: "setLayerLine", layerId: LAYER_SHAPES, weightIn: 0.02 });
    expect(shapes(viaStroke)[0]!.stroke).toMatchObject({ weightIn: 0.01, byLayer: { color: true, dash: true } });
  });

  it("follows its new Layer when moved, and null puts the Layer's line back to Plot's default", () => {
    let doc = apply(job(), { type: "addLayer", id: "layer-red", name: "Red", color: "#dc2626" }, { type: "setLayerLine", layerId: "layer-red", weightIn: 0.03 });
    const id = shapes(doc)[0]!.id;
    doc = apply(doc, { type: "moveItemsToLayer", sheetId: S, items: [{ kind: "shape", id }], layerId: "layer-red" } as Action);
    expect(shapes(doc)[0]!.stroke).toMatchObject({ color: "#dc2626", weightIn: 0.03 });
    doc = apply(doc, { type: "setLayerLine", layerId: "layer-red", weightIn: null });
    expect(doc.layers.find((layer) => layer.id === "layer-red")).not.toHaveProperty("weightIn");
    expect(shapes(doc)[0]!.stroke.weightIn).toBe(0.015);
  });

  it("refuses a bad weight or dash, and reads a damaged one as Plot's default", () => {
    expect(() => apply(job(), { type: "setLayerLine", layerId: LAYER_SHAPES, weightIn: Number.NaN })).toThrow(/line weight/);
    expect(() => apply(job(), { type: "setLayerLine", layerId: LAYER_SHAPES, dash: [-1] })).toThrow(/dash/);
    expect(() => apply(job(), { type: "setLayerLine", layerId: "layer-nope", weightIn: 0.02 })).toThrow(/not in this Project/);
    const layers = parseLayers([{ id: LAYER_SHAPES, name: "Annotations", weightIn: "thick", dash: ["x"] }]);
    expect(layerLine(layers, LAYER_SHAPES)).toEqual({ color: "#131313", weightIn: 0.015, dash: [] });
    expect(defaultStroke({ byLayer: { color: true, weight: "yes" } as never }).byLayer).toEqual({ color: true });
  });

  it("a shape drawn with a By layer outline takes the Layer's line at once", () => {
    const doc = apply(job(), { type: "setLayerLine", layerId: LAYER_SHAPES, dash: DASHED });
    const drawn = apply(doc, { type: "drawLine", sheetId: S, a: { xIn: 1, yIn: 3 }, b: { xIn: 3, yIn: 3 }, stroke: { byLayer: { dash: true } } } as Action);
    expect(shapes(drawn).at(-1)!.stroke).toMatchObject({ dash: DASHED, byLayer: { dash: true } });
  });
});

describe("a By layer outline in a DXF", () => {
  const groups = (text: string): [number, string][] => {
    const lines = text.split("\r\n");
    const out: [number, string][] = [];
    for (let i = 0; i + 1 < lines.length; i += 2) out.push([Number(lines[i]!.trim()), lines[i + 1]!.trim()]);
    return out;
  };
  /** Each entity of `type` in the ENTITIES section, as its groups up to the next entity. */
  const entities = (all: [number, string][], type: string): [number, string][][] => {
    const start = all.findIndex(([c, v]) => c === 2 && v === "ENTITIES");
    const found: [number, string][][] = [];
    for (let i = start; i < all.length; i += 1) {
      if (all[i]![0] !== 0 || all[i]![1] !== type) continue;
      found.push(all.slice(i, all.findIndex(([c], j) => j > i && c === 0)));
    }
    return found;
  };

  it("leaves the color, lineweight and linetype to the layer, and puts the Layer's line in the layer table", () => {
    const doc = apply(job(), { type: "setLayerLine", layerId: LAYER_SHAPES, weightIn: 0.03, dash: DASHED });
    const all = groups(pageDxf(doc, S).text);
    const lines = entities(all, "LINE").length ? entities(all, "LINE") : entities(all, "LWPOLYLINE");
    const [by, baked] = lines;
    expect(by!.some(([c]) => c === 62 || c === 420 || c === 370 || c === 6)).toBe(false);
    expect(baked!.some(([c]) => c === 62)).toBe(true);
    const at = all.findIndex(([c, v], i) => c === 2 && v === "Annotations" && all[i - 1]?.[0] === 100);
    const row = all.slice(at, all.findIndex(([c], j) => j > at && c === 0));
    expect(row.find(([c]) => c === 6)?.[1]).toMatch(/^PLOT_DASH_/);
    expect(Number(row.find(([c]) => c === 370)?.[1])).toBeGreaterThan(0);
  });
});
