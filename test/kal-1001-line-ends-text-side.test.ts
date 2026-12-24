import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { headsOf, HEAD_GRID, endsOf } from "../src/document/line-ends.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { weightInOf } from "../src/document/line-weight.ts";
import { setRealSize } from "../src/shell/real-size.ts";
import { parseShape, type Shape } from "../src/document/shapes.ts";
import { findSheet } from "../src/document/sheet.ts";
import { lineStartIn, textSideOf } from "../src/document/text-size.ts";
import { defaultToolSettings, paintForTool, parseToolSettings, withToolPaint } from "../src/document/tool-settings.ts";
import { endsBodyHtml, endsPress, endsSampleSvg, resetEndsView } from "../src/shell/line-ends-card.ts";
import { nextSide } from "../src/shell/text-side.ts";
import { lineCardHtml, styleButtonsHtml, styleFactsOf } from "../src/sheet/selection-bar-style.ts";
import { textBarHtml } from "../src/sheet/text-edit-bar-html.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const job = (): PlotDocument => applyAction({ document: createProject({ name: "Ends" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
const act = (document: PlotDocument, action: unknown): PlotDocument => applyAction({ document, action: action as never });
const only = (document: PlotDocument): Shape => findSheet(document, "B1")!.shapes[0]!;
const line = (): PlotDocument => act(job(), { type: "drawLine", sheetId: "B1", a: P(4, 4), b: P(8, 4) });
const button = (dataset: Record<string, string>): HTMLElement => ({ dataset }) as unknown as HTMLElement;
const tiles = (html: string): string[] => [...html.matchAll(/data-line-end="(\w+)"/g)].map((m) => m[1]!);

beforeEach(resetEndsView);
afterEach(resetEndsView);

describe("line endings, as Survey has them (KAL-1001)", () => {
  it("offers Survey's ten, in its order", () => {
    expect(HEAD_GRID.map((head) => head.label)).toEqual(["None", "Slash", "Square", "Open arrow", "Reverse open arrow", "Circle", "Closed arrow", "Reverse closed arrow", "Diamond", "Butt"]);
  });

  it("opens on End with five, holds the one in use, and opens to all ten", () => {
    const ends = { start: "none", end: "diamond" } as const;
    expect(tiles(endsBodyHtml(ends))).toEqual(["none", "slash", "square", "vShape", "diamond"]);
    expect(endsPress(button({ lineEndsMore: "" }))).toBe("view");
    expect(tiles(endsBodyHtml(ends))).toHaveLength(15);
    expect(endsPress(button({ lineEnd: "butt" }))).toEqual({ end: "butt" });
    expect(endsPress(button({ lineEndSide: "start" }))).toBe("view");
    expect(endsPress(button({ lineEnd: "slash" }))).toEqual({ start: "slash" });
    expect(endsPress(button({}))).toBeNull();
  });

  it("shows one of Plot's older heads as the one it looks like", () => {
    expect(endsBodyHtml({ start: "none", end: "solid" })).toMatch(/is-on" data-line-end="closedArrow"/);
    expect(endsBodyHtml({ start: "none", end: null })).not.toMatch(/is-on" data-line-end=/);
    expect(endsSampleSvg({ start: "none", end: "none" }, { width: 22, height: 14, w: 1 })).not.toContain("NaN");
  });

  it("puts every head on a line at either end, keeps it in the job, and takes it off again", () => {
    for (const { value } of HEAD_GRID.slice(1)) {
      const start = line();
      const id = only(start).id;
      const done = act(start, { type: "setShapeStyle", sheetId: "B1", shapeIds: [id], style: { ends: { start: value } } });
      expect(only(done).id).toBe(id);
      expect(endsOf(only(done))).toEqual({ start: value, end: "none" });
      expect(endsOf(parseShape(JSON.parse(JSON.stringify(only(done)))) as Shape)).toEqual({ start: value, end: "none" });
      const off = act(done, { type: "setShapeStyle", sheetId: "B1", shapeIds: [id], style: { ends: { start: "none" } } });
      expect(endsOf(only(off))).toEqual({ start: "none", end: "none" });
    }
  });

  it("remembers the Line tool's ends apart from the Arrow's", () => {
    const set = parseToolSettings(JSON.parse(JSON.stringify(withToolPaint(defaultToolSettings(), "line", { ...paintForTool(defaultToolSettings(), "line"), ends: { start: "circle", end: "none" } }))));
    expect(paintForTool(set, "line").ends).toEqual({ start: "circle", end: "none" });
    expect(paintForTool(set, "arrow").ends).toBeUndefined();
  });

  it("offers Start and end on a Line and an Arrow, never on a Rectangle", () => {
    const arrow = act(job(), { type: "drawArrow", sheetId: "B1", a: P(4, 4), b: P(8, 4), heads: headsOf({ start: "slash", end: "vShape" }) });
    const box = act(job(), { type: "drawRectangle", sheetId: "B1", a: P(4, 4), b: P(8, 6) });
    const html = (doc: PlotDocument): string => styleButtonsHtml(styleFactsOf([only(doc)])!);
    expect(html(arrow)).toContain('data-sel-style="ends"');
    expect(html(line())).toContain('data-sel-style="ends"');
    expect(html(box)).not.toContain('data-sel-style="ends"');
  });
});

describe("the bar over a picked mark (KAL-1001)", () => {
  const facts = (doc: PlotDocument) => styleFactsOf([only(doc)])!;
  const pen = (stroke: unknown): PlotDocument => act(job(), { type: "drawPen", sheetId: "B1", points: [P(1, 1), P(2, 1), P(3, 2)], stroke });

  it("shows Survey's three discs on a Line and a Highlight, and one swatch on a Rectangle", () => {
    const colors = (doc: PlotDocument): string[] => [...styleButtonsHtml(facts(doc)).matchAll(/data-sel-color="(#\w+)"/g)].map((m) => m[1]!);
    expect(colors(line())).toEqual(["#ff0000", "#0000ff", "#000000"]);
    expect(colors(pen({ color: "#ffff00", blend: "multiply" }))).toEqual(["#ffff00", "#22c55e", "#f472b6"]);
    expect(colors(act(job(), { type: "drawRectangle", sheetId: "B1", a: P(4, 4), b: P(8, 6) }))).toEqual([]);
  });

  it("shows what sits behind a Text box's words, and Mixed when two boxes differ", () => {
    const text = (background: "none" | "white"): Shape => ({ ...only(line()), id: background, geom: { kind: "text", origin: P(1, 1), widthIn: 2, heightIn: 0.3, text: "Hi", background } }) as unknown as Shape;
    const chosen = (shapes: Shape[]) => /<select data-sel-background.*?<option value="(\w*)"[^>]* selected/.exec(styleButtonsHtml(styleFactsOf(shapes)!))?.[1];
    expect(chosen([text("none")])).toBe("none");
    expect(chosen([text("none"), text("white")])).toBe("");
    expect(styleButtonsHtml(facts(line()))).not.toContain("data-sel-background");
  });

  it("lets a click reach the discs and the Background list, as it does the bar's buttons", () => {
    const css = readFileSync(new URL("../src/styles/edit.css", import.meta.url), "utf8");
    const takes = [...css.matchAll(/([^{}]*)\{[^}]*pointer-events: auto;[^}]*\}/g)].map((rule) => rule[1]).join(",");
    for (const part of [".sel-bar-btn", ".set-pill", ".quick-dots", ".quick-custom"]) expect(takes).toContain(`.selection-bar ${part}`);
  });

  it("marks the width the line prints at, on 11x17 too", () => {
    setRealSize("ansiB");
    try {
      const start = line();
      const thick = act(start, { type: "setShapeStyle", sheetId: "B1", shapeIds: [only(start).id], style: { stroke: { weightIn: weightInOf(4) } } });
      expect([...lineCardHtml(facts(thick)).matchAll(/data-line-pt="(\d)" aria-pressed="true"/g)].map((m) => m[1])).toEqual(["4"]);
    } finally {
      setRealSize(undefined);
    }
  });
});

