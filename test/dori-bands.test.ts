import { describe, expect, it } from "vitest";
import { isDisplayOnlyLayer, isLayerHidden, LAYER_DORI } from "../src/document/layers.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { floorReachM, viewCone } from "../src/document/view-cone-geometry.ts";

/** DORI bands inside a view cone (IEC 62676-4; polish plan item 12). */

const S22500 = lensForProduct("i-PRO WV-S22500-V3L")!;
const EIGHTH = 1 / 8 / 12;
const apex = { xIn: 10, yIn: 10 };

describe("DORI bands", () => {
  it("splits an Observe cone at the Identify and Recognize distances, nearest first", () => {
    const cone = viewCone({ lens: S22500, view: { zoomDeg: 33, purpose: "observe" }, heightM: 3, paperInPerWorldIn: EIGHTH, apex, bands: true })!;
    expect(cone.bands!.map((band) => band.purpose)).toEqual(["identify", "recognize"]);
    expect(cone.bands![0]!.reachM).toBeCloseTo(floorReachM(S22500, 33, 250, 3), 6);
    expect(cone.bands![1]!.reachM).toBeCloseTo(floorReachM(S22500, 33, 125, 3), 6);
    expect(cone.bands![1]!.reachM).toBeLessThan(cone.reachM);
    // Each band is the cone's own fan, cut shorter: same apex, same number of fans.
    expect(cone.bands![0]!.polygons).toHaveLength(cone.polygons.length);
    expect(cone.bands![0]!.polygons[0]![0]).toEqual(cone.polygons[0]![0]);
  });

  it("gives a Detect cone all three inner bands and an Identify cone none", () => {
    const detect = viewCone({ lens: S22500, view: { purpose: "detect" }, heightM: 3, paperInPerWorldIn: EIGHTH, apex, bands: true })!;
    expect(detect.bands!.map((band) => band.purpose)).toEqual(["identify", "recognize", "observe"]);
    const identify = viewCone({ lens: S22500, view: { purpose: "identify" }, heightM: 3, paperInPerWorldIn: EIGHTH, apex, bands: true })!;
    expect(identify.bands).toEqual([]);
  });

  it("leaves out a band the cone stops short of, and one out of reach from the mount height", () => {
    const recognizeFt = floorReachM(S22500, 33, 125, 3) * 3.28084;
    const short = viewCone({ lens: S22500, view: { zoomDeg: 33, purpose: "observe", reachFt: recognizeFt - 5 }, heightM: 3, paperInPerWorldIn: EIGHTH, apex, bands: true })!;
    expect(short.bands!.map((band) => band.purpose)).toEqual(["identify"]);
    // Wide open and 6 m up, Identify (250 px/m) never reaches the floor.
    const high = viewCone({ lens: S22500, view: { purpose: "observe" }, heightM: 6, paperInPerWorldIn: EIGHTH, apex, bands: true })!;
    expect(high.bands!.some((band) => band.purpose === "identify")).toBe(false);
  });

  it("works out no bands unless asked, and its Layer starts hidden and holds nothing", () => {
    expect(viewCone({ lens: S22500, view: undefined, heightM: 3, paperInPerWorldIn: EIGHTH, apex })!.bands).toBeUndefined();
    expect(isLayerHidden(undefined, LAYER_DORI)).toBe(true);
    expect(isDisplayOnlyLayer(LAYER_DORI)).toBe(true);
  });
});
