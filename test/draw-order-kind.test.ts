import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory, historyLabel } from "../src/document/history.ts";
import { orderKindOn } from "../src/document/edit-arrange.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import type { Shape } from "../src/document/shapes.ts";
import type { Sheet } from "../src/document/sheet.ts";

const stroke: Shape["stroke"] = { color: "#111111", weightIn: 0.01, dash: [] };
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const line = (id: string): Shape => ({ id, layerId: LAYER_SHAPES, stroke, geom: { kind: "line", a: P(1, 1), b: P(3, 1) } }) as Shape;
const text = (id: string, layerId = LAYER_SHAPES): Shape => ({ id, layerId, stroke, geom: { kind: "text", origin: P(1, 1), widthIn: 1, heightIn: 0.3, text: id } }) as Shape;
const callout = (id: string): Shape => ({ id, layerId: LAYER_SHAPES, stroke, geom: { kind: "callout", tip: P(1, 1) } }) as unknown as Shape;
const dim = (id: string): Shape => ({ id, layerId: LAYER_SHAPES, stroke, geom: { kind: "dimension", a: P(1, 1), b: P(2, 1) } }) as unknown as Shape;
const hatch = (id: string): Shape => ({ id, layerId: LAYER_SHAPES, stroke, geom: { kind: "polyline", points: [P(0, 0), P(1, 0), P(1, 1)], closed: true, region: "hatch" } }) as Shape;
const ids = (sheet: Pick<Sheet, "shapes">) => sheet.shapes.map((shape) => shape.id);
const page = (shapes: Shape[]) => ({ shapes, layerStates: [] }) as unknown as Sheet;

describe("Words to front and Hatches to back (TEXTTOFRONT, HATCHTOBACK)", () => {
  const shapes = [text("t1"), line("l1"), hatch("h1"), callout("c1"), line("l2"), dim("d1"), hatch("h2"), line("l3")];

  it("lifts every Text box, Callout and Dimension over the rest, in their own order", () => {
    expect(ids(orderKindOn(page(shapes), "words-front"))).toEqual(["l1", "h1", "l2", "h2", "l3", "t1", "c1", "d1"]);
  });

  it("sends every hatch under the rest, in its own order", () => {
    expect(ids(orderKindOn(page(shapes), "hatches-back"))).toEqual(["h1", "h2", "t1", "l1", "c1", "l2", "d1", "l3"]);
  });

  it("leaves a locked Layer's words alone and says when there is nothing to move", () => {
    const sheet = page([text("t1", "locked"), line("l1"), text("t2")]);
    expect(ids(orderKindOn(sheet, "words-front", (layerId) => layerId === "locked"))).toEqual(["t1", "l1", "t2"]);
    expect(() => orderKindOn(page([line("l1")]), "words-front")).toThrow(/No Text/);
    expect(() => orderKindOn(page([line("l1")]), "hatches-back")).toThrow(/No hatches/);
  });

  it("is one undo step that keeps the pick", () => {
    let doc: PlotDocument = applyAction({ document: createProject({ name: "Order" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
    doc = { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, shapes: [text("t1"), line("l1"), hatch("h1")] } : sheet)) })) };
    const history = createHistory();
    history.reset(doc);
    const action = { type: "editVerb" as const, sheetId: "B1", edit: { verb: "drawOrder" as const, items: [{ kind: "shape" as const, id: "l1" }], to: "words-front" as const } };
    const next = applyWithHistory({ history, document: doc, action, label: historyLabel(action)! });
    expect(historyLabel(action)).toBe("Words to front");
    expect(ids(findSheet(next, "B1")!)).toEqual(["l1", "h1", "t1"]);
    expect(ids(findSheet(history.undo()!.document, "B1")!)).toEqual(["t1", "l1", "h1"]);
  });
});
