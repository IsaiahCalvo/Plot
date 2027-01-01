// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// The cases of crates/engine/src/snap/tracking.rs (relative polar, polar_snap, Shift-to-acquire) and snap.rs (APP), on plain data.
import { describe, expect, it } from "vitest";
import type { Point } from "../src/document/geom.ts";
import { DWELL_MS, Tracker, dirOf, lastLineDeg, polarSnap, trackConfig, type Track } from "../src/document/snap-tracking.ts";
import { DEFAULT_POLAR_SNAP_STEP, parseToolSettings, polarSnapStepIn, trackingSettings, defaultToolSettings } from "../src/document/tool-settings.ts";

const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const APERTURE = 0.5;
const TOL = 0.1;

describe("polar angles from the last line (CADCraft TrackConfig::relative_to)", () => {
  it("measures polar guides from the last line, and leaves guides from picked-up points on the page", () => {
    const cfg = trackConfig({ otrack: true, polar: true, polarDeg: 90, relative: true, lastDeg: 30 });
    expect(cfg.polarDegs).toEqual([30, 120, 210, 300]);
    expect(cfg.trackDegs).toEqual([0, 90, 180, 270]);
    expect(cfg.polarFrom).toBe(30);
  });

  it("stays on the page's angles with no last line, with the setting off, or with polar off", () => {
    expect(trackConfig({ otrack: true, polar: true, polarDeg: 90, relative: true, lastDeg: null }).polarDegs).toEqual([0, 90, 180, 270]);
    expect(trackConfig({ otrack: true, polar: true, polarDeg: 90, relative: false, lastDeg: 30 }).polarDegs).toEqual([0, 90, 180, 270]);
    const off = trackConfig({ otrack: true, polar: false, polarDeg: 90, relative: true, lastDeg: 30 });
    expect(off.polarDegs).toEqual([]);
    expect(off.polarFrom).toBeUndefined();
  });

  it("takes the last line's way only when the base point is where it ends", () => {
    const a = P(0, 0);
    const b = { xIn: Math.cos(Math.PI / 6), yIn: -Math.sin(Math.PI / 6) };
    expect(lastLineDeg(b, { a, b })).toBeCloseTo(30, 9);
    expect(lastLineDeg(P(5, 5), { a, b })).toBeNull();
    expect(lastLineDeg(a, { a, b: a })).toBeNull();
    expect(lastLineDeg(null, { a, b })).toBeNull();
    expect(lastLineDeg(b, null)).toBeNull();
  });

  it("slides along the guide square to an angled last line and names its angle to that line", () => {
    const base = P(2, 2);
    const cfg = trackConfig({ otrack: false, polar: true, polarDeg: 90, relative: true, lastDeg: 30 });
    const dir = dirOf(120);
    const cursor = P(base.xIn + dir.xIn * 3 + 0.02, base.yIn + dir.yIn * 3);
    const t = new Tracker().track({ cursor, aperture: APERTURE, tol: TOL, cfg, base });
    expect(t?.paths).toHaveLength(1);
    expect(t?.paths[0]?.deg).toBeCloseTo(120, 9);
    expect(t?.paths[0]?.relDeg).toBeCloseTo(90, 9);
  });

  it("a guide straight on from the last line reads 0°, not 360°", () => {
    const cfg = trackConfig({ otrack: false, polar: true, polarDeg: 45, relative: true, lastDeg: 359.99999999 });
    const paths = new Tracker().paths(cfg, P(0, 0));
    expect(paths[0]?.relDeg).toBe(0);
  });
});

