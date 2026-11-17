// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// Source: crates/engine/tests/snap_tracking.rs and temp_tracking.rs, driven on plain data instead of a session.
import { describe, expect, it } from "vitest";
import type { Point } from "../src/document/geom.ts";
import {
  DWELL_MS,
  MAX_ACQUIRED,
  Tracker,
  along,
  dirOf,
  lockPath,
  pointAlong,
  polarAngles,
  trackConfig,
  trackObjects,
  type TrackInput,
  type TrackObjects,
} from "../src/document/snap-tracking.ts";
import { defaultToolSettings, parseToolSettings, POLAR_STEPS, trackingSettings } from "../src/document/tool-settings.ts";

const APERTURE = 0.5;
const TOL = 0.1;
const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const close = (a: Point, b: Point, eps = 1e-9): boolean => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn) <= eps;
const square = trackConfig({ otrack: true, polar: false, polarDeg: 15 });

/** Rest on `at` long enough to acquire (or let go of) it, then move off, as the pointer does. */
function rest(t: Tracker, at: Point): void {
  t.hover({ at, kind: "endpoint" }, 0);
  t.hover({ at, kind: "endpoint" }, DWELL_MS + 10);
  t.hover(null, DWELL_MS + 20);
}

function input(cursor: Point, more: Partial<TrackInput> = {}): TrackInput {
  return { cursor, aperture: APERTURE, tol: TOL, cfg: square, base: null, ...more };
}

const line = (a: Point, b: Point): TrackObjects => ({ segments: [{ a, b }], circles: [] });

