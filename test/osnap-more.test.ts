import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { geometryForSnap, snapPoint } from "../src/document/snap.ts";
import { DWELL_MS, Tracker, trackConfig } from "../src/document/snap-tracking.ts";
import { DEFAULT_SNAP_KINDS_OFF, isSnapKindOn, setSnapKindsOff } from "../src/document/snap-curves.ts";

const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function sheetWith(actions: PlotAction[]) {
  let doc = applyAction({ document: createProject({ name: "Snap Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  for (const action of actions) doc = applyAction({ document: doc, action });
  return findSheet(doc, "B1")!;
}

describe("Geometric center, Extension and Parallel (AutoCAD's object snaps)", () => {
  it("Geometric center lands on the centroid of a closed Polyline, not of its box", () => {
    // An L: a 4x2 bar along the bottom and a 2x2 block up the left. Area 12; centroid (5/3, 2/3) from (0,0) going down-right.
    const sheet = sheetWith([{ type: "drawPolygon", sheetId: "B1", points: [P(1, 1), P(5, 1), P(5, 3), P(3, 3), P(3, 5), P(1, 5)] }]);
    const gc = geometryForSnap({ sheet, devices: [] }).gcenters;
    expect(gc).toHaveLength(1);
    // Rings: the L is a 4x4 square less a 2x2 corner: centroid = (16*(3,3) - 4*(4,4)) / 12.
    expect(gc[0]!.xIn).toBeCloseTo(8 / 3, 9);
    expect(gc[0]!.yIn).toBeCloseTo(8 / 3, 9);
    const hit = snapPoint({ cursor: P(2.7, 2.7), sheet, devices: [] });
    expect(hit?.kind).toBe("gcenter");
  });

  it("an open Polyline or a Line has no Geometric center", () => {
    const sheet = sheetWith([
      { type: "drawPolyline", sheetId: "B1", points: [P(1, 1), P(5, 1), P(5, 3)] },
      { type: "drawLine", sheetId: "B1", a: P(1, 6), b: P(5, 6) },
    ]);
    expect(geometryForSnap({ sheet, devices: [] }).gcenters).toEqual([]);
  });

  it("the end of a Line carries the way it runs on, so resting there starts an Extension guide", () => {
    const sheet = sheetWith([{ type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(3, 1) }]);
    const hit = snapPoint({ cursor: P(3.01, 1), sheet, devices: [] });
    expect(hit?.kind).toBe("endpoint");
    expect(hit?.ext).toEqual([P(1, 0)]);
    const t = new Tracker();
    const cand = { at: hit!.point, kind: hit!.kind, ext: hit!.ext };
    t.hover(cand, 0);
    t.hover(cand, DWELL_MS + 10);
    t.hover(null, DWELL_MS + 20);
    // F11 off: only the Extension guide runs from the acquired end.
    const cfg = trackConfig({ otrack: false, polar: false, polarDeg: 90, extension: true });
    const track = t.track({ cursor: P(5, 1.03), aperture: 0.5, tol: 0.1, cfg, base: null });
    expect(track?.paths[0]?.kind).toBe("extension");
    expect(track?.point.xIn).toBeCloseTo(5, 9);
    expect(track?.point.yIn).toBeCloseTo(1, 9);
    // With Extension off, nothing.
    expect(t.track({ cursor: P(5, 1.03), aperture: 0.5, tol: 0.1, cfg: { ...cfg, extension: false }, base: null })).toBeNull();
  });

  it("Parallel takes a line's angle after a rest, then guides from the base point both ways, polar and tracking off", () => {
    const t = new Tracker();
    const base = P(0, 5);
    const line = { a: P(1, 1), b: P(4, 4), at: P(2, 2) };
    expect(t.hoverLine(line, base, 0)).toBe(true);
    expect(t.hoverLine(line, base, DWELL_MS + 10)).toBe(false);
    expect(t.parallel).not.toBeNull();
    t.hoverLine(null, base, DWELL_MS + 20);
    const cfg = trackConfig({ otrack: true, polar: true, polarDeg: 90, parallel: true });
    const paths = t.paths(cfg, base);
    expect(paths.map((p) => p.kind)).toEqual(["parallel", "parallel"]);
    const track = t.track({ cursor: P(2.02, 7), aperture: 0.5, tol: 0.1, cfg, base });
    expect(track?.paths[0]?.kind).toBe("parallel");
    expect(track!.point.xIn - base.xIn).toBeCloseTo(track!.point.yIn - base.yIn, 9);
    // A new base point (the next click) leaves the old angle behind.
    t.hoverLine(null, P(9, 9), DWELL_MS + 30);
    expect(t.parallel).toBeNull();
  });

  it("resting on the same line again lets the angle go", () => {
    const t = new Tracker();
    const base = P(0, 5);
    const line = { a: P(1, 1), b: P(4, 4), at: P(2, 2) };
    t.hoverLine(line, base, 0);
    t.hoverLine(line, base, DWELL_MS + 10);
    t.hoverLine(null, base, DWELL_MS + 20);
    t.hoverLine(line, base, DWELL_MS * 3);
    t.hoverLine(line, base, DWELL_MS * 4 + 10);
    expect(t.parallel).toBeNull();
  });

  it("Parallel starts off, as AutoCAD's OSMODE 4133 leaves it out", () => {
    expect(DEFAULT_SNAP_KINDS_OFF).toEqual(["parallel"]);
    expect(isSnapKindOn("parallel")).toBe(false);
    expect(isSnapKindOn("extension")).toBe(true);
    setSnapKindsOff([]);
    expect(isSnapKindOn("parallel")).toBe(true);
    setSnapKindsOff(DEFAULT_SNAP_KINDS_OFF);
  });
});

describe("single object snaps (AutoCAD's END, MID ... at a point prompt)", () => {
  it("only the named kind counts for the point, even if it is turned off in the running snaps; None takes none", async () => {
    const { setSnapOverride } = await import("../src/document/snap.ts");
    const { setSnapKindOn } = await import("../src/document/snap-curves.ts");
    const sheet = sheetWith([{ type: "drawLine", sheetId: "B1", a: P(1, 1), b: P(3, 1) }]);
    // Near the end and the middle at once (a tiny line on a far zoom): the running snaps take the end.
    const cursor = P(2.6, 1.02);
    expect(snapPoint({ cursor, sheet, devices: [], zoom: 0.05 })?.kind).toBe("endpoint");
    setSnapKindOn("midpoint", false);
    setSnapOverride("midpoint");
    expect(snapPoint({ cursor, sheet, devices: [], zoom: 0.05 })?.kind).toBe("midpoint");
    setSnapOverride("none");
    expect(snapPoint({ cursor, sheet, devices: [], zoom: 0.05 })).toBeNull();
    setSnapOverride(null);
    setSnapKindOn("midpoint", true);
    expect(snapPoint({ cursor, sheet, devices: [], zoom: 0.05 })?.kind).toBe("endpoint");
  });
});

describe("temporary track points (AutoCAD's TT)", () => {
  it("guide level and plumb from the + even with F11 off, and go once the pointer comes back over it", () => {
    const t = new Tracker();
    t.addTemp(P(2, 2));
    const cfg = trackConfig({ otrack: false, polar: false, polarDeg: 90 });
    const track = t.track({ cursor: P(5, 2.03), aperture: 0.5, tol: 0.1, cfg, base: null });
    expect(track?.paths[0]?.temp).toBe(true);
    expect(track?.point.yIn).toBeCloseTo(2, 9);
    // Still on the + where it was clicked: it stays until the pointer has left it.
    expect(t.touchTemps(P(2, 2), 0.5)).toBe(false);
    expect(t.touchTemps(P(4, 4), 0.5)).toBe(false);
    expect(t.touchTemps(P(2.1, 2), 0.5)).toBe(true);
    expect(t.temps).toEqual([]);
  });
});
