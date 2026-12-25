// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/snap.rs, Apparent Intersection (mode::APP), on Plot's drawn marks.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { apparentHits, geometryForSnap, snapPoint, setSnapOverride, type SnapKind } from "../src/document/snap.ts";
import { DEFAULT_SNAP_KINDS_OFF, setSnapKindsOff } from "../src/document/snap-curves.ts";
import type { Point } from "../src/document/geom.ts";

const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });

function sheetWith(actions: PlotAction[]) {
  let doc = applyAction({ document: createProject({ name: "Snap Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  for (const action of actions) doc = applyAction({ document: doc, action });
  return findSheet(doc, "B1")!;
}

// A corner left open: a wall along y = 1 stops 0.1" short of x = 3.1, and the wall down x = 3.1 starts 0.1" below y = 1.
const openCorner: PlotAction[] = [
  { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(3, 1) },
  { type: "drawLine", sheetId: "B1", a: P(3.1, 1.1), b: P(3.1, 3) },
];

afterEach(() => {
  setSnapKindsOff(DEFAULT_SNAP_KINDS_OFF);
  setSnapOverride(null);
});

describe("Apparent intersection", () => {
  it("lands where two lines would meet if they ran on, when the pointer is right there", () => {
    const hit = snapPoint({ cursor: P(3.09, 1.01), sheet: sheetWith(openCorner), devices: [] });
    expect(hit?.kind).toBe("apparent");
    expect(hit?.point.xIn).toBeCloseTo(3.1, 9);
    expect(hit?.point.yIn).toBeCloseTo(1, 9);
  });

  it("leaves a line's end to Endpoint when the pointer is nearer that end", () => {
    const hit = snapPoint({ cursor: P(3.01, 1.0), sheet: sheetWith(openCorner), devices: [] });
    expect(hit?.kind).toBe("endpoint");
  });

  it("is not offered where lines really cross: that is Intersection", () => {
    const sheet = sheetWith([
      { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(5, 1) },
      { type: "drawLine", sheetId: "B1", a: P(3.5, 0), b: P(3.5, 3) },
    ]);
    const kinds: SnapKind[] = [];
    apparentHits(geometryForSnap({ sheet, devices: [] }).straight, P(3.5, 1), 0.2, (kind) => kinds.push(kind));
    expect(kinds).toEqual([]);
    expect(snapPoint({ cursor: P(3.52, 1.02), sheet, devices: [] })?.kind).toBe("intersection");
  });

  it("ignores lines that run parallel, and lines too far from the pointer", () => {
    const sheet = sheetWith([
      { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(3, 1) },
      { type: "drawLine", sheetId: "B1", a: P(1, 1.1), b: P(3, 1.1) },
      { type: "drawLine", sheetId: "B1", a: P(6, 0), b: P(6, 0.5) },
    ]);
    const found: Point[] = [];
    apparentHits(geometryForSnap({ sheet, devices: [] }).straight, P(4, 1.05), 0.2, (_k, p) => found.push(p));
    expect(found).toEqual([]);
  });

  it("does not extend the cut pieces of a curve or a Device's box", () => {
    const sheet = sheetWith([{ type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(3, 3), P(4, 3)] }]);
    expect(geometryForSnap({ sheet, devices: [] }).straight).toEqual([]);
  });

  it("turns off from the Snap menu, and APP alone takes it for one point", () => {
    const sheet = sheetWith(openCorner);
    setSnapKindsOff([...DEFAULT_SNAP_KINDS_OFF, "apparent"]);
    expect(snapPoint({ cursor: P(3.09, 1.01), sheet, devices: [] })?.kind).not.toBe("apparent");
    setSnapOverride("apparent");
    expect(snapPoint({ cursor: P(3.03, 1.01), sheet, devices: [] })?.kind).toBe("apparent");
  });

  it("with a locked axis, counts only on that axis", () => {
    const sheet = sheetWith(openCorner);
    const square = snapPoint({ cursor: P(3.09, 1.01), sheet, devices: [], axis: { from: P(0, 1), angleRad: 0 } });
    expect(square?.kind).toBe("apparent");
    const off = snapPoint({ cursor: P(3.09, 1.01), sheet, devices: [], axis: { from: P(0, 2), angleRad: 0 } });
    expect(off?.kind).not.toBe("apparent");
  });
});
