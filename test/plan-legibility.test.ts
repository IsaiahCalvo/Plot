import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, renderIssuePdf } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { PLAN_CASING_IN } from "../src/document/underlay-display.ts";
import { renderShapeLayerHtml, renderTextLayerHtml } from "../src/sheet/draw-ui.ts";
import { renderDeviceLayerHtml } from "../src/sheet/stencil.ts";
import { haloAttrs } from "../src/sheet/halo.ts";
import { makePng } from "./underlay-fixtures.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

/** A Sheet with a Text box, a Callout, a dashed line and a camera, on an Underlay in `tone`. */
function planOn(tone: "faded" | "photo" | "color"): Doc {
  let d = applyAction({ document: createProject({ name: "Legible" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  d = applyAction({
    document: d,
    action: {
      type: "placeUnderlay", sheetId: "B1", fileName: "earth.png", mimeType: "image/png", tone,
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 40, g: 44, b: 48 })), sourceWidth: 48, sourceHeight: 32,
    },
  });
  d = applyAction({ document: d, action: { type: "drawText", sheetId: "B1", origin: P(4, 4), widthIn: 2, heightIn: 0.5, text: "ROOF CAMERAS" } });
  d = applyAction({ document: d, action: { type: "drawCallout", sheetId: "B1", tip: P(10, 8), origin: P(11, 6), widthIn: 2, heightIn: 0.4, text: "MAIN ENTRY" } });
  d = applyAction({ document: d, action: { type: "drawLine", sheetId: "B1", a: P(3, 12), b: P(12, 12), stroke: { weightIn: 0.02, dash: [0.08, 0.05], color: "#16324f" } } });
  d = applyAction({ document: d, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 8, yIn: 10 } });
  return applyAction({ document: d, action: { type: "clearSelection" } });
}

function ids(d: Doc, kind: string): string[] {
  return findSheet(d, "B1")!.shapes.filter((shape) => shape.geom.kind === kind).map((shape) => shape.id);
}

function withBackground(d: Doc, background: "none" | "white" | "border"): Doc {
  return applyAction({ document: d, action: { type: "setTextBackground", sheetId: "B1", shapeIds: [...ids(d, "text"), ...ids(d, "callout")], background } });
}

async function content(d: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(d), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

describe("Text box and Callout Background", () => {
  it("keeps White with border as the default, and each choice prints as the desk draws it", async () => {
    const base = planOn("color");
    const sheet = (d: Doc) => findSheet(d, "B1")!;
    const layer = (d: Doc) => renderTextLayerHtml({ sheet: sheet(d), selection: d.selection, pxPerIn: 96 });
    const strokes = (d: Doc) => renderShapeLayerHtml({ sheet: sheet(d), selection: d.selection, pxPerIn: 96 });
    expect(layer(base)).toContain('data-bg="border"');
    const box = /1 1 1 rg\n[\d. ]+ re f/;
    // The box outline: four sides closed and stroked.
    const outline = / l [\d. ]+ l [\d. ]+ l s/;
    const border = await content(base);
    expect(border).toMatch(box);
    expect(border).toMatch(outline);

    const white = withBackground(base, "white");
    expect(layer(white)).toContain('data-bg="white"');
    expect(strokes(white)).not.toMatch(/<rect fill="none" stroke="#[0-9a-f]+"[^>]*class="shape-stroke"[^>]*x="384"/);
    const whitePdf = await content(white);
    expect(whitePdf).toMatch(box);
    expect(whitePdf).not.toMatch(outline);

    const none = withBackground(base, "none");
    expect(layer(none)).toContain('data-bg="none"');
    const nonePdf = await content(none);
    // No knockout box, and the words wear a halo: a white stroke run (1 Tr) first, in the silent halo face (round 9).
    expect(nonePdf).toMatch(/1 Tr\n\/H2 [\d.]+ Tf\n100 Tz\n0 Tc\n[\d. ]+ Td\n\(ROOF CAMERAS\) Tj/);
  });
});

describe("casing over a Color Underlay", () => {
  it("draws every line's white casing under the ink, on the desk and in the PDF", async () => {
    const color = planOn("color");
    const faded = planOn("faded");
    const html = (d: Doc) => renderShapeLayerHtml({ sheet: findSheet(d, "B1")!, selection: d.selection, pxPerIn: 96 });
    expect(html(color)).toContain('class="plan-casing"');
    expect(html(faded)).not.toContain("plan-casing");
    // Casing first, then the ink: the casing group comes before the first shape mark.
    expect(html(color).indexOf("plan-casing")).toBeLessThan(html(color).indexOf('class="shape-mark'));
    const casingPt = ((0.02 + 2 * PLAN_CASING_IN) * 72).toFixed(2).replace(/\.?0+$/, "");
    const pdf = await content(color);
    const cased = pdf.indexOf(`${casingPt} w`);
    expect(cased).toBeGreaterThan(-1);
    expect(pdf.indexOf("0.086 0.196 0.31 RG", cased)).toBeGreaterThan(cased);
    expect(await content(faded)).not.toContain(`${casingPt} w`);
  });

  it("gives each Device a white casing, on the desk and in the PDF", async () => {
    const color = planOn("color");
    const layer = renderDeviceLayerHtml({ document: color, sheetId: "B1", selectedDeviceId: null, pxPerIn: 96 });
    expect(layer).toContain("device-layer is-cased");
    expect(renderDeviceLayerHtml({ document: planOn("faded"), sheetId: "B1", selectedDeviceId: null, pxPerIn: 96 })).not.toContain("is-cased");
    // On the desk the casing is strokes laid under the glyph (figure-casing.ts), not a CSS filter that
    // redrew on every pan and zoom: one casing per glyph, before it, and none in Faded.
    expect((layer.match(/class="figure-case"/g) ?? []).length).toBe((layer.match(/class="figure-svg"/g) ?? []).length);
    expect(layer.indexOf("figure-case")).toBeLessThan(layer.indexOf("figure-svg"));
    expect(renderDeviceLayerHtml({ document: planOn("faded"), sheetId: "B1", selectedDeviceId: null, pxPerIn: 96 })).not.toContain("figure-case");
    expect(renderDeviceLayerHtml({ document: planOn("photo"), sheetId: "B1", selectedDeviceId: null, pxPerIn: 96 })).toContain("figure-case");
    // Each casing is the symbol's own shapes in white with a wider outline (print-figures.ts casingIn), so it hugs the ink.
    const plates = (pdf: string) => (pdf.match(/1 1 1 rg\n1 1 1 RG\n1 J\n1 j\n/g) ?? []).length;
    expect(plates(await content(color))).toBeGreaterThan(plates(await content(planOn("faded"))));
  });
});

describe("halos under plan labels", () => {
  it("gives SVG labels a round white stroke under the fill, 40% of the size", () => {
    expect(haloAttrs(10)).toBe('stroke="#ffffff" stroke-width="4" stroke-linejoin="round" paint-order="stroke"');
  });
});