describe("object snap tracking (CADCraft's model)", () => {
  it("two acquired points snap where their guides cross, slide along one, and stop with F11 off", () => {
    const t = new Tracker();
    rest(t, P(10, 0));
    rest(t, P(20, 5));
    expect(t.acquired.map((a) => a.at)).toEqual([P(10, 0), P(20, 5)]);
    // Vertical from (10,0) meets horizontal from (20,5).
    const hit = t.track(input(P(10.05, 4.97)))!;
    expect(close(hit.point, P(10, 5))).toBe(true);
    expect(hit.paths).toHaveLength(2);
    expect(hit.paths.every((p) => p.kind === "alignment" && p.snap === "endpoint")).toBe(true);
    // Away from the crossing the pointer slides along the one guide it is near.
    const slide = t.track(input(P(10.04, 2)))!;
    expect(close(slide.point, P(10, 2))).toBe(true);
    expect(slide.paths).toHaveLength(1);
    expect(slide.paths[0]!.from).toEqual(P(10, 0));
    // Too far from every guide: nothing.
    expect(t.track(input(P(13, 2)))).toBeNull();
    // F11 off: acquired points send no guides.
    const off = trackConfig({ otrack: false, polar: false, polarDeg: 15 });
    expect(t.track(input(P(10.05, 4.97), { cfg: off }))).toBeNull();
  });

  it("a guide snaps where it crosses a drawn line, and only slides when nothing is given to cross", () => {
    const t = new Tracker();
    rest(t, P(10, 0));
    const objects = [line(P(5, 8), P(15, 8))];
    const hit = t.track(input(P(10.2, 8.1), { objects }))!;
    expect(close(hit.point, P(10, 8))).toBe(true);
    expect(hit.object).toBe(true);
    // Snap off (no objects): 0.2 off the guide is outside the tolerance, 0.05 slides.
    expect(t.track(input(P(10.2, 8.1)))).toBeNull();
    const slide = t.track(input(P(10.05, 8.1)))!;
    expect(slide.object).toBe(false);
    expect(close(slide.point, P(10, 8.1))).toBe(true);
  });

  it("drawn lines count before Devices, and a Wall's objects leave Devices out", () => {
    const t = new Tracker();
    rest(t, P(10, 0));
    const drawn = line(P(5, 8.3), P(15, 8.3));
    const device = line(P(5, 8), P(15, 8));
    const first = t.track(input(P(10.1, 8.1), { objects: [drawn, device] }))!;
    expect(close(first.point, P(10, 8.3))).toBe(true);
    const wall = t.track(input(P(10.15, 8.1), { objects: [line(P(50, 0), P(60, 0))] }));
    expect(wall).toBeNull();
  });

  it("polar guides follow the increment from the base point; acquired points track square unless told", () => {
    const t = new Tracker();
    const cfg = trackConfig({ otrack: true, polar: true, polarDeg: 30 });
    const base = P(0, 0);
    // 60° from the base point (y runs down the paper, so up is −y).
    const d60 = dirOf(60);
    const hit = t.track(input(P(d60.xIn * 10 + 0.03, d60.yIn * 10 - 0.02), { cfg, base }))!;
    expect(hit.paths[0]!.kind).toBe("polar");
    expect(hit.paths[0]!.deg).toBeCloseTo(60, 9);
    expect(Math.atan2(-hit.point.yIn, hit.point.xIn) * (180 / Math.PI)).toBeCloseTo(60, 9);
    // 17° is no multiple of 30.
    const d17 = dirOf(17);
    expect(t.track(input(P(d17.xIn * 10, d17.yIn * 10 + 0.03), { cfg, base }))).toBeNull();
    // Polar off: no guides from the base point.
    const noPolar = trackConfig({ otrack: true, polar: false, polarDeg: 30 });
    expect(t.track(input(P(d60.xIn * 10 + 0.03, d60.yIn * 10 - 0.02), { cfg: noPolar, base }))).toBeNull();
    // Acquired points track square; at every polar angle only with trackPolar.
    rest(t, P(50, 0));
    const d30 = dirOf(30);
    const c30 = P(50 + d30.xIn * 5 + 0.02, d30.yIn * 5 - 0.02);
    expect(t.track(input(c30, { cfg }))).toBeNull();
    expect(close(t.track(input(P(50.03, -4), { cfg }))!.point, P(50, -4))).toBe(true);
    const wide = trackConfig({ otrack: true, polar: true, polarDeg: 30, trackPolar: true });
    const tracked = t.track(input(c30, { cfg: wide }))!;
    expect(tracked.paths[0]!.kind).toBe("alignment");
    expect(tracked.paths[0]!.deg).toBeCloseTo(30, 9);
    // Measured from a base angle (ANGBASE; Plot's building axis).
    const turned = polarAngles(90, [], 10);
    expect(turned).toHaveLength(4);
    expect(turned[0]).toBeCloseTo(10, 9);
    expect(turned[1]).toBeCloseTo(100, 9);
    expect(polarAngles(15)).toHaveLength(24);
    expect(polarAngles(30, [17, 17, 390])).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 17]);
  });

  it("resting again lets go, nothing before the dwell, seven points at most", () => {
    const t = new Tracker();
    const at = P(10, 0);
    t.hover({ at, kind: "endpoint" }, 0);
    expect(t.hover({ at, kind: "endpoint" }, DWELL_MS / 2)).toBe(true);
    expect(t.acquired).toHaveLength(0);
    t.hover({ at, kind: "endpoint" }, DWELL_MS + 10);
    expect(t.acquired).toHaveLength(1);
    // Staying on it does not let it go.
    t.hover({ at, kind: "endpoint" }, 5000);
    t.hover({ at, kind: "endpoint" }, 10000);
    expect(t.acquired).toHaveLength(1);
    // Leaving and resting on it again does.
    t.hover(null, 11000);
    rest(t, at);
    expect(t.acquired).toHaveLength(0);
    for (let i = 0; i < 10; i += 1) t.toggle({ at: P(i, 0), kind: "endpoint" });
    expect(t.acquired).toHaveLength(MAX_ACQUIRED);
    expect(t.acquired[0]!.at).toEqual(P(3, 0));
    t.clear();
    expect(t.acquired).toHaveLength(0);
  });
});

