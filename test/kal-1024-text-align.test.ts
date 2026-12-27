import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { parseShape, type CalloutGeom, type Shape, type TextGeom } from "../src/document/shapes.ts";
import { findSheet } from "../src/document/sheet.ts";
import { textInkBoxes } from "../src/document/text-ink.ts";
import { linesTopIn, sizedTextGeom, textRowOf, textSideOf } from "../src/document/text-size.ts";
import { textHugsWords } from "../src/document/print-text.ts";
import { defaultToolSettings, newTextRow, paintForTool, parseToolSettings, withToolPaint } from "../src/document/tool-settings.ts";
import { textAlignButtonHtml, textAlignFacts, textAlignGridHtml } from "../src/shell/text-align-card.ts";
import { describeStyleEdit } from "../src/shell/fill-style-bind.ts";
import { styleButtonsHtml, styleFactsOf } from "../src/sheet/selection-bar-style.ts";
import { renderTextLayerHtml } from "../src/sheet/draw-ui.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const act = (document: PlotDocument, action: unknown): PlotDocument => applyAction({ document, action: action as never });
const job = (): PlotDocument => act(createProject({ name: "Align" }), { type: "createSheet", section: "B", buildingFloor: 1 });
const shapes = (document: PlotDocument): readonly Shape[] => findSheet(document, "B1")!.shapes;
const text = (over: Partial<TextGeom> = {}): TextGeom => ({ kind: "text", origin: P(4, 4), widthIn: 3, heightIn: 2, text: "Fire door", sizePt: 9, align: "left", weight: "regular", ...over });
const callout = (over: Partial<CalloutGeom> = {}): CalloutGeom => ({ ...text(), kind: "callout", tip: P(1, 1), ...over }) as CalloutGeom;
const withText = (): PlotDocument => act(job(), { type: "drawText", sheetId: "B1", origin: P(4, 4), widthIn: 3, heightIn: 2, text: "Fire door", look: { align: "left" } });
const cells = (html: string) => [...html.matchAll(/<button[^>]*data-text-align-cell="([\w-]+)"[^>]*>/g)].map((m) => ({ id: m[1]!, on: m[0].includes('aria-checked="true"'), off: m[0].includes('aria-disabled="true"') }));

