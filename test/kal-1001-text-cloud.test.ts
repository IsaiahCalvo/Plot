import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { bumpLevel } from "../src/document/cloud-bump.ts";
import { cloudBorderPaths, cloudFillPath, drawsCloud, takesCloudStyle } from "../src/document/cloud-border.ts";
import { fillRing } from "../src/document/fill-style.ts";
import { cloudDelta } from "../src/document/cloud-delta.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { parseShape, type Shape } from "../src/document/shapes.ts";
import { styleKeyOf } from "../src/shell/style-swatch.ts";
import { styleFactsOf } from "../src/sheet/selection-bar-style.ts";
import { renderShapeLayerHtml, renderTextLayerHtml } from "../src/sheet/draw-ui.ts";

/** KAL-1001, P-1: a Text box and a Callout take a cloud for a border, as Survey's do. */
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const shapes = (doc: PlotDocument): readonly Shape[] => findSheet(doc, S)!.shapes;
const words = (more: object = {}): Action => ({ type: "drawText", sheetId: S, origin: P(4, 4), widthIn: 4, text: "Move this door", ...more }) as Action;
const callout = (more: object = {}): Action => ({ type: "drawCallout", sheetId: S, tip: P(1, 9), origin: P(4, 7), widthIn: 3, text: "New wall here", ...more }) as Action;
const job = (...actions: Action[]): PlotDocument => apply(createProject({ name: "Clouds" }), { type: "createSheet", section: "B", buildingFloor: 1 }, ...actions);
const textLayer = (doc: PlotDocument): string => renderTextLayerHtml({ sheet: findSheet(doc, S)!, selection: { kind: "none" } as never, pxPerIn: 96 });
const shapeLayer = (doc: PlotDocument): string => renderShapeLayerHtml({ sheet: findSheet(doc, S)!, selection: { kind: "none" } as never, pxPerIn: 96 } as never);
const ops = (doc: PlotDocument, part: "all" | "strokes" | "text" = "all"): string => {
  const page = new PdfPageBuilder();
  drawShapes(page, findSheet(doc, S)!, part);
  return page.build().operators;
};
const curves = (text: string): number => [...text.matchAll(/\sc(?=\s)/g)].length;
const cubics = (shape: Shape): number => cloudBorderPaths(shape).reduce((sum, sub) => sum + sub.segments.length, 0);

describe("a cloud round words", () => {
  it("is drawn by both tools, at bump 2, on the box's own frame", () => {
    const doc = job(words({ border: "cloud" }), callout({ border: "cloud" }), words());
    const [text, note, plain] = shapes(doc);
    for (const shape of [text!, note!]) {
      expect(drawsCloud(shape)).toBe(true);
      expect(styleKeyOf(shape)).toBe("cloud");
      expect(bumpLevel(shape.stroke)).toBe(2);
      expect(cloudBorderPaths(shape).length).toBeGreaterThan(8);
    }
    expect(drawsCloud(plain!)).toBe(false);
    expect(takesCloudStyle(plain!)).toBe(true);
    // The leader's tip is far from the box: no bump goes near it.
    expect(Math.max(...cloudBorderPaths(note!).map((sub) => sub.start.yIn))).toBeLessThan(8.5);
    expect(parseShape(JSON.parse(JSON.stringify(text))).border).toBe("cloud");
  });

  it("keeps the white of a plain box inside its border, so the border is as wide on the desk as it prints (KAL-1016)", () => {
    const doc = job(callout());
    const html = textLayer(doc);
    const kept = Number(/background:linear-gradient\(var\(--paper\),var\(--paper\)\) center\/calc\(100% - ([\d.]+)px\)/.exec(html)?.[1]);
    const widthPx = shapes(doc)[0]!.stroke.weightIn * 96;
    // Half the border is inside the box, on each side: the white covers no more than a sliver of it.
    expect(kept).toBeGreaterThan(widthPx * 0.8);
    expect(kept).toBeLessThan(widthPx);
    expect(textLayer(job(callout({ border: "cloud" })))).not.toContain("linear-gradient");
  });

  it("goes on and off a picked box, and the words stay where they were", () => {
    const before = job(words(), callout());
    const ids = shapes(before).map((shape) => shape.id);
    const on = apply(before, { type: "setShapeStyle", sheetId: S, shapeIds: ids, style: { border: "cloud" } } as Action);
    expect(shapes(on).every(drawsCloud)).toBe(true);
    expect(shapes(on).map((shape) => shape.geom)).toEqual(shapes(before).map((shape) => shape.geom));
    const off = apply(on, { type: "setShapeStyle", sheetId: S, shapeIds: ids, style: { border: "line", stroke: { dash: [] } } } as Action);
    expect(shapes(off).some(drawsCloud)).toBe(false);
  });

  it("gives words with no border one to draw, and None takes the cloud away", () => {
    const doc = job(words({ background: "none" }), words({ background: "white" }));
    const ids = shapes(doc).map((shape) => shape.id);
    const on = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: ids, style: { border: "cloud" } } as Action);
    expect(shapes(on).map((shape) => (shape.geom as { background?: string }).background)).toEqual(["outline", "border"]);
    const none = apply(on, { type: "setTextBackground", sheetId: S, shapeIds: ids, background: "none" } as Action);
    expect(shapes(none).some(drawsCloud)).toBe(false);
    expect(textLayer(none)).not.toContain("words-cloud");
  });

  it("marks no revision, so it has no triangle", () => {
    const doc = job({ type: "drawText", sheetId: S, origin: P(4, 4), widthIn: 4, text: "Note", border: "cloud" });
    expect(shapes(doc)[0]).not.toHaveProperty("revision");
    expect(cloudDelta({ ...shapes(doc)[0]!, revision: "1" })).toBeNull();
  });

  it("is not offered for a Stamp or for words lifted off a page", () => {
    const [text] = shapes(job(words()));
    expect(takesCloudStyle({ ...text!, stamp: true } as unknown as Shape)).toBe(false);
    expect(takesCloudStyle({ ...text!, geom: { ...text!.geom, face: "bold" } } as Shape)).toBe(false);
  });

  it("the bar shows a line only for words with a border", () => {
    const [box, bare] = shapes(job(words(), words({ background: "none" })));
    expect(styleFactsOf([box!])?.line?.canCloud).toBe(true);
    expect(styleFactsOf([bare!])?.line).toBeUndefined();
  });
});

