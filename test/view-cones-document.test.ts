import { along } from "../src/document/range-geometry.ts";
import { coneClipBox } from "../src/document/view-cone-colors.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { isLayerHidden, LAYER_VIEW_CONES } from "../src/document/layers.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawViewCones } from "../src/document/print-view-cones.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderViewConeLayerHtml } from "../src/sheet/view-cone-layer.ts";
import { cameraOptics, deviceViewCone } from "../src/document/view-cone-resolve.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const sheetOf = (document: PlotDocument, id: string) => allSheets(document).find((sheet) => sheet.id === id)!;
const camera = (document: PlotDocument, name: string) => document.devices.find((device) => device.name === name)!;

/** A page that only counts what it was asked to paint. */
function countingPage(): { page: PdfPageBuilder; rings: number; alphas: number[]; clips: number[][]; lines: number[][] } {
  const out = { rings: 0, alphas: [] as number[], clips: [] as number[][], lines: [] as number[][] };
  const page = {
    save: () => page,
    restore: () => page,
    fillAlpha: (a: number) => (out.alphas.push(a), page),
    fillRgb: () => page,
    strokeRgb: () => page,
    lineWidthIn: () => page,
    lineIn: (...line: number[]) => (out.lines.push(line), page),
    ringsIn: () => ((out.rings += 1), page),
    rectIn: (x: number, y: number, w: number, h: number, mode: string) => (mode === "W n" && out.clips.push([x, y, w, h, out.rings]), page),
    // Each Plot Layer is a PDF layer since 5465c59 (Layers 2): the cones paint inside theirs.
    inLayer: (_layerId: string | null | undefined, paint: () => void) => (paint(), page),
  };
  return { page: page as unknown as PdfPageBuilder, ...out, get rings() { return out.rings; }, get alphas() { return out.alphas; }, get clips() { return out.clips; } };
}

