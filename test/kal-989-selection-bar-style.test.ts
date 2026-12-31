import { describe, expect, it } from "vitest";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import { canvasPt } from "../src/document/paper-tokens.ts";
import { selectionBarButtons, selectionBarHtml, type SelectionBarFacts } from "../src/sheet/selection-bar-html.ts";
import { fillCardHtml, lineCardHtml, stepTextSize, styleFactsOf } from "../src/sheet/selection-bar-style.ts";

const box = (id: string, color = "#FF0000", weightIn = 2 / 72): Shape =>
  ({ id, layerId: "shapes", stroke: defaultStroke({ color, weightIn }), geom: { kind: "rectangle", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 1 } } }) as unknown as Shape;
const words = (id: string): Shape =>
  ({ id, layerId: "shapes", stroke: defaultStroke({}), geom: { kind: "text", origin: { xIn: 0, yIn: 0 }, widthIn: 1, heightIn: 1, text: "Hi", sizePt: canvasPt(8), weight: "regular" } }) as unknown as Shape;
const one: SelectionBarFacts = { count: 1, devices: 0, oneName: "Rectangle", canMoveSheet: false, hasClosets: false, onPlan: true };

/** Survey's quick bar (SelectionQuickBar.jsx): color, line, fill, words, then the actions, Expand menu and More. */
describe("the selection bar holds what Survey's does (KAL-989)", () => {
  it("reads one look for picks that agree and Mixed for picks that differ", () => {
    const same = styleFactsOf([box("a"), box("b")])!;
    expect(same).toMatchObject({ ids: ["a", "b"], color: "#ff0000", line: { dash: "solid" }, fill: { color: "none" } });
    const mixed = styleFactsOf([box("a"), box("b", "#00ff00", 0.05)])!;
    expect(mixed.color).toBeNull();
    expect(mixed.line?.weightIn).toBeNull();
    expect(styleFactsOf([])).toBeNull();
  });

  it("gives words their size and bold, and a line only while their box has a border", () => {
    const text = styleFactsOf([words("t")])!;
    expect(text.line).toMatchObject({ canCloud: true });
    const bare = words("t");
    expect(styleFactsOf([{ ...bare, geom: { ...bare.geom, background: "none" } } as Shape])!.line).toBeUndefined();
    expect(text.text?.bold).toBe(false);
  });

  it("offers Survey's six widths and four opacities, with the pick's own marked", () => {
    const html = lineCardHtml(styleFactsOf([box("a")])!);
    expect([...html.matchAll(/data-line-pt="(\d)"/g)].map((m) => Number(m[1]))).toEqual([1, 2, 3, 4, 6, 8]);
    expect([...html.matchAll(/data-line-opacity="(\d+)"/g)].map((m) => Number(m[1]))).toEqual([25, 50, 75, 100]);
    expect(html).toMatch(/is-on" data-line-pt="2"/);
    expect(html).toMatch(/is-on" data-line-opacity="100"/);
    expect(html).toMatch(/is-on" data-line-dash="solid"/);
    expect(fillCardHtml(styleFactsOf([box("a")])!)).toMatch(/is-none is-on" data-fill-pick="none"/);
  });

  it("ends the Fill card with the color picker, and shows a fill of his own there (KAL-1076)", () => {
    const own = fillCardHtml({ ...styleFactsOf([box("a")])!, fill: { ids: ["a"], color: "#123456" } });
    expect(own).toMatch(/quick-custom is-on[^>]*data-fill-any aria-pressed="true"[^>]*--swatch:#123456/);
    expect(fillCardHtml(styleFactsOf([box("a")])!)).toMatch(/quick-custom" data-fill-any aria-pressed="false"/);
  });

  it("steps words up and down the size list and stops at its ends", () => {
    expect(stepTextSize(canvasPt(8), 1)).toBeCloseTo(canvasPt(9.96), 2);
    expect(stepTextSize(canvasPt(8), -1)).toBeCloseTo(canvasPt(6.29), 2);
    expect(stepTextSize(canvasPt(24), 1)).toBeNull();
    expect(stepTextSize(canvasPt(4.5), -1)).toBeNull();
  });

  it("ends with Expand menu and More, and a read-only job gets no look to change", () => {
    expect(selectionBarButtons({ ...one, expand: true }).map((b) => b.id)).toEqual(["duplicate", "delete", "expand", "more"]);
    expect(selectionBarHtml({ ...one, style: "<i data-look></i>" })).toContain("data-look");
    expect(selectionBarHtml({ ...one, readOnly: true, style: "<i data-look></i>" })).not.toContain("data-look");
  });
});
