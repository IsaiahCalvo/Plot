import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { pickAll, pickByFence, pickByPolygon } from "../src/document/select-fence.ts";
import { LAYER_DEMOLITION, lockLayerOf } from "../src/document/layers.ts";
import { pickByCrossing, pickByWindow } from "../src/document/select.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function setup(): { doc: Doc; ids: string[] } {
  let doc = applyAction({ document: createProject({ name: "Fence Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  const actions: PlotAction[] = [
    { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(5, 1) }, // horizontal at y 1
    { type: "drawLine", sheetId: "B1", a: P(1, 3), b: P(5, 3) }, // horizontal at y 3
    { type: "drawLine", sheetId: "B1", a: P(1, 5), b: P(5, 9) }, // diagonal: its box spans x 1..5, y 5..9
    { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(8, 2), P(9, 2)] },
  ];
  for (const action of actions) doc = applyAction({ document: doc, action });
  return { doc, ids: findSheet(doc, "B1")!.shapes.map((s) => s.id) };
}

const base = (doc: Doc) => ({ sheet: findSheet(doc, "B1")!, devices: doc.devices, groups: doc.groups });
const shapeIds = (items: { kind: string; id: string }[]) => items.filter((i) => i.kind === "shape").map((i) => i.id).sort();

describe("Fence, WPolygon, CPolygon and ALL (AutoCAD's SELECT options)", () => {
  it("Fence picks what its line crosses, by the Shape's own outline, not its box", () => {
    const { doc, ids } = setup();
    // Down through both horizontals at x 2; then a leg inside the diagonal's box that misses the diagonal itself.
    const hits = pickByFence({ ...base(doc), points: [P(2, 0), P(2, 4), P(4.5, 6)] });
    expect(shapeIds(hits)).toEqual([ids[0]!, ids[1]!].sort());
  });

  it("Fence crosses a Circle's outline", () => {
    const { doc, ids } = setup();
    expect(shapeIds(pickByFence({ ...base(doc), points: [P(6, 2), P(10, 2)] }))).toEqual([ids[3]!]);
  });

  it("WPolygon takes only what is wholly inside; CPolygon also what crosses", () => {
    const { doc, ids } = setup();
    const ring = [P(0, 0), P(6, 0), P(6, 2), P(3, 4), P(0, 2)];
    expect(shapeIds(pickByPolygon({ ...base(doc), points: ring, mode: "window" }))).toEqual([ids[0]!]);
    expect(shapeIds(pickByPolygon({ ...base(doc), points: ring, mode: "crossing" }))).toEqual([ids[0]!, ids[1]!].sort());
  });

  it("ALL picks everything shown", () => {
    const { doc, ids } = setup();
    expect(shapeIds(pickAll(base(doc))).length).toBeGreaterThanOrEqual(ids.length);
  });
});

/** KAL-972: one thing on a locked Layer in the box had every Move and Delete of that pick refused. */
describe("a locked Layer stays out of a box pick", () => {
  it("for a window, a crossing, a fence and a polygon", () => {
    const { doc, ids } = setup();
    const locked = applyAction({ document: doc, action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: findSheet(doc, "B1")!.shapes[0]!.layerId, locked: true } });
    const box = { x0: 0, y0: 0, x1: 20, y1: 20 };
    expect(shapeIds(pickByWindow({ ...base(doc), ...box }))).toEqual([...ids].sort());
    expect(pickByWindow({ ...base(locked), ...box })).toEqual([]);
    expect(pickByCrossing({ ...base(locked), ...box })).toEqual([]);
    expect(pickByFence({ ...base(locked), points: [P(2, 0), P(2, 4)] })).toEqual([]);
    expect(pickByPolygon({ ...base(locked), points: [P(0, 0), P(20, 0), P(20, 20), P(0, 20)], mode: "crossing" })).toEqual([]);
  });

  it("a status Layer holds its Devices as their own Layer does", () => {
    const device = { layerId: "layer-cameras", status: "remove" };
    const lock = (layerId: string) => [{ layerId, hidden: false, locked: true }];
    expect(lockLayerOf(lock(LAYER_DEMOLITION), device)).toBe(LAYER_DEMOLITION);
    expect(lockLayerOf(lock("layer-cameras"), device)).toBe("layer-cameras");
    expect(lockLayerOf(lock(LAYER_DEMOLITION), { layerId: "layer-cameras" })).toBe("layer-cameras");
  });
});
