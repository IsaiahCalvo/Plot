import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";
import { parseShape, type Shape } from "../src/document/shapes.ts";
import { pt11Of } from "../src/document/paper-tokens.ts";
import { DEFAULT_TEXT_SIZE_PT, textCentered, textSizeChoices, textSizeOf } from "../src/document/text-size.ts";
import { parsePaint } from "../src/document/tool-settings.ts";
import { paintAfterEdit } from "../src/shell/tool-paint-panel.ts";
import { renderTextLayerHtml } from "../src/sheet/draw-ui.ts";

/**
 * UI audit 21, round 20's Left 2 and 5: a Text box or Callout has a Size
 * (6.29 pt on 11x17 from the tools, Schneider's plan note), centering is its
 * own setting instead of a side effect of having a size, and the words take
 * the outline's opacity on the desk and the PDF.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const shapes = (doc: PlotDocument): readonly Shape[] => findSheet(doc, S)!.shapes;
const html = (doc: PlotDocument): string => renderTextLayerHtml({ sheet: findSheet(doc, S)!, selection: { kind: "none" } as never, pxPerIn: 96 });

function job(): PlotDocument {
  return apply(createProject({ name: "Text size" }), { type: "createSheet", section: "B", buildingFloor: 1 });
}

/** The PDF's `Tf` sizes, in canvas points. */
function printedSizes(doc: PlotDocument): number[] {
  const page = new PdfPageBuilder();
  drawShapes(page, findSheet(doc, S)!);
  return [...page.build().operators.matchAll(/\/F[12] ([\d.]+) Tf/g)].map((m) => Number(m[1]));
}

describe("text size", () => {
  it("prints a tool's new box at 6.29 pt on 11x17, left, and an old box at the 4.5 pt floor", () => {
    let doc = job();
    doc = apply(doc, { type: "drawText", sheetId: S, origin: P(2, 2), widthIn: 4, text: "New note", sizePt: DEFAULT_TEXT_SIZE_PT });
    doc = apply(doc, { type: "drawText", sheetId: S, origin: P(2, 5), widthIn: 4, text: "Old note" });
    const [fresh, old] = shapes(doc);
    expect(fresh!.geom).toMatchObject({ sizePt: DEFAULT_TEXT_SIZE_PT, align: "left" });
    expect(pt11Of(DEFAULT_TEXT_SIZE_PT)).toBeCloseTo(6.29, 2);
    expect(textCentered(fresh!.geom as never)).toBe(false);
    expect(pt11Of(textSizeOf(old!.geom as never))).toBeCloseTo(4.5, 2);
    expect(printedSizes(doc).map((s) => Number(pt11Of(s).toFixed(2)))).toEqual([6.29, 4.5]);
    // The desk sets the same size and keeps it on the left.
    expect(html(doc)).toMatch(/font-size:18\.29\d*px"/);
    expect(html(doc)).not.toContain("text-align:center");
  });

  it("keeps a closet tag saved with a size and no side centered", () => {
    const tag = parseShape({ id: "t", layerId: "shapes", stroke: { weightIn: 0.01, dash: [], color: "#000000" }, geom: { kind: "text", origin: P(1, 1), widthIn: 1, heightIn: 0.4, text: "MDF (120)", sizePt: 14 } });
    expect(textCentered(tag.geom as never)).toBe(true);
    const left = parseShape({ ...tag, geom: { ...(tag.geom as object), align: "left" } });
    expect(textCentered(left.geom as never)).toBe(false);
  });

  it("changes a picked box's size in one step, keeps its side, and keeps a box that is tall enough", () => {
    let doc = job();
    doc = apply(doc, { type: "drawText", sheetId: S, origin: P(2, 2), widthIn: 4, text: "Old note" });
    doc = apply(doc, { type: "drawCallout", sheetId: S, tip: P(1, 1), origin: P(2, 4), widthIn: 4, text: "Callout" });
    const ids = shapes(doc).map((s) => s.id);
    const before = shapes(doc)[0]!.geom as { heightIn: number };
    doc = apply(doc, { type: "setTextSize", sheetId: S, shapeIds: ids, sizePt: DEFAULT_TEXT_SIZE_PT });
    const [text, callout] = shapes(doc);
    expect(text!.geom).toMatchObject({ sizePt: DEFAULT_TEXT_SIZE_PT, align: "left" });
    // Drawn taller than its words, so it keeps the height he drew (KAL-1024).
    expect((text!.geom as { heightIn: number }).heightIn).toBe(before.heightIn);
    expect(callout!.geom).toMatchObject({ sizePt: DEFAULT_TEXT_SIZE_PT });
    expect(parseShape(JSON.parse(JSON.stringify(callout))).geom).toMatchObject({ sizePt: DEFAULT_TEXT_SIZE_PT });
    expect(printedSizes(doc).every((s) => Math.abs(pt11Of(s) - 6.29) < 0.01)).toBe(true);
    expect(() => apply(doc, { type: "setTextSize", sheetId: S, shapeIds: ids, sizePt: 500 })).toThrow(/Pick a size/);
  });

  it("offers the plan note size first among its neighbours, and the tool keeps the pick", () => {
    const choices = textSizeChoices(DEFAULT_TEXT_SIZE_PT);
    expect(choices.find((c) => c.on)?.label).toBe("6.3 pt, plan note");
    expect(textSizeChoices(9.75).find((c) => c.on)?.label).toBe("4.47 pt");
    const paint = paintAfterEdit({ stroke: { weightIn: 0.01, dash: [], color: "#000000" } }, "size", "22");
    expect(paint?.sizePt).toBe(22);
    expect(parsePaint(paint)?.sizePt).toBe(22);
  });
});

describe("text opacity", () => {
  it("paints and prints a box's words at its outline's opacity", () => {
    let doc = job();
    doc = apply(doc, { type: "drawText", sheetId: S, origin: P(2, 2), widthIn: 4, text: "Faint", sizePt: DEFAULT_TEXT_SIZE_PT });
    const id = shapes(doc)[0]!.id;
    doc = apply(doc, { type: "setShapeStyle", sheetId: S, shapeIds: [id], style: { stroke: { opacity: 0.4 } } });
    expect(html(doc)).toContain("--text-opacity:0.4");
    const page = new PdfPageBuilder();
    drawShapes(page, findSheet(doc, S)!);
    const ops = page.build().operators;
    const text = ops.indexOf("(Faint) Tj");
    expect(ops.lastIndexOf("/GA400 gs", text)).toBeGreaterThan(-1);
  });
});