describe("tracking settings, kept per user with the tool paint", () => {
  it("are on at 15° by default, and keep only what differs", () => {
    expect(trackingSettings(defaultToolSettings())).toEqual({ objectTrack: true, polarTrack: true, polarDeg: 15, ortho: false, polarRelative: false, polarSnap: false, polarSnapStep: 1 });
    const off = parseToolSettings({ objectTrack: false, polarTrack: false, polarDeg: 45 });
    expect(trackingSettings(off)).toEqual({ objectTrack: false, polarTrack: false, polarDeg: 45, ortho: false, polarRelative: false, polarSnap: false, polarSnapStep: 1 });
    expect(parseToolSettings({ objectTrack: "no", polarTrack: 0, polarDeg: 7 })).toEqual(defaultToolSettings());
    expect(parseToolSettings({ polarDeg: 15 }).polarDeg).toBeUndefined();
    expect(POLAR_STEPS).toContain(15);
  });

  it("drawn lines and Devices: a Wall's guides never cross a Device", () => {
    const sheet = { shapes: [], layerStates: undefined } as unknown as Parameters<typeof trackObjects>[0]["sheet"];
    expect(trackObjects({ sheet, devices: [], deviceSnap: "none" })).toHaveLength(1);
    expect(trackObjects({ sheet, devices: [], deviceSnap: "last" })).toHaveLength(2);
    expect(trackObjects({ sheet, devices: [], deviceSnap: "all" })).toHaveLength(1);
  });
});

describe("direct distance entry and the locked axis", () => {
  it("a distance typed on a guide is measured from the acquired point, not the base point", () => {
    const t = new Tracker();
    rest(t, P(5, 5));
    const slide = t.track(input(P(8, 5.04)))!;
    expect(close(slide.point, P(8, 5))).toBe(true);
    expect(along(slide)).toEqual({ from: P(5, 5), dir: dirOf(0) });
    expect(close(pointAlong(slide, 4)!, P(9, 5))).toBe(true);
    // At a crossing there is nothing to measure along.
    rest(t, P(9, 0));
    const cross = t.track(input(P(9.02, 5.03)))!;
    expect(cross.paths).toHaveLength(2);
    expect(pointAlong(cross, 4)).toBeNull();
    expect(pointAlong(slide, 0)).toBeNull();
    expect(pointAlong(slide, Number.NaN)).toBeNull();
  });

  it("with the segment locked square, an acquired point's guide stops it where they cross", () => {
    const t = new Tracker();
    rest(t, P(10, 3));
    // Locked to the page's 0° from (0,0): the vertical from (10,3) crosses it at (10,0).
    const lock = lockPath(P(0, 0), 0);
    const hit = t.trackOnLock(lock, input(P(10.2, 0.1)))!;
    expect(close(hit.point, P(10, 0))).toBe(true);
    expect(hit.paths[0]).toBe(lock);
    expect(t.trackOnLock(lock, input(P(12, 0.1)))).toBeNull();
    expect(lockPath(P(0, 0), -Math.PI / 2).deg).toBeCloseTo(90, 9);
  });

  it("hostile input never throws and never returns a point that is not finite", () => {
    const t = new Tracker();
    const cfg = trackConfig({ otrack: true, polar: true, polarDeg: 0.0001 });
    for (const a of [Number.NaN, Infinity, 1e300, -1e300, 0, 1e-300, 5, 10, -0]) t.toggle({ at: P(a, a), kind: "endpoint" });
    rest(t, P(10, 0));
    const objects = [{ segments: [{ a: P(0, 0), b: P(10, 0) }], circles: [{ cx: 5, cy: 5, r: 3 }] }];
    for (const x of [Number.NaN, Infinity, -Infinity, 1e308, -1e308, 0, 1e-300]) {
      for (const ap of [APERTURE, 0, -1, Number.NaN, Infinity, 1e300]) {
        for (const base of [null, P(x, 0), P(0, 0)]) {
          for (const cursor of [P(x, 0.5), P(10, x)]) {
            const r = t.track({ cursor, aperture: ap, tol: ap, cfg, base, objects });
            expect(r === null || (Number.isFinite(r.point.xIn) && Number.isFinite(r.point.yIn))).toBe(true);
          }
        }
        t.hover({ at: P(x, x), kind: "endpoint" }, x);
      }
    }
    expect(polarAngles(0)).toHaveLength(1);
    expect(polarAngles(1e-9, [Number.NaN], Number.NaN).length).toBeLessThanOrEqual(360);
    expect(polarAngles(1e-3).length).toBeLessThanOrEqual(360);
    expect(t.acquired.length).toBeLessThanOrEqual(MAX_ACQUIRED);
  });
});
