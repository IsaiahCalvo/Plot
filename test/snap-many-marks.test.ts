import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type Sheet } from "../src/document/index.ts";
import { uniquePoints } from "../src/document/geom.ts";
import { setLayerWalkView } from "../src/document/layers.ts";
import { geometryForSnap, snapPoint } from "../src/document/snap.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

/** A page with one Line, and as many more of it as asked for, all through one crowded inch. */
function pageWith(lines: readonly { a: ReturnType<typeof P>; b: ReturnType<typeof P> }[]): Sheet {
  let doc = applyAction({ document: createProject({ name: "Marked site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  doc = applyAction({ document: doc, action: { type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(2, 1) } });
  const sheet = findSheet(doc, "B1")!;
  const one = sheet.shapes[0]!;
  return { ...sheet, shapes: lines.map((line, i) => ({ ...one, id: `line-${i}`, geom: { ...one.geom, ...line } })) as unknown as Sheet["shapes"] };
}

describe("snapping on a page with a great many marks", () => {
  // Every edge tried against every other took longer than the page could wait: drawing a rectangle froze Plot.
  it("answers at once in a crowd of 6,000 edges, and still finds the crossing under the pointer", () => {
    const crowd = Array.from({ length: 6000 }, (_, i) => ({ a: P(1 + (i % 100) * 0.01, 1), b: P(6 + Math.floor(i / 100) * 0.01, 9) }));
    const sheet = pageWith([...crowd, { a: P(10, 2), b: P(12, 4) }, { a: P(10, 4), b: P(12, 2) }]);
    const from = performance.now();
    for (let i = 0; i < 20; i += 1) snapPoint({ cursor: P(3 + i * 0.01, 4.2), sheet, devices: [], zoom: 1 });
    expect(performance.now() - from).toBeLessThan(3000);
    const hit = snapPoint({ cursor: P(11.02, 3.01), sheet, devices: [], zoom: 1 });
    expect(hit?.point.xIn).toBeCloseTo(11, 9);
    expect(hit?.point.yIn).toBeCloseTo(3, 9);
  });

  it("keeps a page's answer until a mark or a layer changes", () => {
    const sheet = pageWith([{ a: P(1, 1), b: P(3, 1) }, { a: P(1, 5), b: P(3, 5) }]);
    const first = geometryForSnap({ sheet, devices: [] });
    expect(geometryForSnap({ sheet: { ...sheet }, devices: [] })).toBe(first);
    const moved = { ...sheet, shapes: [sheet.shapes[0]!, { ...sheet.shapes[1]!, geom: { ...sheet.shapes[1]!.geom, a: P(1, 7), b: P(3, 7) } }] } as Sheet;
    const ends = geometryForSnap({ sheet: moved, devices: [] }).endpoints;
    expect(ends).toContainEqual(P(1, 7));
    expect(ends).not.toContainEqual(P(1, 5));
    const layerId = sheet.shapes[0]!.layerId;
    const hidden = { ...sheet, layerStates: [{ layerId, hidden: true, locked: false }] } as Sheet;
    expect(geometryForSnap({ sheet: hidden, devices: [] }).endpoints).toEqual([]);
  });

  it("does not catch a Layer that a Layer Walk hides, and catches it again after", () => {
    const sheet = pageWith([{ a: P(1, 1), b: P(3, 1) }]);
    const states = sheet.layerStates;
    expect(geometryForSnap({ sheet, devices: [] }).endpoints).toHaveLength(2);
    setLayerWalkView({ states, hidden: new Map([[sheet.shapes[0]!.layerId, true]]) });
    try {
      expect(geometryForSnap({ sheet, devices: [] }).endpoints).toEqual([]);
    } finally {
      setLayerWalkView(null);
    }
    expect(geometryForSnap({ sheet, devices: [] }).endpoints).toHaveLength(2);
  });

  it("drops a point that lies on another, wherever the two fall", () => {
    const tol = 1e-7;
    for (const x of [0, 0.0001, 0.00005, -0.0001, 12.3456, 33.9999]) {
      expect(uniquePoints([P(x, 1), P(x + tol / 4, 1), P(x - tol / 4, 1), P(x + 0.001, 1)], tol)).toHaveLength(2);
    }
  });
});
