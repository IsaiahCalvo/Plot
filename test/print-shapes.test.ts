import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, createProject, inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { LAYER_SHAPES, LAYER_CLOUDS } from "../src/document/layers.ts";
import { n, rgb } from "../src/document/pdf-write.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { wrapShapeText } from "../src/document/print-text.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];

function floorDoc(): Doc {
  return applyAction({
    document: createProject({ name: "Shape Print" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
}

function apply(document: Doc, actions: readonly Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

async function content(document: Doc): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  const streams = [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "");
  return streams.join("\n");
}

function strokeOp(color: string): string {
  const c = rgb(color);
  return `${n(c.r)} ${n(c.g)} ${n(c.b)} RG`;
}

function fillOp(color: string): string {
  const c = rgb(color);
  return `${n(c.r)} ${n(c.g)} ${n(c.b)} rg`;
}

const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

const KINDS: { label: string; color: string; action: Action; ops: RegExp[] }[] = [
  { label: "line", color: "#a10001", action: { type: "drawLine", sheetId: S, a: P(1, 1), b: P(4, 1), stroke: { color: "#a10001" } }, ops: [/ m [\d. ]+ l S/] },
  { label: "arrow solid", color: "#a10003", action: { type: "drawArrow", sheetId: S, a: P(1, 3), b: P(4, 3), stroke: { color: "#a10003" } }, ops: [/ l S/, / l [\d. ]+ l f/] },
  { label: "arrow none", color: "#a10004", action: { type: "drawArrow", sheetId: S, a: P(1, 4), b: P(4, 4), heads: { start: false, end: false }, stroke: { color: "#a10004" } }, ops: [/ l S/] },
  { label: "arrow open", color: "#a10005", action: { type: "drawArrow", sheetId: S, a: P(1, 5), b: P(4, 5), heads: { end: true, endStyle: "openTriangle" }, stroke: { color: "#a10005" } }, ops: [/\[\] 0 d\n[\d. ]+ m [\d. ]+ l [\d. ]+ l s/] },
  { label: "arrow circle", color: "#a10006", action: { type: "drawArrow", sheetId: S, a: P(1, 6), b: P(4, 6), heads: { end: true, endStyle: "openCircle" }, stroke: { color: "#a10006" } }, ops: [/ c [\d. ]+ c [\d. ]+ c [\d. ]+ c s/] },
  { label: "polyline", color: "#a10007", action: { type: "drawPolyline", sheetId: S, points: [P(6, 1), P(7, 2), P(8, 1)], stroke: { color: "#a10007" } }, ops: [/ m [\d. ]+ l [\d. ]+ l S/] },
  { label: "polygon", color: "#a10008", action: { type: "drawPolygon", sheetId: S, points: [P(6, 3), P(8, 3), P(7, 4.5)], stroke: { color: "#a10008" } }, ops: [/ m [\d. ]+ l [\d. ]+ l s/] },
  { label: "rectangle", color: "#a10009", action: { type: "drawRectangle", sheetId: S, a: P(9, 1), b: P(11, 2), stroke: { color: "#a10009", dash: [0.08, 0.05] } }, ops: [/\[5\.76 3\.6\] 0 d/, / l [\d. ]+ l [\d. ]+ l s/] },
  { label: "circle", color: "#a1000a", action: { type: "drawCircle", sheetId: S, construction: "radius", points: [P(10, 4), P(11, 4)], stroke: { color: "#a1000a" } }, ops: [/ c [\d. ]+ c [\d. ]+ c [\d. ]+ c s/] },
  { label: "arc", color: "#a1000b", action: { type: "drawArc", sheetId: S, construction: "3point", points: [P(12, 4), P(13, 3), P(14, 4)], stroke: { color: "#a1000b" } }, ops: [/ m [\d. ]+ c[\d. c]* S/] },
  { label: "pen", color: "#a1000c", action: { type: "drawPen", sheetId: S, points: [P(1, 8), P(1.5, 8.4), P(2, 8.1), P(2.5, 8.6)], stroke: { color: "#a1000c" } }, ops: [/ m [\d. ]+ l [\d. ]+ l [\d. ]+ l S/] },
  { label: "freehand", color: "#a1000d", action: { type: "drawFreehand", sheetId: S, points: [P(3, 8), P(3.5, 8.4), P(4, 8.1), P(4.5, 8.6), P(5, 8.2)], stroke: { color: "#a1000d" } }, ops: [/ m [\d. ]+ c/] },
  { label: "cloud", color: "#a1000e", action: { type: "drawCloud", sheetId: S, a: P(6, 7), b: P(9, 9), stroke: { color: "#a1000e" } }, ops: [/( c S\n\[\] 0 d\n[^S]+){10,}/] },
  { label: "text", color: "#a1000f", action: { type: "drawText", sheetId: S, origin: P(10, 7), widthIn: 2, heightIn: 0.6, text: "PULL CAT6 HERE", stroke: { color: "#a1000f" } }, ops: [/\(PULL CAT6 HERE\) Tj/, / l [\d. ]+ l [\d. ]+ l s/] },
  { label: "callout", color: "#a10010", action: { type: "drawCallout", sheetId: S, tip: P(12, 10), origin: P(13, 7), widthIn: 2, heightIn: 0.6, text: "SEE NOTE 4", stroke: { color: "#a10010" } }, ops: [/\(SEE NOTE 4\) Tj/, / l f/] },
];

describe("Issue prints drawn Shapes", () => {
  let base = "";
  beforeAll(async () => {
    base = await content(floorDoc());
  });

  for (const kind of KINDS) {
    it(`prints a ${kind.label} in its own color with its drawing operators`, async () => {
      const doc = apply(floorDoc(), [kind.action]);
      const stream = await content(doc);
      const added = stream.slice(stream.indexOf(strokeOp(kind.color)));
      expect(stream).not.toBe(base);
      expect(stream).toContain(strokeOp(kind.color));
      for (const op of kind.ops) {
        expect(added).toMatch(op);
      }
    });
  }

  it("prints every kind on one sheet, clipped to the Viewport, in round strokes", async () => {
    const doc = apply(floorDoc(), KINDS.map((k) => k.action));
    const stream = await content(doc);
    for (const kind of KINDS) {
      expect(stream).toContain(strokeOp(kind.color));
    }
    expect(stream).toMatch(/ W n\n1 J\n1 j/);
    expect(stream).toContain(fillOp("#a10003"));
    const text = inspectIssuePdf(await renderIssuePdf(doc)).text[0] ?? "";
    expect(text).toContain("PULL CAT6 HERE");
    expect(text).toContain("SEE NOTE 4");
  });

  it("places a Line at its viewport position and paper weight", async () => {
    const doc = apply(floorDoc(), [
      { type: "drawLine", sheetId: S, a: P(1, 1), b: P(4, 1), stroke: { color: "#a10001", weightIn: 0.05 } },
    ]);
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === S)!;
    const view = viewportBoxInches(sheet);
    const y = n((24 - (view.y + 1)) * 72);
    const stream = await content(doc);
    expect(stream).toContain(`${n((view.x + 1) * 72)} ${y} m ${n((view.x + 4) * 72)} ${y} l S`);
    expect(stream).toContain(`${n(0.05 * 72)} w`);
  });

  it("leaves out Shapes on a hidden layer", async () => {
    const doc = apply(floorDoc(), KINDS.map((k) => k.action));
    // A cloud sits on its own Clouds Layer now (layers-gap.md), so both go off.
    const hidden = apply(doc, [LAYER_SHAPES, LAYER_CLOUDS].map((layerId) => ({ type: "setSheetLayerHidden" as const, sheetId: S, layerId, hidden: true })));
    const stream = await content(hidden);
    for (const kind of KINDS) {
      expect(stream).not.toContain(strokeOp(kind.color));
    }
    expect(stream).not.toContain("PULL CAT6 HERE");
    expect(stream).toBe(base);
  });

  it("wraps Text box words the way pre-wrap does", () => {
    expect(wrapShapeText("one two three", 10)).toEqual(["one two three"]);
    expect(wrapShapeText("alpha beta gamma", 0.6).length).toBeGreaterThan(1);
    expect(wrapShapeText("a\nb", 10)).toEqual(["a", "b"]);
    expect(wrapShapeText("WWWWWWWWWWWWWWWW", 0.5).every((line) => line.length < 16)).toBe(true);
  });
});
