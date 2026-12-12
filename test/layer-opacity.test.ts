import { afterEach, describe, expect, it } from "vitest";
import { PDFDict, PDFDocument, PDFName, PDFNumber } from "pdf-lib";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { LAYER_CAMERAS, LAYER_EXISTING, LAYER_SHAPES, LAYER_TAGS, LAYER_UNDERLAY, layerOpacity, parseLayers } from "../src/document/layers.ts";
import { deviceFade, fadeOf, fadesLayer, layerFades, setDeskLayerFades, tagFade } from "../src/document/layer-fade.ts";
import { parseLayerSets } from "../src/document/layer-sets.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { renderShapeLayerHtml } from "../src/sheet/draw-ui.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";
import { makePng } from "./underlay-fixtures.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const fade = (layerId: string, opacity: number): Action => ({ type: "setLayerOpacity", layerId, opacity });

/** B01 with a camera and a line. */
function job(): PlotDocument {
  return apply(
    createProject({ name: "Layer Fade" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "drawLine", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } },
  );
}

async function pdfOf(document: PlotDocument): Promise<{ text: string; states: Record<string, { CA?: number; ca?: number }> }> {
  const bytes = await renderIssuePdf(document);
  const raw = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  const text = [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const dict = pdf.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("ExtGState"), PDFDict);
  const num = (state: PDFDict, key: string): number | undefined => {
    const value = state.get(PDFName.of(key));
    return value instanceof PDFNumber ? value.asNumber() : undefined;
  };
  const states = Object.fromEntries([...(dict?.entries() ?? [])].map(([name, ref]) => {
    const state = pdf.context.lookup(ref) as PDFDict;
    return [name.decodeText(), { CA: num(state, "CA"), ca: num(state, "ca") }];
  }));
  return { text, states };
}

describe("a Layer's opacity", () => {
  it("sets, undoes in one step, saves in the PLT, and 100% leaves nothing in the file", () => {
    const history = createHistory();
    const start = job();
    history.reset(start);
    const half = applyWithHistory({ history, document: start, action: fade(LAYER_SHAPES, 0.5), label: "Fade" });
    expect(layerOpacity(half.layers, LAYER_SHAPES)).toBe(0.5);
    expect(layerOpacity(parsePlot(serializePlot(half)).layers, LAYER_SHAPES)).toBe(0.5);
    expect(layerOpacity(history.undo()!.document.layers, LAYER_SHAPES)).toBe(1);
    const full = apply(half, fade(LAYER_SHAPES, 1));
    expect(full.layers.find((layer) => layer.id === LAYER_SHAPES)).toEqual(start.layers.find((layer) => layer.id === LAYER_SHAPES));
    expect(serializePlot(full)).not.toContain('"opacity"');
  });

  it("keeps to 0 through 100%, in whole percents, and refuses what is not a number or not a Layer", () => {
    expect(layerOpacity(apply(job(), fade(LAYER_SHAPES, 1.7)).layers, LAYER_SHAPES)).toBe(1);
    expect(layerOpacity(apply(job(), fade(LAYER_SHAPES, -2)).layers, LAYER_SHAPES)).toBe(0);
    expect(layerOpacity(apply(job(), fade(LAYER_SHAPES, 0.333)).layers, LAYER_SHAPES)).toBe(0.33);
    expect(() => apply(job(), fade(LAYER_SHAPES, Number.NaN))).toThrow(/opacity/);
    expect(() => apply(job(), fade("layer-nope", 0.5))).toThrow(/not in this Project/);
  });

  it("opens an old job, or a damaged opacity, fully shown", () => {
    const layers = parseLayers([{ id: LAYER_SHAPES, name: "Annotations" }, { id: LAYER_CAMERAS, name: "Cameras", opacity: "half" }, { id: LAYER_TAGS, name: "Tags", opacity: 0.4 }]);
    expect(layerOpacity(layers, LAYER_SHAPES)).toBe(1);
    expect(layerOpacity(layers, LAYER_CAMERAS)).toBe(1);
    expect(layerOpacity(layers, LAYER_TAGS)).toBe(0.4);
    expect(layers.find((layer) => layer.id === LAYER_CAMERAS)).not.toHaveProperty("opacity");
  });

  it("rides in a Layer set; a set saved before opacity leaves it as it is", () => {
    let doc = apply(job(), fade(LAYER_CAMERAS, 0.4), { type: "saveLayerSet", sheetId: S, name: "Faded cameras", id: "set-1" });
    doc = apply(doc, fade(LAYER_CAMERAS, 1));
    expect(layerOpacity(apply(doc, { type: "applyLayerSet", setId: "set-1", sheetId: S }).layers, LAYER_CAMERAS)).toBe(0.4);
    const old = { ...doc, layerSets: parseLayerSets([{ id: "set-old", name: "Old", layers: [{ layerId: LAYER_CAMERAS, hidden: false }] }]) };
    const kept = apply(apply(old, fade(LAYER_CAMERAS, 0.7)), { type: "applyLayerSet", setId: "set-old", sheetId: S });
    expect(layerOpacity(kept.layers, LAYER_CAMERAS)).toBe(0.7);
  });

  it("multiplies a Device's Category and status Layers, and its tag's Tags Layer", () => {
    const fades = layerFades(apply(job(), fade(LAYER_CAMERAS, 0.5), fade(LAYER_EXISTING, 0.5), fade(LAYER_TAGS, 0.8)).layers);
    expect(deviceFade(fades, { layerId: LAYER_CAMERAS })).toBe(0.5);
    expect(deviceFade(fades, { layerId: LAYER_CAMERAS, status: "existing" })).toBe(0.25);
    expect(tagFade(fades, { layerId: LAYER_CAMERAS })).toBeCloseTo(0.4, 9);
    expect(fadeOf(fades, LAYER_SHAPES)).toBe(1);
    expect(fadesLayer(LAYER_SHAPES)).toBe(true);
    expect(fadesLayer("layer-plan-marks")).toBe(false);
  });
});