describe("PolarSnap (CADCraft polar_snap)", () => {
  const ray = { kind: "polar" as const, from: P(1, 1), dir: P(1, 0), deg: 0, snap: null };
  const on = (x: number): Track => ({ point: P(x, 1), paths: [ray], object: false });

  it("moves a point on one guide to the nearest whole step from where the guide starts", () => {
    expect(polarSnap(on(3.3), 1)?.point).toEqual(P(3, 1));
    expect(polarSnap(on(3.6), 1)?.point).toEqual(P(4, 1));
    expect(polarSnap(on(1.6), 0.25)?.point.xIn).toBeCloseTo(1.5, 12);
  });

  it("goes at least one step out along a ray", () => {
    expect(polarSnap(on(1.1), 1)?.point).toEqual(P(2, 1));
  });

  it("leaves crossings, a guide meeting a line, and a bad step alone", () => {
    const other = { ...ray, from: P(3, 0), dir: P(0, 1), deg: 270 };
    expect(polarSnap({ point: P(3, 1), paths: [ray, other], object: false }, 1)).toBeNull();
    expect(polarSnap({ ...on(3.3), object: true }, 1)).toBeNull();
    expect(polarSnap(on(3.3), 0)).toBeNull();
    expect(polarSnap(on(3.3), Number.NaN)).toBeNull();
    expect(polarSnap(null, 1)).toBeNull();
  });

  it("keeps the guide, so a typed length still runs from where it starts", () => {
    expect(polarSnap(on(3.3), 1)?.paths).toEqual([ray]);
  });
});

describe("Shift-to-acquire (CADCraft Tracker::hover with shift_acquire)", () => {
  const cand = { at: P(1, 1), kind: "endpoint" as const };

  it("picks a point up at once, and resting on it then does not let it go", () => {
    const t = new Tracker();
    t.acquireNow(cand);
    expect(t.acquired.map((a) => a.at)).toEqual([P(1, 1)]);
    expect(t.hover(cand, 0)).toBe(false);
    t.hover(cand, DWELL_MS + 50);
    expect(t.acquired).toHaveLength(1);
  });

  it("a second press on the same point lets it go", () => {
    const t = new Tracker();
    t.acquireNow(cand);
    t.acquireNow(cand);
    expect(t.acquired).toEqual([]);
  });

  it("drops a rest in progress, so the dwell does not toggle it back", () => {
    const t = new Tracker();
    expect(t.hover(cand, 0)).toBe(true);
    t.acquireNow(cand);
    t.hover(cand, DWELL_MS + 10);
    expect(t.acquired).toHaveLength(1);
  });

  it("ignores a point that is not on the page", () => {
    const t = new Tracker();
    t.acquireNow({ at: P(Number.NaN, 1), kind: "endpoint" });
    expect(t.acquired).toEqual([]);
  });
});

describe("the settings", () => {
  it("are off until he turns them on, with the 1' (1/8\") step", () => {
    const now = trackingSettings(defaultToolSettings());
    expect(now.polarRelative).toBe(false);
    expect(now.polarSnap).toBe(false);
    expect(now.polarSnapStep).toBe(DEFAULT_POLAR_SNAP_STEP);
  });

  it("read back from his file, and a bad step is dropped", () => {
    const back = parseToolSettings({ polarRelative: true, polarSnap: true, polarSnapStep: 3 });
    expect(trackingSettings(back)).toMatchObject({ polarRelative: true, polarSnap: true, polarSnapStep: 3 });
    for (const bad of [7, -1, 1.5, "2", null]) expect(parseToolSettings({ polarSnapStep: bad }).polarSnapStep).toBeUndefined();
    expect(parseToolSettings({ polarRelative: "yes", polarSnap: 1 })).not.toHaveProperty("polarRelative");
  });

  it("a step is real feet through the Drawing Scale, else paper inches", () => {
    // 1/8" = 1'-0": 1/96 paper inch per real inch, so 1' is 1/8" of paper and 5' is 5/8".
    expect(polarSnapStepIn(1, 1 / 96)).toBeCloseTo(0.125, 12);
    expect(polarSnapStepIn(3, 1 / 96)).toBeCloseTo(0.625, 12);
    expect(polarSnapStepIn(1, null)).toBe(0.125);
    expect(polarSnapStepIn(4, null)).toBe(1);
    expect(polarSnapStepIn(99, null)).toBe(0.125);
  });
});