describe("a clouded box on the desk and on paper", () => {
  it("is drawn once on the desk, with its words, and not as a square", () => {
    const doc = job(words({ border: "cloud" }), callout({ border: "cloud" }));
    const text = textLayer(doc);
    expect(text.match(/class="words-cloud"/g)).toHaveLength(2);
    expect(text.match(/class="words-cloud-fill"/g)).toHaveLength(2);
    // Under the words: the leader and the box he clicks. No second border.
    expect(shapeLayer(doc)).not.toMatch(/<rect fill="none" stroke="#/);
    expect(textLayer(job(words({ border: "cloud", background: "outline" })))).not.toContain("words-cloud-fill");
  });

  it("prints the same bumps once, with the words, over the Devices", () => {
    const doc = job(words({ border: "cloud" }));
    const [shape] = shapes(doc);
    // One run of bumps for the white, one for the line.
    const own = curves(ops(doc, "text"));
    expect(own - curves(ops(job(words()), "text"))).toBe(cubics(shape!) * 2);
    expect(curves(ops(doc, "strokes"))).toBe(curves(ops(job(words()), "strokes")));
    const clear = job(words({ border: "cloud", background: "outline" }));
    expect(curves(ops(clear, "text")) - curves(ops(job(words()), "text"))).toBe(cubics(shapes(clear)[0]!));
  });

  it("keeps a Callout's leader and arrowhead straight under it", () => {
    const strokes = ops(job(callout({ border: "cloud" })), "strokes");
    const plain = ops(job(callout()), "strokes");
    expect(curves(strokes)).toBe(curves(plain));
    // The plain one draws its square too: four corners' worth of lines more.
    expect([...plain.matchAll(/\sl(?=\s)/g)].length - [...strokes.matchAll(/\sl(?=\s)/g)].length).toBe(3);
  });

  it("closes the white round every bump", () => {
    const [shape] = shapes(job(words({ border: "cloud" })));
    const run = cloudFillPath(shape!)!;
    expect(run.segments.filter((seg) => seg.kind === "C")).toHaveLength(cubics(shape!));
  });

  it("goes to DXF as bumps, turned with its box", () => {
    const flat = job(words({ border: "cloud" }));
    const text = pageDxf(flat, S).text;
    const lines = (dxf: string): number => dxf.split("LWPOLYLINE").length;
    expect(lines(text)).toBeGreaterThan(lines(pageDxf(job(words()), S).text) + 8);
    const turned = apply(flat, { type: "rotateShape", sheetId: S, shapeId: shapes(flat)[0]!.id, deg: 90 });
    expect(lines(pageDxf(turned, S).text)).toBe(lines(text));
    expect(pageDxf(turned, S).text).not.toBe(text);
  });

  it("stops a Fill's color at the bumps, as Survey's does", () => {
    const at = { a: { xIn: 2, yIn: 2 }, b: { xIn: 8, yIn: 6 } };
    const doc = applyAction({ document: job(), action: { type: "drawRectangle", sheetId: S, ...at, border: "cloud", fillStyle: { kind: "solid", color: "#ffe08a" } } as never });
    const shape = findSheet(doc, S)!.shapes!.at(-1)!;
    const ring = fillRing(shape)!;
    const bumps = cloudBorderPaths(shape).flatMap((sub) => sub.segments.map((seg) => seg.to));
    // Past the plain box on every side, and never past the drawn bumps.
    expect(Math.min(...ring.map((p) => p.xIn))).toBeLessThan(at.a.xIn - 0.05);
    expect(Math.max(...ring.map((p) => p.yIn))).toBeGreaterThan(at.b.yIn + 0.05);
    expect(Math.min(...ring.map((p) => p.xIn))).toBeCloseTo(Math.min(...bumps.map((p) => p.xIn)), 1);
  });

  it("keeps every setting of the Text tool on its row", () => {
    const css = readFileSync(new URL("../src/styles/line-card.css", import.meta.url), "utf8");
    const rule = css.match(/\.command-stack \.style-row \{([^}]*)\}/)![1]!;
    expect(rule).toMatch(/flex: none/);
    expect(rule).toMatch(/flex-wrap: wrap/);
    expect(rule).toMatch(/max-width: max\(100%, var\(--row-room, 100%\)\)/);
  });
});