describe("view cones in a job", () => {
  it("opens an old job unchanged: the View cones Layer exists and is off on every Sheet", () => {
    const document = demo();
    expect(document.layers.some((layer) => layer.id === LAYER_VIEW_CONES)).toBe(true);
    for (const sheet of allSheets(document)) expect(isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES)).toBe(true);
    expect(document.devices.every((device) => device.view === undefined)).toBe(true);
  });

  it("finds the camera through its Typical, with the Typical's mount height", () => {
    const document = demo();
    const optics = cameraOptics(document, camera(document, "C-1-01"));
    expect(optics.kind).toBe("lens");
    if (optics.kind === "lens") {
      expect(optics.product).toBe("Axis P3265-LV");
      expect(optics.heightM).toBeGreaterThan(2);
    }
    expect(deviceViewCone(document, sheetOf(document, "B1"), camera(document, "C-1-01"))).not.toBeNull();
  });

  it("paints a dragged camera's cone apart from the rest, and keeps the layer when it was the only one (KAL-972)", () => {
    const document = demo();
    const base = sheetOf(document, "B1");
    const sheet = { ...base, layerStates: [...(base.layerStates ?? []).filter((item) => item.layerId !== LAYER_VIEW_CONES), { layerId: LAYER_VIEW_CONES, hidden: false, locked: false }] };
    const cones = (extra: object): string[] => [...new Set([...renderViewConeLayerHtml({ document, sheet, pxPerIn: 96, ...extra }).matchAll(/data-cone-device="([^"]+)"/g)].map((hit) => hit[1]!))];
    const id = camera(document, "C-1-01").id;
    const all = cones({});
    expect(all).toContain(id);
    expect(cones({ only: new Set([id]) })).toEqual([id]);
    expect(cones({ skip: new Set([id]) })).toEqual(all.filter((one) => one !== id));
    expect(renderViewConeLayerHtml({ document, sheet, pxPerIn: 96, skip: new Set(all) })).toContain("data-view-cone-layer");
  });

  it("saves heading, zoom and purpose in the PLT and reads them back", () => {
    let document = demo();
    const id = camera(document, "C-1-01").id;
    document = applyAction({ document, action: { type: "setDeviceView", deviceId: id, view: { headingDeg: 135, zoomDeg: 50, purpose: "recognize" } } });
    const again = parsePlot(JSON.stringify(document));
    expect(again.devices.find((device) => device.id === id)!.view).toEqual({ headingDeg: 135, zoomDeg: 50, purpose: "recognize" });
  });

  it("prints cones only when the Layer is on for that Sheet", () => {
    let document = demo();
    const off = countingPage();
    drawViewCones(off.page, document, sheetOf(document, "B1"));
    expect(off.rings).toBe(0);
    expect(off.lines).toEqual([]);
    document = applyAction({ document, action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_VIEW_CONES, hidden: false } });
    expect(isLayerHidden(sheetOf(document, "B1").layerStates, LAYER_VIEW_CONES)).toBe(false);
    const on = countingPage();
    drawViewCones(on.page, document, sheetOf(document, "B1"));
    // An edge for each of the four cones, and one fill for each color among them: cones of one color fill once,
    // so the fills do not stack where they overlap (view-cone-flat.ts, hub look pass 22).
    expect(on.rings).toBeGreaterThanOrEqual(5);
    expect(on.lines.length).toBeGreaterThanOrEqual(3);
    // One tone since the DORI tones, each the plain 0.1 while the bands are off
    // (0.2 buried room names on dense camera plans, Nov 10).
    expect(new Set(on.alphas)).toEqual(new Set([0.1]));
    // The cones stop at the Viewport frame: the clip is set before the first one paints (look pass 2, item 5).
    // And at the plan picture's edge inside it (Calvary Old Bridge, look pass 3).
    const view = viewportBoxInches(sheetOf(document, "B1"));
    const clip = coneClipBox(sheetOf(document, "B1"));
    expect(on.clips[0]).toEqual([view.x + clip.x, view.y + clip.y, clip.w, clip.h, 0]);
    expect(clip.x).toBeGreaterThanOrEqual(0);
    expect(clip.x + clip.w).toBeLessThanOrEqual(view.w + 1e-9);
    expect(clip.y + clip.h).toBeLessThanOrEqual(view.h + 1e-9);
  });

  it.each([0, 90, 180])("prints the aim shaft at %i degrees in PDF coordinates", (headingDeg) => {
    const document = demo();
    const aimed = { ...camera(document, "C-1-01"), view: { headingDeg } };
    const onlyCamera = { ...document, devices: [aimed] };
    const withCones = applyAction({
      document: onlyCamera,
      action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_VIEW_CONES, hidden: false },
    });
    const page = new PdfPageBuilder();
    drawViewCones(page, withCones, sheetOf(withCones, "B1"));
    const strokes = [...page.build().operators.matchAll(/^(-?[\d.]+) (-?[\d.]+) m (-?[\d.]+) (-?[\d.]+) l S$/gm)];
    expect(strokes).toHaveLength(3);
    const [x0, y0, x1, y1] = strokes[0]!.slice(1).map(Number);
    const dx = x1! - x0!;
    const dy = y1! - y0!;
    const length = Math.hypot(dx, dy);
    expect(length).toBeGreaterThan(0);
    const expected = along(headingDeg);
    expect(dx / length).toBeCloseTo(expected.dx);
    expect(dy / length).toBeCloseTo(-expected.dy);
  });

  it("cuts cones at a photo's edge, and at the frame alone over a Faded line drawing", () => {
    const sheet = sheetOf(demo(), "B1");
    const view = viewportBoxInches(sheet);
    const underlay = { ...sheet.viewport.underlay!, placement: { xIn: 2, yIn: 1, widthIn: 10, heightIn: 6 } };
    const withTone = (tone: "faded" | "photo" | "color") => ({ ...sheet, viewport: { ...sheet.viewport, underlay: { ...underlay, crop: undefined, display: { tone, opacity: 1 } } } }) as typeof sheet;
    expect(coneClipBox(withTone("photo"))).toEqual({ x: 2, y: 1, w: 10, h: 6 });
    // A picture file in Color has an edge that shows; a PDF line drawing in Color is white paper to its edge (hub, Clifton B02).
    const picture = withTone("color");
    expect(coneClipBox({ ...picture, viewport: { ...picture.viewport, underlay: { ...picture.viewport.underlay!, source: { ...picture.viewport.underlay!.source, kind: "image" } } } } as typeof sheet)).toEqual({ x: 2, y: 1, w: 10, h: 6 });
    expect(coneClipBox({ ...picture, viewport: { ...picture.viewport, underlay: { ...picture.viewport.underlay!, source: { ...picture.viewport.underlay!.source, kind: "pdf" } } } } as typeof sheet)).toEqual({ x: 0, y: 0, w: view.w, h: view.h });
    // Noor-Ul-Iman C-1-02 (look pass 8): the paper is white past a line drawing's edge, so no cut there.
    expect(coneClipBox(withTone("faded"))).toEqual({ x: 0, y: 0, w: view.w, h: view.h });
  });
});