describe("a faded Layer in print", () => {
  it("prints its marks under one alpha, stroke and fill, inside its own PDF layer", async () => {
    const plain = await pdfOf(job());
    expect(plain.text).not.toMatch(/\/LF\d+ gs/);
    const { text, states } = await pdfOf(apply(job(), fade(LAYER_SHAPES, 0.5)));
    expect(text).toMatch(/\/OC \/PL\d+ BDC\nq\n\/LF500 gs/);
    expect(states.LF500).toEqual({ CA: 0.5, ca: 0.5 });
  });

  it("scales the alphas a mark sets inside it: a half see-through line on a half-faded Layer prints at a quarter", async () => {
    const doc = apply(job(), fade(LAYER_SHAPES, 0.5));
    const lineId = findSheet(doc, S)!.shapes.at(-1)!.id;
    const { states } = await pdfOf(apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [lineId], style: { stroke: { opacity: 0.5 } } }));
    expect(states.SA250?.CA).toBe(0.25);
  });

  it("fades a Device by both its Layers", async () => {
    const doc = job();
    const camera = doc.devices.at(-1)!.id;
    const { text } = await pdfOf(apply(doc, { type: "setDeviceStatus", deviceIds: [camera], status: "existing" }, fade(LAYER_CAMERAS, 0.5), fade(LAYER_EXISTING, 0.5)));
    expect(text).toContain("/LF250 gs");
  });

  it("multiplies the plan's own opacity into its white wash", async () => {
    const png = encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 60, g: 90, b: 50 }));
    const placed = apply(job(), {
      type: "placeUnderlay", sheetId: S, fileName: "earth.png", mimeType: "image/png", bytesBase64: png, sourceWidth: 48, sourceHeight: 32, tone: "color",
    } as Action, { type: "setUnderlayDisplay", sheetId: S, display: { opacity: 0.8 } });
    expect((await pdfOf(placed)).states.GA200?.ca).toBe(0.2);
    const { text, states } = await pdfOf(apply(placed, fade(LAYER_UNDERLAY, 0.5)));
    expect(states.GA600?.ca).toBe(0.6);
    // The plan takes no Layer alpha of its own: a vector plan resets alpha inside its form.
    expect(text).not.toContain("/LF500 gs");
  });
});

describe("a faded Layer on the desk", () => {
  afterEach(() => setDeskLayerFades(undefined));

  it("wraps each Shape on it in a group at its opacity, and leaves the rest as they were", () => {
    const doc = apply(job(), fade(LAYER_SHAPES, 0.5));
    const sheet = findSheet(doc, S)!;
    expect(renderShapeLayerHtml({ sheet, selection: doc.selection, devices: doc.devices, pxPerIn: 96 })).not.toContain('opacity="0.5"');
    setDeskLayerFades(doc.layers);
    expect(renderShapeLayerHtml({ sheet, selection: doc.selection, devices: doc.devices, pxPerIn: 96 })).toContain('<g opacity="0.5"><g class="shape-mark');
  });

  it("sets a Device mark's opacity, and its tag's from the Tags Layer", () => {
    const doc = apply(job(), fade(LAYER_CAMERAS, 0.6), fade(LAYER_TAGS, 0.5));
    setDeskLayerFades(doc.layers);
    const html = renderDeviceLayerHtml({ document: doc, sheetId: S, selectedDeviceId: null, pxPerIn: 40 });
    expect(html).toMatch(/class="device-mark"[^>]*style="[^"]*;opacity:0\.6;--tag-fade:0\.5"/);
  });
});