describe("where the words sit up and down (KAL-1024)", () => {
  it("draws a job saved before this where it was", () => {
    expect(textRowOf(text())).toBe("top");
    expect(textRowOf(text({ align: "right" }))).toBe("top");
    expect(textRowOf(text({ align: "center" }))).toBe("middle");
    expect(textRowOf(callout({ align: "center" }))).toBe("top");
  });

  it("keeps the picked row through the file, and drops one it does not know", () => {
    const shape = shapes(withText())[0]!;
    const back = (valign: unknown) => parseShape(JSON.parse(JSON.stringify({ ...shape, geom: { ...shape.geom, valign } })))!.geom as TextGeom;
    expect(back("bottom").valign).toBe("bottom");
    expect(back("sideways").valign).toBeUndefined();
  });

  it("leaves even gaps, and one place for a box that hugs its words", () => {
    expect(linesTopIn("top", 2, 0.5, 0.04)).toBeCloseTo(0.04, 9);
    expect(linesTopIn("middle", 2, 0.5, 0.04)).toBeCloseTo(0.75, 9);
    expect(linesTopIn("bottom", 2, 0.5, 0.04)).toBeCloseTo(1.46, 9);
    for (const row of ["top", "middle", "bottom"] as const) expect(linesTopIn(row, 0.58, 0.5, 0.04)).toBeCloseTo(0.04, 9);
  });

  it("sets both directions in one step, on a Text box and a Callout at once", () => {
    const doc = act(withText(), { type: "drawCallout", sheetId: "B1", tip: P(1, 8), origin: P(6, 8), text: "Check" });
    const ids = shapes(doc).map((shape) => shape.id);
    const next = act(doc, { type: "setShapeStyle", sheetId: "B1", shapeIds: ids, style: { text: { align: "right", valign: "bottom" } } });
    for (const { geom } of shapes(next)) {
      if (geom.kind !== "text" && geom.kind !== "callout") throw new Error("not words");
      expect([textSideOf(geom), textRowOf(geom)]).toEqual(["right", "bottom"]);
    }
    // A centered box he puts at the top stays there: the middle is only for a box with no row of its own.
    const top = act(next, { type: "setShapeStyle", sheetId: "B1", shapeIds: ids, style: { text: { align: "center", valign: "top" } } });
    expect(shapes(top).map(({ geom }) => textRowOf(geom as TextGeom))).toEqual(["top", "top"]);
  });

  it("puts the screen, the ink and the drawing file in the same spot", () => {
    const shape = shapes(withText())[0]!;
    const at = (valign: "top" | "middle" | "bottom"): Shape => ({ ...shape, geom: text({ valign, align: "center" }) });
    const tops = (["top", "middle", "bottom"] as const).map((row) => textInkBoxes(at(row).geom as TextGeom)[0]!.y0);
    expect(tops[1]! - tops[0]!).toBeCloseTo(tops[2]! - tops[1]!, 6);
    expect(tops[2]!).toBeGreaterThan(tops[0]! + 1);
    const doc = withText();
    const sheet = findSheet(doc, "B1")!;
    expect(renderTextLayerHtml({ sheet: { ...sheet, shapes: [at("bottom")] }, selection: { kind: "none" } as never, pxPerIn: 96 })).toContain('data-row="bottom"');
    const attach = (valign: "top" | "middle" | "bottom"): string => {
      const next = act(doc, { type: "setShapeStyle", sheetId: "B1", shapeIds: [shapes(doc)[0]!.id], style: { text: { align: "right", valign } } });
      const dxf = pageDxf(next, "B1").text;
      const pairs = dxf.slice(0, dxf.indexOf("Fire door")).split(/\r?\n/).map((line) => line.trim());
      const from = pairs.lastIndexOf("MTEXT");
      const at71 = pairs.findIndex((line, index) => index > from && line === "71");
      return pairs[at71 + 1]!;
    };
    expect([attach("top"), attach("middle"), attach("bottom")]).toEqual(["3", "6", "9"]);
  });

  it("keeps a snug box snug at a new size, and never shrinks one drawn taller", () => {
    const tall = sizedTextGeom(text(), 6);
    expect(tall.heightIn).toBe(2);
    expect(sizedTextGeom(tall, 12).heightIn).toBe(2);
    const snug = sizedTextGeom(text({ heightIn: 0.1 }), 12);
    expect(textHugsWords(snug)).toBe(true);
    expect(textHugsWords(sizedTextGeom(snug, 6))).toBe(true);
  });

  it("remembers the tool's own spot", () => {
    const now = withToolPaint(defaultToolSettings(), "callout", { ...paintForTool(defaultToolSettings(), "callout"), align: "right", valign: "middle" });
    expect(paintForTool(parseToolSettings(JSON.parse(JSON.stringify(now))), "callout")).toMatchObject({ align: "right", valign: "middle" });
    // A new Callout starts in the middle, as Survey's; a choice he made wins.
    expect(newTextRow("callout", {})).toBe("middle");
    expect(newTextRow("callout", { valign: "top" })).toBe("top");
    expect(newTextRow("text", {})).toBeUndefined();
  });
});

describe("the nine-spot card (KAL-1024)", () => {
  it("lights the spot in use, and none when the picks differ", () => {
    const one = textAlignFacts([text({ valign: "middle", align: "right" })])!;
    expect(cells(textAlignGridHtml(one)).filter((cell) => cell.on).map((cell) => cell.id)).toEqual(["middle-right"]);
    expect(textAlignButtonHtml(one, "bar", "x", "")).toContain('aria-label="Text alignment, middle right"');
    const mixed = textAlignFacts([text(), callout({ valign: "bottom" })])!;
    expect(cells(textAlignGridHtml(mixed)).some((cell) => cell.on)).toBe(false);
    expect(textAlignButtonHtml(mixed, "bar", "x", "")).not.toContain("is-current");
  });

  it("dims the rows that would do nothing in a box that hugs its words", () => {
    const hug = textAlignFacts([sizedTextGeom(text({ heightIn: 0.1 }), 9)])!;
    const html = textAlignGridHtml(hug);
    expect(cells(html).filter((cell) => !cell.off).map((cell) => cell.id)).toEqual(["top-left", "top-center", "top-right"]);
    expect(html).toContain("Make the box taller to move text up or down");
    expect(cells(textAlignGridHtml(textAlignFacts([text()])!)).some((cell) => cell.off)).toBe(false);
  });

  it("is one button beside a pick, and none on a turned line, which has no box", () => {
    const shape = shapes(withText())[0]!;
    expect(styleButtonsHtml(styleFactsOf([shape])!).match(/data-text-align=/g)).toHaveLength(1);
    expect(textAlignFacts([text({ face: "regular" })])).toBeNull();
    expect(styleButtonsHtml(styleFactsOf([{ ...shape, geom: text({ face: "regular" }) }])!)).not.toContain("data-text-align=");
  });

  it("says the spot in the toast", () => {
    expect(describeStyleEdit({ text: { align: "center", valign: "middle" } })).toBe("Text middle center");
  });
});
