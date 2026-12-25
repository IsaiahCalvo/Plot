import { readFileSync } from "node:fs";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { cleanFillStyle, parseFillStyle, parseHexAlpha } from "../src/document/fill-style.ts";
import { PdfPageBuilder, writeArchDPdf } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { parseShape } from "../src/document/shapes.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { alphaKey, hexWithAlpha, parsePercent } from "../src/shell/color-popover-parts.ts";
import { popoverHtml } from "../src/shell/color-popover.ts";
import { ownsKeys } from "../src/shell/own-keys.ts";
import { isLightColor, swatchGroupHtml } from "../src/shell/swatch-picker.ts";

/**
 * UI audit 20, Isaiah's two color popover comments (2026-10-07): the swatches
 * as HeroUI's ColorSwatchPicker, and a picker with hue and opacity bars over
 * an eyedropper, hex and opacity row. Opacity is real: it saves, paints on the
 * desk and prints see-through.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

function job(): PlotDocument {
  const doc = apply(createProject({ name: "Opacity" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  return apply(doc, { type: "drawRectangle", sheetId: S, a: P(2, 2), b: P(6, 4) });
}
const rect = (doc: PlotDocument) => findSheet(doc, S)!.shapes[0]!;

describe("swatches", () => {
  it("are one radio group, the picked swatch checked and the only Tab stop", () => {
    const html = swatchGroupHtml({ label: "Drafting colors", swatches: [{ value: "#000000", label: "Black" }, { value: "#ffffff", label: "White" }], current: "#FFFFFF", attrsOf: (s) => `data-pick="${s.value}"` });
    expect(html).toContain('role="radiogroup" aria-label="Drafting colors"');
    expect(html.match(/role="radio"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-checked="true" tabindex="0" aria-label="White"/);
    expect(html).toMatch(/aria-checked="false" tabindex="-1" aria-label="Black"/);
    // The check reads dark on white and light on black.
    expect(isLightColor("#ffffff")).toBe(true);
    expect(isLightColor("#e4e4e4")).toBe(true);
    expect(isLightColor("#1e6fd9")).toBe(false);
    expect(html).toMatch(/class="sw is-light"[^>]*aria-label="White"/);
  });

  it("with nothing picked, the first swatch takes Tab", () => {
    const html = swatchGroupHtml({ label: "Color", swatches: [{ value: "#000000", label: "Black" }, { value: "#d32f2f", label: "Red" }], current: null, attrsOf: () => "" });
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toMatch(/tabindex="0" aria-label="Black"/);
  });

  it("keep their keys from the desk's nudge", () => {
    const inside = (selector: string) => ({ closest: (s: string) => (s.split(", ").includes(selector) ? {} : null) });
    expect(ownsKeys(inside('[role="radiogroup"]'))).toBe(true);
    expect(ownsKeys(inside('[role="slider"]'))).toBe(true);
    expect(ownsKeys(inside(".fs-pop"))).toBe(true);
    expect(ownsKeys({ closest: () => null })).toBe(false);
  });
});

describe("the popover's look (Isaiah, live v118: one row, evenly aligned, less bulky)", () => {
  const css = readFileSync("src/styles/color-picker.css", "utf8");
  const rule = (selector: string) => {
    const at = css.indexOf(`\n${selector} {`);
    return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
  };
  it("keeps the eyedropper, hex and opacity on one row, 24 px high", () => {
    // Survey's foot (CompactColorPicker.jsx): one box, 24 px high, with a line between its parts (KAL-1001).
    expect(rule(".cp-row")).toMatch(/display: flex;[\s\S]*height: 24px;/);
    expect(rule(".cp-row")).not.toContain("wrap");
    expect(rule(".fs-color-pop .cp-fields")).toMatch(/height: 24px;[\s\S]*border: 1px solid var\(--edge\);/);
    expect(rule(".fs-color-pop .cp-dropper")).toMatch(/flex: 0 0 22px;[\s\S]*height: 100%;[\s\S]*margin: 0;/);
    expect(rule(".fs-color-pop .cp-field")).toMatch(/height: 100%;[\s\S]*margin: 0;/);
    // base.css gives every input a top margin and padding: the fields take both off.
    expect(rule(".fs-color-pop .cp-field input")).toMatch(/margin: 0;[\s\S]*padding: 0;[\s\S]*border: 0;/);
    expect(rule(".fs-color-pop .cp-hex")).toContain("flex: 1 1 auto;");
    expect(rule(".fs-color-pop .cp-pct")).toContain("flex: 0 0 45px;");
  });
  it("is Survey's compact card: 210 px, 20 px swatches 4 px apart, slim bars", () => {
    expect(rule(".fs-pop.fs-color-pop")).toContain("width: 210px;");
    expect(rule(".fs-color-pop .sw-group")).toContain("--sw-size: 20px;");
    // 8 x 20 and 7 x 4 are 188, the card's 210 less 11 a side: the last column is never cut off (KAL-972).
    expect(rule(".fs-color-pop .sw-group")).toContain("\n  gap: 4px;");
    expect(css).toMatch(/\.fs-color-pop \.cp-card \{\s*display: flex;[^}]*padding: 11px;/);
    expect(rule(".cp-alpha")).toContain("height: 10px;");
    expect(rule(".fs-color-pop .fs-picker::part(hue)")).toContain("flex: 0 0 10px;");
  });
  it("draws rounded-square swatches, HeroUI's square variant (Isaiah, 2026-10-07)", () => {
    const swatch = readFileSync("src/styles/swatch.css", "utf8");
    const sw = swatch.slice(swatch.indexOf(".sw {"), swatch.indexOf("}", swatch.indexOf(".sw {")));
    expect(sw).toContain("border-radius: var(--r-small);");
    expect(sw).not.toContain("50%");
  });
  it("puts the # and % inside their fields", () => {
    const html = popoverHtml({ label: "Fill color", value: "#1e6fd9", opacity: 0.5 }, []);
    expect(html).toMatch(/<div class="cp-fields">(<button[^>]*data-cp-dropper[\s\S]*?<\/button>)?<label class="cp-field cp-hex fs-hex"><span aria-hidden="true">#<\/span><input/);
    expect(html).toMatch(/<label class="cp-field cp-pct"><input[^>]*\/><span aria-hidden="true">%<\/span><\/label><\/div><\/div>/);
  });
});

describe("the picker's fields", () => {
  it("reads a hex with 3, 6 or 8 digits, with or without #", () => {
    expect(parseHexAlpha("abc")).toEqual({ hex: "#aabbcc", opacity: null });
    expect(parseHexAlpha("#1E6FD9")).toEqual({ hex: "#1e6fd9", opacity: null });
    expect(parseHexAlpha("1e6fd980")).toEqual({ hex: "#1e6fd9", opacity: 0.5 });
    expect(parseHexAlpha("zz12")).toBeNull();
    expect(hexWithAlpha("#1e6fd9", 0.5)).toBe("#1e6fd980");
    expect(hexWithAlpha("#1e6fd9", 1)).toBe("#1e6fd9");
  });

  it("reads an opacity from 0 to 100, and the bar's keys step it", () => {
    expect(parsePercent("50")).toBe(0.5);
    expect(parsePercent(" 7 %")).toBe(0.07);
    expect(parsePercent("101")).toBeNull();
    expect(parsePercent("-1")).toBeNull();
    expect(parsePercent("abc")).toBeNull();
    expect(alphaKey("ArrowLeft", 0.5, false)).toBe(0.49);
    expect(alphaKey("ArrowRight", 0.95, true)).toBe(1);
    expect(alphaKey("Home", 0.5, false)).toBe(0);
    expect(alphaKey("a", 0.5, false)).toBeNull();
  });

  it("shows the opacity bar and field only where opacity applies", () => {
    expect(popoverHtml({ label: "Fill color", value: "#1e6fd9", opacity: 0.4 }, [])).toContain('aria-valuenow="40"');
    expect(popoverHtml({ label: "Fill color", value: "#1e6fd9", opacity: 0.4 }, [])).toContain('data-cp-opacity aria-label="Opacity in percent" value="40"');
    expect(popoverHtml({ label: "Color", value: "#1e6fd9" }, [])).not.toContain("cp-alpha");
  });
});

describe("opacity", () => {
  it("saves on a fill and an outline in one step each, and an old save reads opaque", () => {
    let doc = job();
    const id = rect(doc).id;
    doc = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [id], style: { fill: { kind: "solid", color: "#1e6fd9", opacity: 0.5 } } });
    expect(rect(doc).fill).toEqual({ kind: "solid", color: "#1e6fd9", opacity: 0.5 });
    // A later color keeps the opacity; 100 percent drops the field.
    expect(cleanFillStyle({ color: "#d32f2f" }, rect(doc).fill)).toEqual({ kind: "solid", color: "#d32f2f", opacity: 0.5 });
    expect(cleanFillStyle({ opacity: 1 }, rect(doc).fill)).toEqual({ kind: "solid", color: "#1e6fd9" });
    doc = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [id], style: { stroke: { color: "#d32f2f", opacity: 0.4 } } });
    expect(rect(doc).stroke).toMatchObject({ color: "#d32f2f", opacity: 0.4 });
    expect(() => apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [id], style: { fill: { opacity: 2 } } })).toThrow(/0 to 100 percent/);
    expect(parseFillStyle({ kind: "solid", color: "#1e6fd9" })).toEqual({ kind: "solid", color: "#1e6fd9" });
    expect(parseShape({ ...rect(doc) }).stroke.opacity).toBe(0.4);
  });

  it("paints see-through on the desk and prints see-through on the PDF", async () => {
    let doc = job();
    const id = rect(doc).id;
    doc = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [id], style: { fill: { kind: "solid", color: "#1e6fd9", opacity: 0.5 }, stroke: { color: "#d32f2f", opacity: 0.4 } } });
    const svg = svgForShape(rect(doc), 96, false);
    expect(svg).toContain('opacity="0.5"');
    expect(svg).toContain('stroke-opacity="0.4"');
    const page = new PdfPageBuilder();
    drawShapes(page, findSheet(doc, S)!);
    const content = page.build();
    expect(content.operators).toContain("/GA500 gs");
    expect(content.operators).toContain("/SA400 gs");
    const bytes = await writeArchDPdf([content]);
    const pdf = await PDFDocument.load(bytes);
    const states = pdf.getPage(0).node.Resources()!.lookup(PDFName.of("ExtGState"), PDFDict);
    expect(String(states.lookup(PDFName.of("GA500")))).toContain("/ca 0.5");
    expect(String(states.lookup(PDFName.of("SA400")))).toContain("/CA 0.4");
  });
});
