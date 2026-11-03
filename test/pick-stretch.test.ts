import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { EditVerb } from "../src/document/edit-verbs.ts";
import type { PickItem } from "../src/document/select.ts";
import { groupStretch } from "../src/sheet/group-stretch.ts";

/**
 * The pick box stretches freely, as Survey's does (useSVGInteraction group
 * resize): a corner pulls each way by its own amount, Shift keeps the
 * proportions following the bigger move, a side grip stretches one way.
 * It used to scale evenly whatever the pointer did.
 */
type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function start(): { doc: Doc; items: PickItem[] } {
  let doc = applyAction({ document: createProject({ name: "Stretch" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawRectangle", sheetId: "B1", a: P(2, 2), b: P(4, 3) } as PlotAction });
  doc = applyAction({ document: doc, action: { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(6, 4), P(7, 4)] } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 6 } });
  const shapes = findSheet(doc, "B1")!.shapes;
  return { doc, items: [...shapes.map((s) => ({ kind: "shape" as const, id: s.id })), { kind: "device", id: doc.devices[0]!.id }] };
}
const edit = (doc: Doc, verb: EditVerb) => applyAction({ document: doc, action: { type: "editVerb", sheetId: "B1", edit: verb } as PlotAction });

describe("a pick box's grips", () => {
  const anchor = P(0, 0);
  const corner = P(4, 2);
  it("a corner stretches each way by its own amount", () => {
    expect(groupStretch("br", anchor, corner, P(8, 3), false)).toEqual({ sx: 2, sy: 1.5 });
  });
  it("Shift on a corner keeps the proportions, following the bigger move", () => {
    expect(groupStretch("br", anchor, corner, P(8, 3), true)).toEqual({ sx: 2, sy: 2 });
    expect(groupStretch("br", anchor, corner, P(4.4, 6), true)).toEqual({ sx: 3, sy: 3 });
  });
  it("a side grip stretches one way only, even with Shift", () => {
    expect(groupStretch("mr", anchor, P(4, 1), P(6, 9), false)).toEqual({ sx: 1.5, sy: 1 });
    expect(groupStretch("mb", anchor, P(2, 2), P(9, 3), true)).toEqual({ sx: 1, sy: 1.5 });
  });
  it("never flips the pick through its held side", () => {
    const { sx, sy } = groupStretch("br", anchor, corner, P(-3, -3), false);
    expect(sx).toBeGreaterThan(0);
    expect(sy).toBeGreaterThan(0);
  });
});

describe("a free stretch of a mixed pick", () => {
  it("stretches a rectangle each way, keeps a circle round, and moves a Device's spot", () => {
    const { doc, items } = start();
    const out = edit(doc, { verb: "scale", items, ratio: 2, ratioY: 0.5, origin: P(0, 0) });
    const [rect, circle] = findSheet(out, "B1")!.shapes;
    expect(rect!.geom).toMatchObject({ kind: "rectangle", a: P(4, 1), b: P(8, 1.5) });
    expect(circle!.geom.kind).toBe("circle");
    const c = circle!.geom as { cx: number; cy: number; r: number };
    expect([c.cx, c.cy]).toEqual([12, 2]);
    expect(c.r).toBeCloseTo(1, 6);
    expect(out.devices[0]!.placement).toMatchObject({ xIn: 12, yIn: 3 });
  });

  it("with the same factor both ways it is the plain scale", () => {
    const { doc, items } = start();
    const even = edit(doc, { verb: "scale", items, ratio: 2, origin: P(0, 0) });
    const same = edit(doc, { verb: "scale", items, ratio: 2, ratioY: 2, origin: P(0, 0) });
    expect(findSheet(same, "B1")!.shapes.map((s) => s.geom)).toEqual(findSheet(even, "B1")!.shapes.map((s) => s.geom));
  });
});
