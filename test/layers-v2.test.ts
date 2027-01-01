import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { isLayerHidden, isLayerLocked, isLayerNoPrint, LAYER_CAMERAS, LAYER_DIMENSIONS, LAYER_SHAPES, LAYER_UNDERLAY, LAYER_VIEW_CONES } from "../src/document/layers.ts";
import { printsLayer, sheetAsPrinted } from "../src/document/layer-print.ts";
import { devicesInView } from "../src/document/print-enlarged.ts";
import { scheduleRowsOf } from "../src/document/schedule.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { sheetViewports } from "../src/document/viewports.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument) => findSheet(document, S)!;

/** B01 with two cameras, a line and a dimension. */
function job(): PlotDocument {
  return apply(
    createProject({ name: "Layers Two" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 9, yIn: 6 },
    { type: "drawLine", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } },
    { type: "drawDimension", sheetId: S, a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 }, angleRad: null, offsetIn: -0.5, style: { ends: "arrow", textPt: 10 } },
  );
}

async function pdfText(document: PlotDocument): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

describe("Don't print (AutoCAD's No Plot)", () => {
  it("marks a Layer, keeps it in the PLT, and undoes in one step", () => {
    const history = createHistory();
    const start = job();
    history.reset(start);
    const off = applyWithHistory({ history, document: start, action: { type: "setLayerPrint", layerId: LAYER_DIMENSIONS, print: false }, label: "Don't print" });
    expect(isLayerNoPrint(off.layers, LAYER_DIMENSIONS)).toBe(true);
    expect(isLayerHidden(sheetOf(off).layerStates, LAYER_DIMENSIONS)).toBe(false);
    expect(isLayerNoPrint(parsePlot(serializePlot(off)).layers, LAYER_DIMENSIONS)).toBe(true);
    expect(isLayerNoPrint(history.undo()!.document.layers, LAYER_DIMENSIONS)).toBe(false);
    const back = applyAction({ document: off, action: { type: "setLayerPrint", layerId: LAYER_DIMENSIONS, print: true } });
    expect(back.layers.find((layer) => layer.id === LAYER_DIMENSIONS)).toEqual(start.layers.find((layer) => layer.id === LAYER_DIMENSIONS));
  });

  it("stays on the desk and off the issued PDF", async () => {
    const document = job();
    expect(await pdfText(document)).toContain('(4.00") Tj');
    const off = applyAction({ document, action: { type: "setLayerPrint", layerId: LAYER_DIMENSIONS, print: false } });
    expect(await pdfText(off)).not.toContain('(4.00") Tj');
    expect(printsLayer(sheetOf(off), off.layers, LAYER_DIMENSIONS)).toBe(false);
    expect(printsLayer(sheetOf(off), off.layers, LAYER_SHAPES)).toBe(true);
    // View cones come on with the Sheet's first camera (Noor-Ul-Iman 7); hidden, they do not print.
    expect(printsLayer(sheetOf(off), off.layers, LAYER_VIEW_CONES)).toBe(true);
    const hidden = applyAction({ document: off, action: { type: "setSheetLayerHidden", sheetId: S, layerId: LAYER_VIEW_CONES, hidden: true } });
    expect(printsLayer(sheetOf(hidden), hidden.layers, LAYER_VIEW_CONES)).toBe(false);
  });

  it("leaves its Devices out of an added view's print too", () => {
    let document = apply(job(), { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF", crop: { xIn: 3, yIn: 3, widthIn: 3, heightIn: 2 }, paperInPerWorldIn: 1 });
    const vp = sheetViewports(sheetOf(document))[1]!;
    expect(devicesInView(document.devices, sheetAsPrinted(sheetOf(document), document.layers), vp)).toHaveLength(1);
    document = applyAction({ document, action: { type: "setLayerPrint", layerId: LAYER_CAMERAS, print: false } });
    expect(devicesInView(document.devices, sheetAsPrinted(sheetOf(document), document.layers), vp)).toHaveLength(0);
  });

  it("keeps its Devices in the schedules (ruling 2026-10-13)", () => {
    const off = applyAction({ document: job(), action: { type: "setLayerPrint", layerId: LAYER_CAMERAS, print: false } });
    expect(scheduleRowsOf(off, "camera")).toHaveLength(2);
  });

  it("skips its Devices in the plan's Issue checks", () => {
    let document = apply(job(), { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 });
    expect(setWarnings(document).some((warning) => warning.kind === "sameSpot")).toBe(true);
    document = applyAction({ document, action: { type: "setLayerPrint", layerId: LAYER_CAMERAS, print: false } });
    expect(setWarnings(document).some((warning) => warning.kind === "sameSpot")).toBe(false);
  });
});

describe("Isolate and Unisolate (LAYISO, LAYUNISO)", () => {
  it("hides every other Layer but the floor plan, and Unisolate puts back exactly what was", () => {
    const start = apply(job(), { type: "setSheetLayerHidden", sheetId: S, layerId: LAYER_SHAPES, hidden: true }, { type: "setSheetLayerLocked", sheetId: S, layerId: LAYER_DIMENSIONS, locked: true });
    const before = sheetOf(start).layerStates;
    const iso = applyAction({ document: start, action: { type: "isolateLayers", sheetId: S, layerIds: [LAYER_SHAPES] } });
    const states = sheetOf(iso).layerStates;
    expect(isLayerHidden(states, LAYER_SHAPES)).toBe(false);
    expect(isLayerHidden(states, LAYER_CAMERAS)).toBe(true);
    expect(isLayerHidden(states, LAYER_DIMENSIONS)).toBe(true);
    expect(isLayerHidden(states, LAYER_UNDERLAY)).toBe(false);
    expect(isLayerLocked(states, LAYER_DIMENSIONS)).toBe(true);
    expect(sheetOf(iso).layerIsolation?.layerIds).toEqual([LAYER_SHAPES]);
    // It survives a save, so Unisolate works after he reopens the job.
    const reopened = parsePlot(serializePlot(iso));
    const back = applyAction({ document: reopened, action: { type: "unisolateLayers", sheetId: S } });
    expect(sheetOf(back).layerStates).toEqual(before);
    expect(sheetOf(back).layerIsolation).toBeUndefined();
  });

  it("keeps the first memory through a second Isolate, and keeps a lock changed meanwhile", () => {
    const start = job();
    const before = sheetOf(start).layerStates;
    const twice = apply(
      start,
      { type: "isolateLayers", sheetId: S, layerIds: [LAYER_SHAPES] },
      { type: "isolateLayers", sheetId: S, layerIds: [LAYER_CAMERAS, LAYER_DIMENSIONS] },
      { type: "setSheetLayerLocked", sheetId: S, layerId: LAYER_CAMERAS, locked: true },
    );
    expect(isLayerHidden(sheetOf(twice).layerStates, LAYER_SHAPES)).toBe(true);
    const back = applyAction({ document: twice, action: { type: "unisolateLayers", sheetId: S } });
    expect(sheetOf(back).layerStates.filter((state) => state.layerId !== LAYER_CAMERAS)).toEqual(before);
    expect(isLayerLocked(sheetOf(back).layerStates, LAYER_CAMERAS)).toBe(true);
    expect(isLayerHidden(sheetOf(back).layerStates, LAYER_CAMERAS)).toBe(false);
  });

  it("refuses an empty pick and an Unisolate with nothing isolated", () => {
    expect(() => applyAction({ document: job(), action: { type: "isolateLayers", sheetId: S, layerIds: [] } })).toThrow(/Pick something on the Layers to keep/);
    expect(() => applyAction({ document: job(), action: { type: "unisolateLayers", sheetId: S } })).toThrow(/No Layers are isolated/);
  });

  it("warns at Issue that only the kept Layers print", () => {
    const iso = applyAction({ document: job(), action: { type: "isolateLayers", sheetId: S, layerIds: [LAYER_CAMERAS] } });
    const warning = setWarnings(iso).find((item) => item.kind === "isolated");
    expect(warning && setWarningText(warning)).toBe("Layers are isolated on B01, so only Cameras prints there. Unisolate them to print the whole plan.");
  });

  it("forgets a deleted Layer", () => {
    const document = apply(job(), { type: "addLayer", id: "layer-mine", name: "Mine" }, { type: "isolateLayers", sheetId: S, layerIds: ["layer-mine", LAYER_CAMERAS] }, { type: "deleteLayer", layerId: "layer-mine", moveTo: null });
    expect(sheetOf(document).layerIsolation?.layerIds).toEqual([LAYER_CAMERAS]);
  });
});
