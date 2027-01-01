import { describe, expect, it } from "vitest";
import { CAMERA_LENSES, lensForProduct, lensZooms, type CameraLens } from "../src/document/typical-gen/camera-lens.ts";
import { CAMERAS } from "../src/document/typical-gen/camera-catalog.ts";
import { floorReachM, slantReachM, viewCone } from "../src/document/view-cone-geometry.ts";
import { DORI_PURPOSES, parseDeviceView, patchDeviceView, viewAngleDeg } from "../src/document/view-cone.ts";

const S22500 = lensForProduct("i-PRO WV-S22500-V3L")!;
/** 1/8" = 1'-0": paper inches per real inch. */
const EIGHTH = 1 / 8 / 12;
const M_TO_IN = 1 / 0.0254;

describe("view cone reach", () => {
  it("matches i-PRO's stencil: WV-S22500-V3L at 33 degrees and 100 px/m reaches 51.85 m", () => {
    expect(slantReachM(S22500, 33, 100)).toBeCloseTo(51.854, 2);
  });

  it("is shorter opened wide: 103 degrees reaches about 12.2 m", () => {
    expect(slantReachM(S22500, 103, 100)).toBeCloseTo(12.2, 1);
  });

  it("turns slant reach into floor reach with the mount height, and works with none", () => {
    const d = slantReachM(S22500, 33, 100);
    expect(floorReachM(S22500, 33, 100, 3)).toBeCloseTo(Math.sqrt(d * d - 9), 6);
    expect(floorReachM(S22500, 33, 100, null)).toBeCloseTo(d, 6);
    expect(floorReachM(S22500, 105, 250, 20)).toBe(0);
  });

  it("gives a fisheye a reach within 20% of i-PRO's (WV-S4556L at 5 m, 100 px/m: 6.85 m; Plot 5.8 m)", () => {
    const lens = lensForProduct("i-PRO WV-S4556L")!;
    const r = floorReachM(lens, 186, 100, 5);
    expect(r).toBeGreaterThan(6.85 * 0.8);
    expect(r).toBeLessThan(7.2);
    expect(floorReachM(lens, 186, 250, 20)).toBe(0);
  });

  it("keeps the DORI table in order of density", () => {
    expect(DORI_PURPOSES.map((p) => p.pxPerM)).toEqual([25, 62, 125, 250]);
  });
});

describe("view cone polygon", () => {
  const apex = { xIn: 5, yIn: 5 };

  it("puts the apex at the Device and the arc at reach, edges at heading +- angle/2", () => {
    const cone = viewCone({ lens: S22500, view: { zoomDeg: 33, headingDeg: 90, purpose: "observe" }, heightM: null, paperInPerWorldIn: EIGHTH, apex })!;
    const r = slantReachM(S22500, 33, 62) * M_TO_IN * EIGHTH;
    const ring = cone.polygons[0]!;
    expect(ring[0]).toEqual(apex);
    for (const pt of ring.slice(1)) expect(Math.hypot(pt.xIn - 5, pt.yIn - 5)).toBeCloseTo(r, 6);
    const first = ring[1]!;
    const deg = (Math.atan2(first.xIn - 5, -(first.yIn - 5)) * 180) / Math.PI;
    expect(deg).toBeCloseTo(90 - 16.5, 6);
    expect(cone.tip.xIn).toBeCloseTo(5 + r, 6);
    expect(cone.tip.yIn).toBeCloseTo(5, 6);
  });

  it("draws nothing without a plan scale", () => {
    expect(viewCone({ lens: S22500, view: undefined, heightM: 3, paperInPerWorldIn: null, apex })).toBeNull();
  });

  it("draws a fisheye as a circle and a four-head camera as four fans", () => {
    const fish = viewCone({ lens: lensForProduct("Verkada CF83-E")!, view: { headingDeg: 45 }, heightM: 3, paperInPerWorldIn: EIGHTH, apex })!;
    expect(fish.polygons).toHaveLength(1);
    expect(fish.polygons[0]!.some((pt) => pt.xIn === apex.xIn && pt.yIn === apex.yIn)).toBe(false);
    const quad = viewCone({ lens: lensForProduct("Verkada CH53-E")!, view: undefined, heightM: 3, paperInPerWorldIn: EIGHTH, apex })!;
    expect(quad.polygons).toHaveLength(4);
  });

  it("defaults to the widest angle and holds zoom inside the lens range", () => {
    expect(viewAngleDeg(S22500, undefined)).toBe(105);
    expect(viewAngleDeg(S22500, { zoomDeg: 10 })).toBe(33);
    expect(viewAngleDeg(S22500, { zoomDeg: 60 })).toBe(60);
  });
});

describe("lens data", () => {
  it("covers every camera Plot lists but the one left blank", () => {
    const keys = Object.values(CAMERAS).map((p) => `${p.maker} ${p.model}`);
    const missing = keys.filter((key) => !CAMERA_LENSES[key]);
    // The generic fisheye and bullet (P9, Q14) and the owner-furnished camera (N33) name no model, so no lens.
    expect(missing).toEqual(["Axis F1035-E", " ", " ", " OFE"]);
    for (const lens of Object.values(CAMERA_LENSES) as CameraLens[]) expect(lens.hPixels).toBeGreaterThan(0);
  });

  it("zooms only a varifocal lens", () => {
    expect(lensZooms(S22500)).toBe(true);
    expect(lensZooms(lensForProduct("Verkada CD43")!)).toBe(false);
    expect(lensZooms(lensForProduct("Axis M3068-P")!)).toBe(false);
  });
});

describe("stored view", () => {
  it("reads old files as no view and drops bad values", () => {
    expect(parseDeviceView(undefined)).toBeUndefined();
    expect(parseDeviceView({ headingDeg: "x", purpose: "stare" })).toBeUndefined();
    expect(parseDeviceView({ headingDeg: 370, purpose: "identify" })).toEqual({ headingDeg: 10, purpose: "identify" });
  });

  it("patches and clears settings", () => {
    const view = patchDeviceView(undefined, { headingDeg: -90, purpose: "detect" });
    expect(view).toEqual({ headingDeg: 270, purpose: "detect" });
    expect(patchDeviceView(view, { headingDeg: null, purpose: null })).toBeUndefined();
  });
});