describe("Bold and the side the words keep to (KAL-1001)", () => {
  const words = (look?: unknown): PlotDocument => act(job(), { type: "drawText", sheetId: "B1", origin: P(4, 4), widthIn: 3, heightIn: 1, text: "Check", ...(look ? { look } : {}) });

  it("goes left, center, right, left", () => {
    expect([nextSide("left"), nextSide("center"), nextSide("right")]).toEqual(["center", "right", "left"]);
  });

  it("starts a line of words where its side puts it", () => {
    expect(lineStartIn("left", 4, 1, 0.1)).toBeCloseTo(0.1, 9);
    expect(lineStartIn("center", 4, 1, 0.1)).toBeCloseTo(1.5, 9);
    expect(lineStartIn("right", 4, 1, 0.1)).toBeCloseTo(2.9, 9);
  });

  it("draws a Text box and a Callout with the tool's look, and keeps both in the job", () => {
    const text = only(words({ weight: "bold", align: "right" }));
    const callout = only(act(job(), { type: "drawCallout", sheetId: "B1", tip: P(4, 8), origin: P(6, 4), text: "Check", look: { weight: "bold", align: "center" } }));
    for (const [shape, side] of [[text, "right"], [callout, "center"]] as const) {
      const back = parseShape(JSON.parse(JSON.stringify(shape))) as Shape;
      if (back.geom.kind !== "text" && back.geom.kind !== "callout") throw new Error("not words");
      expect(textSideOf(back.geom)).toBe(side);
      expect(back.geom.weight ?? "bold").not.toBe("regular");
    }
  });

  it("offers both beside a pick, and the side again while you type", () => {
    const doc = words();
    const html = styleButtonsHtml(styleFactsOf([only(doc)])!);
    expect(html).toContain('data-sel-text="bold"');
    expect(html).toMatch(/data-sel-text="align" data-side="left"/);
    const typing = textBarHtml({ kind: "text", shapeId: "a", sizePt: 9, bold: false, side: "center", color: "#000000", opacity: 1, background: null });
    expect(typing).toMatch(/data-teb="align"[^>]*data-side="center"/);
  });
});
