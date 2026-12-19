import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { LAYER_CAMERAS, LAYER_SHAPES, LAYER_UNDERLAY } from "../src/document/layers.ts";
import { deskFade, deskFades, setDeskLayerFades, viewFades, withDeskFades } from "../src/document/layer-fade.ts";
import { cleanViewOpacity } from "../src/document/enlarged-plans.ts";
import { findViewport, sheetViewports } from "../src/document/viewports.ts";
import { viewDevicesHtml } from "../src/sheet/view-tags.ts";
import { viewOverrideCount, viewportCardHtml } from "../src/sheet/viewport-card.ts";
import { makePng } from "./underlay-fixtures.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Rayon's view overrides (docs/ui/viewports/DESIGN.md, "Per-view overrides"): a Layer's opacity in one
 * added view only. The plan and the other views keep the Layer's own opacity, on the desk and in print.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const sheetOf = (document: PlotDocument) => findSheet(document, S)!;
const view = (document: PlotDocument, id = "v2") => findViewport(sheetOf(document), id)!;
const fadeIn = (layerOpacity: Record<string, number>, id = "v2"): Action => ({ type: "enlargedPlan", sheetId: S, op: "opacity", id, layerOpacity });

/** B01 at 1/8" = 1'-0", a camera and a line inside the MDF view, and a second view beside it. */
function job(): PlotDocument {
  return apply(
    createProject({ name: "View overrides" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 10, yIn: 5 },
    { type: "drawLine", sheetId: S, a: { xIn: 8.5, yIn: 4.5 }, b: { xIn: 11.5, yIn: 4.5 } },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF (120)", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: K / 48 },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "v3", title: "IDF (220)", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 }, paperInPerWorldIn: K / 48 },
  );
}

/** Every content stream of the issued PDF, as text. */
async function pdfText(document: PlotDocument): Promise<string> {
  const bytes = await renderIssuePdf(document);
  const raw = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

describe("a view's own Layer opacity", () => {
  it("starts empty, so every old job opens and saves as it was", () => {
    const doc = job();
    expect(sheetViewports(sheetOf(doc)).every((vp) => Object.keys(vp.layerOpacity).length === 0)).toBe(true);
    expect(serializePlot(doc)).not.toContain("layerOpacity");
  });

  it("sets in one undo step, saves in the PLT, and touches no other view or the Layer itself", () => {
    const history = createHistory();
    const start = job();
    history.reset(start);
    const faded = applyWithHistory({ history, document: start, action: fadeIn({ [LAYER_SHAPES]: 0.25 }), label: "Fade" });
    expect(view(faded).layerOpacity).toEqual({ [LAYER_SHAPES]: 0.25 });
    expect(view(faded, "v3").layerOpacity).toEqual({});
    expect(faded.layers).toEqual(start.layers);
    expect(view(parsePlot(serializePlot(faded))).layerOpacity).toEqual({ [LAYER_SHAPES]: 0.25 });
    expect(view(history.undo()!.document).layerOpacity).toEqual({});
  });

  it("keeps to 0 through 100% in whole percents and drops what is not a number", () => {
    expect(cleanViewOpacity({ a: 1.7, b: -2, c: 0.333, d: "half", "": 0.5 })).toEqual({ a: 1, b: 0, c: 0.33 });
    expect(cleanViewOpacity([0.5])).toEqual({});
    expect(cleanViewOpacity(null)).toEqual({});
  });

  it("takes everything off in one step: hidden Layers shown, every Layer at its own opacity", () => {
    const changed = apply(job(), fadeIn({ [LAYER_SHAPES]: 0.5 }), { type: "enlargedPlan", sheetId: S, op: "layers", id: "v2", hiddenLayerIds: [LAYER_CAMERAS] });
    expect(viewOverrideCount(view(changed))).toBe(2);
    const cleared = apply(changed, { type: "enlargedPlan", sheetId: S, op: "clearOverrides", id: "v2" });
    expect(view(cleared)).toMatchObject({ hiddenLayerIds: [], layerOpacity: {} });
    expect(serializePlot(cleared)).not.toContain("layerOpacity");
  });
});

describe("the fades a view draws with", () => {
  it("are the Layers' own, with each Layer the view sets taking its view value", () => {
    const base = new Map([[LAYER_SHAPES, 0.5], [LAYER_CAMERAS, 0.4]]);
    const merged = viewFades(base, { [LAYER_CAMERAS]: 1, [LAYER_UNDERLAY]: 0.25 });
    expect([...merged]).toEqual([[LAYER_SHAPES, 0.5], [LAYER_UNDERLAY, 0.25]]);
    expect(viewFades(base, {})).toBe(base);
    expect(base.get(LAYER_CAMERAS)).toBe(0.4);
  });

  it("hold only while the view's picture paints, then the desk's come back", () => {
    setDeskLayerFades([]);
    const inside = withDeskFades(new Map([[LAYER_CAMERAS, 0.25]]), () => deskFade(LAYER_CAMERAS));
    expect(inside).toBe(0.25);
    expect(deskFade(LAYER_CAMERAS)).toBe(1);
    expect(() => withDeskFades(new Map([[LAYER_CAMERAS, 0.25]]), () => { throw new Error("paint failed"); })).toThrow();
    expect(deskFades().size).toBe(0);
  });

  it("fade the view's Devices on the desk, and only that view's", () => {
    setDeskLayerFades([]);
    const doc = apply(job(), fadeIn({ [LAYER_CAMERAS]: 0.25 }));
    const sheet = sheetOf(doc);
    expect(viewDevicesHtml(doc, sheet, view(doc), 96)).toContain("opacity:0.25");
    expect(viewDevicesHtml(doc, sheet, view(doc, "v3"), 96)).not.toContain("opacity:0.25");
  });
});

describe("in print", () => {
  it("fades the view's camera at its view value and leaves the other view whole", async () => {
    const plain = await pdfText(job());
    expect(plain).not.toContain("/LF250 gs");
    const text = await pdfText(apply(job(), fadeIn({ [LAYER_CAMERAS]: 0.25 })));
    // One view at 25%: its camera prints under one faded state, and the plan's own camera does not.
    expect(text.match(/\/LF250 gs/g)?.length ?? 0).toBeGreaterThan(0);
    const both = await pdfText(apply(job(), fadeIn({ [LAYER_CAMERAS]: 0.25 }), fadeIn({ [LAYER_CAMERAS]: 0.25 }, "v3")));
    expect(both.match(/\/LF250 gs/g)!.length).toBeGreaterThan(text.match(/\/LF250 gs/g)!.length);
  });

  it("shows a Layer whole in the view at 100%, though it is faded everywhere else", async () => {
    const faded = apply(job(), { type: "setLayerOpacity", layerId: LAYER_CAMERAS, opacity: 0.5 });
    const plain = (await pdfText(faded)).match(/\/LF500 gs/g)!.length;
    const whole = (await pdfText(apply(faded, fadeIn({ [LAYER_CAMERAS]: 1 })))).match(/\/LF500 gs/g)?.length ?? 0;
    expect(whole).toBeLessThan(plain);
  });
});

describe("the view's card", () => {
  it("offers each Layer's opacity in this view, Own by default, and counts what the view changes", () => {
    setDeskLayerFades([]);
    const doc = job();
    const plain = viewportCardHtml(doc, sheetOf(doc), view(doc));
    expect(plain).toContain(`data-viewport-fade="${LAYER_CAMERAS}"`);
    expect(plain).toMatch(/<option value="" selected>Own<\/option>/);
    expect(plain).not.toContain("data-viewport-layers-reset");
    const faded = apply(doc, fadeIn({ [LAYER_CAMERAS]: 0.25 }), { type: "enlargedPlan", sheetId: S, op: "layers", id: "v2", hiddenLayerIds: [LAYER_SHAPES] });
    const card = viewportCardHtml(faded, sheetOf(faded), view(faded));
    expect(card).toContain('<option value="25" selected>25%</option>');
    expect(card).toContain("Layers · 1 hidden, 1 faded");
    expect(card).toContain("data-viewport-layers-reset");
  });

  it("keeps an odd percent set from the command line in the list", () => {
    const doc = apply(job(), fadeIn({ [LAYER_CAMERAS]: 0.4 }));
    expect(viewportCardHtml(doc, sheetOf(doc), view(doc))).toContain('<option value="40" selected>40%</option>');
  });
});

describe("plot viewport set --fade", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--sheet", "B01", "--block", "C", "--at", "10,5");
    await c.ok("viewport", "add", JOB, "--sheet", "B01", "--crop", "8,4,4,2", "--title", "MDF (120)", "--at", "2,2");
  });

  it("fades a Layer in one view, lists it in percent, takes one off with =own and all off with --clear-overrides", async () => {
    await cli.ok("viewport", "set", JOB, "B01/2", "--fade", `${LAYER_CAMERAS}=100,${LAYER_SHAPES}=25`);
    let list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1].layerOpacity).toEqual({ [LAYER_CAMERAS]: 100, [LAYER_SHAPES]: 25 });
    expect(list[0].layerOpacity).toEqual({});
    await cli.ok("viewport", "set", JOB, "B01/2", "--fade", `${LAYER_CAMERAS}=own`);
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1].layerOpacity).toEqual({ [LAYER_SHAPES]: 25 });
    expect((await cli.fails("viewport", "set", JOB, "B01/2", "--fade", `${LAYER_SHAPES}=150`)).error).toMatch(/0 to 100/);
    expect((await cli.fails("viewport", "set", JOB, "B01/2", "--fade", "no-such-layer=50")).error).toMatch(/There is no layer/);
    await cli.ok("viewport", "set", JOB, "B01/2", "--hide-layer", LAYER_CAMERAS);
    await cli.ok("viewport", "set", JOB, "B01/2", "--clear-overrides");
    list = await cli.ok("viewport", "list", JOB, "--sheet", "B01");
    expect(list[1]).toMatchObject({ layerOpacity: {}, hiddenLayers: [] });
  });
});
