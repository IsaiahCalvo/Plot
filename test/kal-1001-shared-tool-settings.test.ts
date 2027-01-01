import { afterEach, describe, expect, it, vi } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { CALLOUT_HEADS } from "../src/document/callout-head.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { ERASE_SIZES_PT, sliderAtPt, sliderPtAt } from "../src/document/line-weight.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { calligraphyFactor, OFFERED_PEN_TYPES, penTypeOf, penWidths, proPressureFactor, proSpeedFactor } from "../src/document/pen-type.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { parseShape, type Shape } from "../src/document/shapes.ts";
import { defaultToolSettings, paintForTool, parseToolSettings, withToolPaint, type PaintTool, type ToolPaint } from "../src/document/tool-settings.ts";
import { CALLOUT_WORDS_INK, wordsInk } from "../src/document/word-marks.ts";
import { resetChromeState } from "../src/shell/chrome-state.ts";
import { renderCommandStackHtml } from "../src/shell/command-bar.ts";
import { eraseSizePillHtml } from "../src/shell/line-card.ts";
import { penBodyHtml } from "../src/shell/pen-type-card.ts";
import { showWordsRow, styleRowHtml } from "../src/shell/style-row.ts";
import { styleButtonsHtml, styleFactsOf } from "../src/sheet/selection-bar-style.ts";

vi.mock("../src/sheet/pdfjs.ts", () => ({}));

/** KAL-1001: the settings Survey's shared tools have and Plot's did not. */
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: unknown[]): PlotDocument => actions.reduce<PlotDocument>((document, action) => applyAction({ document, action: action as Action }), doc);
const job = (...actions: unknown[]): PlotDocument => apply(createProject({ name: "Tools" }), { type: "createSheet", section: "B", buildingFloor: 1 }, ...actions);
const first = (doc: PlotDocument): Shape => findSheet(doc, S)!.shapes[0]!;
const style = (doc: PlotDocument, edit: object): PlotDocument => apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [first(doc).id], style: edit });
const reread = (shape: Shape): Shape => parseShape(JSON.parse(JSON.stringify(shape))) as Shape;
const ops = (doc: PlotDocument): string => {
  const page = new PdfPageBuilder();
  drawShapes(page, findSheet(doc, S)!, "all");
  return page.build().operators;
};
const kept = (tool: PaintTool, more: Partial<ToolPaint>): ToolPaint =>
  paintForTool(parseToolSettings(JSON.parse(JSON.stringify(withToolPaint(defaultToolSettings(), tool, { ...paintForTool(defaultToolSettings(), tool), ...more })))), tool);

const words = { type: "drawText", sheetId: S, origin: P(4, 4), widthIn: 4, text: "Move this door" };
const callout = { type: "drawCallout", sheetId: S, tip: P(1, 9), origin: P(4, 7), widthIn: 3, text: "New wall here" };
const wave = Array.from({ length: 30 }, (_, i) => P(4 + i * 0.1, 5 + Math.sin(i / 4)));
const pen = { type: "drawPen", sheetId: S, points: wave };
const line = { type: "drawPolyline", sheetId: S, points: [P(2, 2), P(4, 5), P(7, 3)] };

afterEach(() => {
  showWordsRow(false);
  resetChromeState();
});

