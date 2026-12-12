import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { EditVerb } from "../src/document/edit-verbs.ts";
import type { PickItem } from "../src/document/select.ts";
import { groupStretch, leastGroupStretch } from "../src/sheet/group-stretch.ts";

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
    expect(groupStretch("br", anchor, corner, P(8, 3), false)).toMatchObject({ sx: 2, sy: 1.5 });
  });
  it("Shift on a corner keeps the proportions, following the bigger move", () => {
    expect(groupStretch("br", anchor, corner, P(8, 3), true)).toMatchObject({ sx: 2, sy: 2 });
    expect(groupStretch("br", anchor, corner, P(4.4, 6), true)).toMatchObject({ sx: 3, sy: 3 });
  });
  it("a side grip stretches one way only, even with Shift", () => {
    expect(groupStretch("mr", anchor, P(4, 1), P(6, 9), false)).toMatchObject({ sx: 1.5, sy: 1 });
    expect(groupStretch("mb", anchor, P(2, 2), P(9, 3), true)).toMatchObject({ sx: 1, sy: 1.5 });
  });
  it("a grip dragged through the held side flips the pick, as one box does (Survey groupResize.js)", () => {
    expect(groupStretch("br", anchor, corner, P(-2, -3), false)).toEqual({ sx: 0.5, sy: 1.5, flipX: true, flipY: true });
    expect(groupStretch("br", anchor, corner, P(8, 3), false)).toMatchObject({ flipX: false, flipY: false });
  });
  it("no picked thing falls under 4 pt, or its own size when thinner", () => {
    const least = leastGroupStretch([{ widthIn: 2, heightIn: 1 }, { widthIn: 0.5, heightIn: 0.01 }], 4 / 72);
    expect(least.x).toBeCloseTo(4 / 72 / 0.5);
    expect(least.y).toBe(1);
    expect(groupStretch("br", anchor, corner, P(0.0001, 1), false, { x: 0.25, y: 0.02 }).sx).toBe(0.25);
  });
  it("a mirrored scale puts the pick on the other side of its held point", () => {
    const { doc } = start();
    const before = findSheet(doc, "B1")!.shapes[0]!;
    const after = findSheet(edit(doc, { verb: "scale", items: [{ kind: "shape", id: before.id }], ratio: 1, origin: P(5, 0), flipX: true }), "B1")!.shapes[0]!;
    const xs = [...JSON.stringify(after.geom).matchAll(/"xIn":(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.min(...xs)).toBeCloseTo(6);
    expect(Math.max(...xs)).toBeCloseTo(8);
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
