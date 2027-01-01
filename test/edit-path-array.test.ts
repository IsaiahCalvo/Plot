import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { EditVerb } from "../src/document/edit-verbs.ts";
import { chainLength, chainOfGeom, chainOfPoints, reversedChain, spotAt, alongOf } from "../src/document/path-chain.ts";
import { pathStations } from "../src/document/edit-path-array.ts";
import { devicesOnSchedule } from "../src/document/schedule.ts";
import { historyLabel } from "../src/document/history.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

describe("a path seen as a run", () => {
  it("measures a Polyline and finds points along it, held to its ends", () => {
    const chain = chainOfGeom({ kind: "polyline", points: [P(0, 0), P(10, 0), P(10, 5)], closed: false })!;
    expect(chainLength(chain)).toBeCloseTo(15, 9);
    expect(spotAt(chain, 12)!.point).toEqual(P(10, 2));
    expect(spotAt(chain, 99)!.point).toEqual(P(10, 5));
    expect(spotAt(reversedChain(chain), 0)!.point).toEqual(P(10, 5));
  });

  it("keeps an Arc round, so a spot sits on the curve, not a chord", () => {
    const chain = chainOfGeom({ kind: "arc", cx: 0, cy: 0, r: 10, startRad: 0, endRad: Math.PI / 2, construction: "cse" } as never)!;
    expect(chainLength(chain)).toBeCloseTo(5 * Math.PI, 9);
    const mid = spotAt(chain, chainLength(chain) / 2)!.point;
    expect(Math.hypot(mid.xIn, mid.yIn)).toBeCloseTo(10, 9);
    expect(mid.xIn).toBeCloseTo(mid.yIn, 9);
    const back = reversedChain(chain);
    expect(spotAt(back, 0)!.point.yIn).toBeCloseTo(10, 9);
  });

  it("closes a Rectangle and a Circle", () => {
    expect(chainLength(chainOfGeom({ kind: "rectangle", a: P(0, 0), b: P(4, 2) } as never)!)).toBeCloseTo(12, 9);
    const circle = chainOfGeom({ kind: "circle", cx: 0, cy: 0, r: 1 } as never)!;
    expect(circle.closed).toBe(true);
    expect(chainLength(circle)).toBeCloseTo(2 * Math.PI, 9);
  });

  it("tells how far along a click is", () => {
    const chain = chainOfPoints([P(0, 0), P(10, 0)])!;
    expect(alongOf(chain, P(8, 1))).toBeCloseTo(8, 6);
  });
});

describe("where the Blocks go", () => {
  it("by count, half a gap at each end by default", () => {
    expect(pathStations(120, false, { count: 6 })).toEqual([10, 30, 50, 70, 90, 110]);
  });

  it("by count with one on each end", () => {
    expect(pathStations(100, false, { count: 5, ends: "ends" })).toEqual([0, 25, 50, 75, 100]);
    expect(pathStations(100, false, { count: 1, ends: "ends" })).toEqual([50]);
  });

  it("by spacing: exactly that spacing, the rest split between the two ends", () => {
    expect(pathStations(100, false, { spacingIn: 20 })).toEqual([10, 30, 50, 70, 90]);
    expect(pathStations(110, false, { spacingIn: 20 })).toEqual([15, 35, 55, 75, 95]);
    expect(pathStations(10, false, { spacingIn: 20 })).toEqual([5]);
  });

  it("by spacing with one on each end: evenly, never farther apart than the spacing", () => {
    const at = pathStations(110, false, { spacingIn: 20, ends: "ends" });
    expect(at).toHaveLength(7);
    expect(at[0]).toBe(0);
    expect(at[6]).toBeCloseTo(110, 9);
    expect(at[1]! - at[0]!).toBeLessThanOrEqual(20);
  });

  it("round a closed path, evenly with no doubled spot at the seam", () => {
    expect(pathStations(40, true, { count: 4 })).toEqual([5, 15, 25, 35]);
    expect(pathStations(40, true, { count: 4, ends: "ends" })).toEqual([0, 10, 20, 30]);
  });

  it("refuses a count or spacing that cannot work", () => {
    expect(() => pathStations(100, false, { count: 0 })).toThrow(/1 to 200/);
    expect(() => pathStations(100, false, { spacingIn: 0 })).toThrow(/spacing above 0/);
    expect(() => pathStations(1000, false, { spacingIn: 1 })).toThrow(/200 or fewer/);
  });
});

function start(): { doc: Doc; lineId: string; deviceId: string } {
  let doc = applyAction({ document: createProject({ name: "Path Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(2, 4), b: P(14, 4) } });
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 8 } });
  return { doc, lineId: findSheet(doc, "B1")!.shapes[0]!.id, deviceId: doc.devices[0]!.id };
}
const edit = (doc: Doc, verb: EditVerb) => applyAction({ document: doc, action: { type: "editVerb", sheetId: "B1", edit: verb } as PlotAction });
const spots = (doc: Doc) => doc.devices.map((d) => (d.placement.kind === "placed" ? [d.placement.xIn, d.placement.yIn] : null));

describe("Path array on the plan", () => {
  it("moves the picked Block to the first spot and copies it down the Line, tags in order", () => {
    const { doc, lineId, deviceId } = start();
    const out = edit(doc, { verb: "pathArray", items: [{ kind: "device", id: deviceId }], path: { kind: "shape", id: lineId }, count: 6 });
    expect(out.devices).toHaveLength(6);
    expect(spots(out)).toEqual([[3, 4], [5, 4], [7, 4], [9, 4], [11, 4], [13, 4]]);
    expect(out.devices[0]!.id).toBe(deviceId);
    const tags = out.devices.map((d) => d.name);
    expect(new Set(tags).size).toBe(6);
    expect([...tags].sort()).toEqual(tags);
    // They are real Devices on the Schedule, picked, and the change is one undo step.
    expect(devicesOnSchedule(out, "camera")).toHaveLength(6);
    expect(out.selection.kind === "pick" ? out.selection.items.length : 0).toBe(6);
    expect(historyLabel({ type: "editVerb", sheetId: "B1", edit: { verb: "pathArray", items: [], path: { kind: "shape", id: lineId } } })).toBe("Path array");
  });

  it("starts from the far end when asked, so the first tag sits there", () => {
    const { doc, lineId, deviceId } = start();
    const out = edit(doc, { verb: "pathArray", items: [{ kind: "device", id: deviceId }], path: { kind: "shape", id: lineId }, spacingIn: 4, reverse: true });
    expect(spots(out)).toEqual([[12, 4], [8, 4], [4, 4]]);
  });

  it("runs down a Pathway, and drops new Devices of a Block with nothing picked", () => {
    let { doc } = start();
    doc = applyAction({ document: doc, action: { type: "drawPathway", id: "route-1", sheetId: "B1", kind: "jHooks", points: [P(2, 10), P(10, 10), P(10, 14)], deviceIds: [] } as PlotAction });
    const out = edit(doc, { verb: "pathArray", items: [], path: { kind: "pathway", id: "route-1" }, count: 3, ends: "ends", blockId: "block-c" });
    expect(out.devices).toHaveLength(4);
    expect(spots(out).slice(1)).toEqual([[2, 10], [8, 10], [10, 14]]);
  });

  it("says what is wrong in plain words", () => {
    const { doc, lineId } = start();
    expect(() => edit(doc, { verb: "pathArray", items: [{ kind: "shape", id: lineId }], path: { kind: "shape", id: lineId }, count: 3 })).toThrow(/Pick a Block/);
  });
});