describe("the Pen's three types", () => {
  it("run at Survey's widths", () => {
    expect([0, 0.05, 0.13, 0.27, 1].map(proPressureFactor)).toEqual([0.5, 0.5, 0.75, 1, 1]);
    expect([0, 0.25, 3.5, 9].map(proSpeedFactor)).toEqual([1, 1, 0.5, 0.5]);
    expect([0, 45, 90, 135, 180, 270].map(calligraphyFactor)).toEqual([0.5, 1.2, 1.75, 0.75, 0.5, 0.5]);
    expect(penWidths(wave, "basic", 0.05)).toBeNull();
    expect(penWidths(wave, "calligraphy", 0.05)).toHaveLength(wave.length);
  });

  it("change on a stroke you picked, stay in the job, print as a filled shape, and go back", () => {
    const plain = job(pen);
    expect(penTypeOf(first(plain))).toBe("basic");
    for (const type of ["pro", "calligraphy"] as const) {
      const doc = style(plain, { pen: type });
      expect(first(doc).id).toBe(first(plain).id);
      expect(penTypeOf(reread(first(doc)))).toBe(type);
      expect(reread(first(doc))).toEqual(first(doc));
      expect(ops(doc)).not.toBe(ops(plain));
      expect(pageDxf(doc, S).text).toContain("HATCH");
      expect(first(style(doc, { pen: "basic" })).geom).toEqual(first(plain).geom);
    }
    expect(() => style(job(line), { pen: "pro" })).toThrow("Only a Pen or Highlighter stroke");
  });

  it("drops widths that do not fit the line, rather than draw them wrong", () => {
    const odd = JSON.parse(JSON.stringify(first(style(job(pen), { pen: "pro" }))));
    odd.geom.widths = [1, 2];
    expect(penTypeOf(parseShape(odd) as Shape)).toBe("basic");
  });

  it("are Basic and Pressure, kept with the Pen and the Highlighter, and shown first on their rows (KAL-1064)", () => {
    expect(OFFERED_PEN_TYPES.map((type) => type.label)).toEqual(["Basic", "Pressure"]);
    expect(kept("pen", { pen: "pro" }).pen).toBe("pro");
    expect(kept("highlighter", { pen: "pro" }).pen).toBe("pro");
    // Calligraphy is no longer offered: a tool that had it goes back to Basic.
    expect(kept("pen", { pen: "calligraphy" }).pen).toBeUndefined();
    const card = penBodyHtml("pro");
    expect(card.match(/data-line-pen="[^"]+"/g)).toEqual(['data-line-pen="basic"', 'data-line-pen="pro"']);
    expect(card).not.toContain("<svg");
    expect(kept("pen", { pen: "crayon" as never }).pen).toBeUndefined();
    expect(styleRowHtml("line")).not.toContain('data-line-open="pen"');
    expect(styleRowHtml("highlighter")).toContain('data-line-open="pen"');
  });
});

describe("a Callout's arrowhead", () => {
  it("is one of Survey's six, in its order", () => {
    expect(CALLOUT_HEADS.map((head) => head.label)).toEqual(["None", "Filled", "Open", "Circle", "Square", "Bar"]);
  });

  it("changes on the page, in print and in the job, and Filled is stored as it always was", () => {
    const plain = job(callout);
    const seen = new Set([ops(plain)]);
    for (const { value } of CALLOUT_HEADS.filter((head) => head.value !== "solid")) {
      const doc = style(plain, { head: value });
      expect(reread(first(doc)).geom).toMatchObject({ head: value });
      seen.add(ops(doc));
      expect(first(style(doc, { head: "solid" }))).toEqual(first(plain));
    }
    expect(seen.size).toBe(CALLOUT_HEADS.length);
    expect(first(plain).geom).not.toHaveProperty("head");
    expect(() => style(job(words), { head: "circle" })).toThrow("Only a Callout");
  });
});

describe("the words of a Text box and a Callout", () => {
  it("take italic, underline, strikethrough and a color, and print them", () => {
    for (const action of [words, callout]) {
      const plain = job(action);
      const doc = style(plain, { text: { italic: true, underline: true, strike: true, ink: "#1E6FD9" } });
      expect(reread(first(doc)).geom).toMatchObject({ italic: true, underline: true, strike: true, ink: "#1e6fd9" });
      expect(first(doc).stroke.color).toBe(first(plain).stroke.color);
      expect(ops(doc)).not.toBe(ops(plain));
      const dxf = pageDxf(doc, S).text;
      for (const code of ["|i1|", "\\L", "\\K"]) expect(dxf).toContain(code);
      const off = style(doc, { text: { italic: false, underline: false, strike: false, ink: null } });
      expect(first(off).geom).toEqual(first(plain).geom);
    }
  });

  it("keep the colors they had before: the outline's in a Text box, navy in a Callout", () => {
    const text = first(job(words));
    expect(wordsInk(text as never)).toBe(text.stroke.color);
    expect(wordsInk(first(job(callout)) as never)).toBe(CALLOUT_WORDS_INK);
  });

  it("with no border, follow the one color you pick next", () => {
    const doc = style(job({ ...words, background: "none" }), { text: { ink: "#1e6fd9" } });
    const next = first(style(doc, { stroke: { color: "#cc0000" } }));
    expect(wordsInk(next as never)).toBe("#cc0000");
  });

  it("have their own row, behind Aa, with Survey's order", () => {
    expect(styleRowHtml("callout")).toMatch(/data-words-row aria-pressed="false"/);
    showWordsRow(true);
    const html = styleRowHtml("callout");
    const at = ["data-fs-ink", 'aria-label="Text size"', "data-fs-weight", 'data-fs-mark="italic"', 'data-fs-mark="underline"', 'data-fs-mark="strike"', 'data-text-align="row"', "data-words-row"].map((part) => html.indexOf(part));
    expect(at.every((n) => n > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(styleRowHtml("rectangle")).not.toContain("data-words-row");
  });

  it("are kept with the tool", () => {
    expect(kept("text", { italic: true, underline: true, ink: "#1e6fd9" })).toMatchObject({ italic: true, underline: true, ink: "#1e6fd9" });
    expect(kept("callout", { head: "circle" }).head).toBe("circle");
  });
});

describe("the Polyline's Curve switch", () => {
  it("bends a line through its own corners and straightens it again", () => {
    const plain = job(line);
    const bent = style(plain, { curve: true });
    expect(first(bent).id).toBe(first(plain).id);
    expect(first(bent).geom).toMatchObject({ kind: "curve", spline: true });
    const back = first(style(bent, { curve: false })).geom;
    expect(back.kind === "polyline" && back.points).toEqual(line.points);
    expect(() => style(job({ ...line, points: line.points.slice(0, 2) }), { curve: true })).toThrow("three or more points");
  });

  it("is on the tool's row and beside a line you picked", () => {
    expect(styleRowHtml("polyline")).toMatch(/role="switch"[^>]*data-fs-curve/);
    expect(styleRowHtml("polygon")).not.toContain("data-fs-curve");
    expect(kept("polyline", { curve: true }).curve).toBe(true);
    const bar = (doc: PlotDocument): string => styleButtonsHtml(styleFactsOf([first(doc)])!);
    expect(bar(job(line))).toContain("data-fs-curve");
    expect(bar(job(pen))).not.toContain("data-fs-curve");
  });
});

describe("beside a mark you picked", () => {
  const bar = (doc: PlotDocument): string => styleButtonsHtml(styleFactsOf([first(doc)])!);

  it("a Pen stroke has its type, and a Callout its arrowhead and text color", () => {
    expect(bar(job(pen))).toContain('data-sel-style="pen"');
    expect(bar(job(callout))).toContain('data-sel-style="head"');
    expect(bar(job(callout))).toContain('aria-label="Text color"');
    expect(bar(job(words))).not.toContain('data-sel-style="head"');
  });
});

describe("the Eraser's size", () => {
  it("has Survey's eleven sizes on the slider and as dots", () => {
    expect(ERASE_SIZES_PT).toEqual([1, 4, 8, 12, 16, 24, 32, 48, 64, 80, 100]);
    for (const pt of ERASE_SIZES_PT) expect(sliderPtAt(sliderAtPt(pt, ERASE_SIZES_PT), ERASE_SIZES_PT, true)).toBe(pt);
    expect(eraseSizePillHtml(48)).toContain("48 pt");
    expect(renderCommandStackHtml({ tool: "erase" })).toContain('data-line-open="size"');
  });
});
