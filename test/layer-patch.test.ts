import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { highlightLayerMarkup, renderShapeLayerHtml, shapeLayerDrawnAs, shapeLayerMarkup } from "../src/sheet/draw-ui.ts";
import { layerHtml } from "../src/sheet/layer-patch.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function page() {
  let doc = applyAction({ document: createProject({ name: "Patch site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(3, 1) } });
  doc = applyAction({ document: doc, action: { type: "drawPolygon", sheetId: "B1", points: [P(1, 2), P(3, 2), P(3, 4)] } });
  return findSheet(doc, "B1")!;
}

// What the page does with it is checked in a browser: scripts/eval/marks.mjs, "After a run of edits".
describe("the Shape layer, mark by mark", () => {
  const none = { kind: "none" } as const;

  it("gives each mark as one item, in the order the page draws them", () => {
    const sheet = page();
    const marks = shapeLayerMarkup({ sheet, selection: none, pxPerIn: 96 }).parts.find((part) => part.each && part.items.length > 0)!;
    expect(marks.items.map((item) => /data-shape-id="([^"]+)"/.exec(item)?.[1])).toEqual(sheet.shapes.map((shape) => shape.id));
    for (const item of marks.items) expect(item.startsWith("<g") && item.endsWith("</g>")).toBe(true);
  });

  it("keeps an unmoved mark's drawing and makes a moved or picked one again", () => {
    const sheet = page();
    const marksOf = (on: typeof sheet, selection: Parameters<typeof shapeLayerMarkup>[0]["selection"] = none, zoom = 1) =>
      shapeLayerMarkup({ sheet: on, selection, pxPerIn: 96, zoom }).parts.find((part) => part.each && part.items.length > 0)!.items;
    const before = marksOf(sheet);
    const line = sheet.shapes[0]!;
    const moved = { ...sheet, shapes: [{ ...line, geom: { ...line.geom, a: P(1, 1.5), b: P(3, 1.5) } }, sheet.shapes[1]!] } as unknown as typeof sheet;
    const after = marksOf(moved);
    expect(after[0]).not.toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    expect(marksOf(sheet, { kind: "items", sheetId: "B1", items: [{ kind: "shape", id: line.id }] } as never)[0]).toContain("is-selected");
    // Its press width follows the zoom by style, so a zoom makes no mark again.
    expect(marksOf(sheet, none, 0.25)).toEqual(before);
    expect(marksOf(sheet)).toEqual(before);
  });

  it("knows a layer again by its markup, and draws no Highlighter ink when there is none", () => {
    const sheet = page();
    const html = renderShapeLayerHtml({ sheet, selection: none, pxPerIn: 96 });
    expect(layerHtml(shapeLayerDrawnAs(html)!)).toBe(html);
    expect(shapeLayerDrawnAs("<svg></svg>")).toBeNull();
    expect(highlightLayerMarkup({ sheet, pxPerIn: 96 }).parts[0]!.items).toEqual([]);
  });
});
