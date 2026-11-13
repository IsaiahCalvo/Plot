import { describe, expect, it } from "vitest";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { floorReachM, viewCone } from "../src/document/view-cone-geometry.ts";
import { patchDeviceView } from "../src/document/view-cone.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { beyondFtOf, deviceRunOn, parsePathway, pathwayLabel, trunkBeyondIn, type Pathway } from "../src/document/pathways.ts";
import { switchFor } from "../src/document/wall-fields/catalog.ts";
import { EDC_MOUNT_CAMERAS } from "../src/document/typical-gen/presets/camera-mounts.ts";

/** Shared gap S12 (Noor-Ul-Iman, 06-noor-ul-iman.md): items 1, 4, 5, 6, 9 and 10. */

const S22500 = lensForProduct("i-PRO WV-S22500-V3L")!;
const EIGHTH = 1 / 8 / 12;
const M_TO_IN = 1 / 0.0254;

const run = (id: string, points: [number, number][], toLabel = "MDF", deviceIds: string[] = []): Pathway =>
  ({ id, kind: "homeRun", layerId: "layer-pathways", points: points.map(([xIn, yIn]) => ({ xIn, yIn })), toLabel, deviceIds }) as unknown as Pathway;

const sheet = (pathways: Pathway[]) => ({
  id: "B1",
  pathways,
  layerStates: [],
  viewport: { drawingScale: null, underlay: { source: { page: 1 }, pageScales: [{ page: 1, label: "", paperInPerWorldIn: EIGHTH, worldInches: 1, a: { u: 0, v: 0 }, b: { u: 1, v: 0 } }] } },
}) as never;

describe("home runs into one closet (S12 items 4, 5)", () => {
  it("prints one TO MDF for runs that end at the same closet", () => {
    const labels = pathwayScene(sheet([run("a", [[1, 5], [10, 5]]), run("b", [[10, 1], [10.3, 5]]), run("c", [[20, 1], [20, 5]])])).map((d) => d.labels.length);
    expect(labels).toEqual([1, 0, 1]);
  });

  it("chains a branch drawn onto a trunk on to the closet, and drops its own label", () => {
    const trunk = run("t", [[1, 5], [11, 5]]);
    const branch = run("b", [[4, 1], [4, 5]], "MDF", ["d1"]);
    expect(trunkBeyondIn([trunk, branch], branch)).toBeCloseTo(7, 6);
    const device = { id: "d1", placement: { kind: "placed", sheetId: "B1", xIn: 4, yIn: 1, widthIn: 0.3, heightIn: 0.3 } } as const;
    const length = deviceRunOn(sheet([trunk, branch]), device)!.lengthFt!;
    // 4 in of branch and 7 in of trunk at 1/8" = 1'-0" is 88 ft, plus slack.
    expect(length).toBeGreaterThanOrEqual(88);
    expect(length).toBeLessThan(100);
    expect(pathwayScene(sheet([trunk, branch]))[1]!.labels).toEqual([]);
  });
});

describe("a home run that leaves a cropped plan (Hoboken Jackson St)", () => {
  const device = { id: "d1", placement: { kind: "placed", sheetId: "B1", xIn: 4, yIn: 1, widthIn: 0.3, heightIn: 0.3 } } as const;

  it("adds the feet typed for the part off the Sheet, and says so", () => {
    const plain = run("b", [[4, 1], [4, 5]], "MDF", ["d1"]);
    const cut = { ...plain, beyondFt: 150 } as Pathway;
    const drawn = deviceRunOn(sheet([plain]), device)!;
    const whole = deviceRunOn(sheet([cut]), device)!;
    expect(whole.lengthFt! - drawn.lengthFt!).toBe(150);
    expect(whole.label).toBe("Home run to MDF, 150 ft more off the Sheet");
    expect(pathwayLabel(plain)).toBe("Home run to MDF");
  });

  it("a branch takes its trunk's feet off the Sheet", () => {
    const trunk = { ...run("t", [[1, 5], [11, 5]]), beyondFt: 100 } as Pathway;
    const branch = run("b", [[4, 1], [4, 5]], "MDF", ["d1"]);
    expect(beyondFtOf([trunk, branch], branch)).toBe(100);
    expect(deviceRunOn(sheet([trunk, branch]), device)!.lengthFt! - deviceRunOn(sheet([run("t", [[1, 5], [11, 5]]), branch]), device)!.lengthFt!).toBe(100);
  });

  it("is kept in the job file for a home run only", () => {
    expect(parsePathway({ id: "a", kind: "homeRun", layerId: "layer-pathways", points: [{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 1 }], beyondFt: 150, deviceIds: [] })?.beyondFt).toBe(150);
    expect(parsePathway({ id: "a", kind: "conduit", layerId: "layer-pathways", points: [{ xIn: 1, yIn: 1 }, { xIn: 2, yIn: 1 }], beyondFt: 150, deviceIds: [] })?.beyondFt).toBeUndefined();
  });
});

describe("view cones (S12 item 6)", () => {
  const apex = { xIn: 5, yIn: 5 };

  it("stops at a drawn wall", () => {
    const wall: [{ xIn: number; yIn: number }, { xIn: number; yIn: number }] = [{ xIn: 6, yIn: 0 }, { xIn: 6, yIn: 10 }];
    const cone = viewCone({ lens: S22500, view: { zoomDeg: 33, headingDeg: 90 }, heightM: null, paperInPerWorldIn: EIGHTH, apex, walls: [wall] })!;
    for (const pt of cone.polygons[0]!.slice(1)) expect(pt.xIn).toBeLessThanOrEqual(6 + 1e-9);
  });

  it("stops at a typed reach", () => {
    const view = patchDeviceView({ zoomDeg: 33, headingDeg: 90 }, { reachFt: 20 })!;
    const cone = viewCone({ lens: S22500, view, heightM: null, paperInPerWorldIn: EIGHTH, apex })!;
    expect(cone.reachM).toBeCloseTo(20 / 3.28084, 6);
    expect(cone.tip.xIn).toBeCloseTo(5 + (20 / 3.28084) * M_TO_IN * EIGHTH, 6);
    expect(floorReachM(S22500, 33, 62, null)).toBeGreaterThan(cone.reachM);
    expect(patchDeviceView(view, { reachFt: null })).toEqual({ zoomDeg: 33, headingDeg: 90 });
  });
});

describe("library and gear (S12 items 1, 9, 10)", () => {
  it("has a CD63-E on the L-bracket, and no mount Typical names a Ditek it never buys", () => {
    const n18 = EDC_MOUNT_CAMERAS.find((spec) => spec.code === "N18")!;
    expect(n18.parts.map((part) => part.productId)).toEqual(expect.arrayContaining(["Verkada CD63-E", "Verkada ACC-MNT-LBRAC-1"]));
    for (const spec of EDC_MOUNT_CAMERAS) for (const cable of spec.cables) expect(cable.home ?? "").not.toMatch(/ditek/i);
  });

  it("gives eight cameras a 24-port switch", () => {
    expect(switchFor(undefined, 8).partNumber).toBe("JL677A");
    expect(switchFor(undefined, 30).partNumber).toBe("JL675A");
    expect(switchFor("meraki", 8).partNumber).toBe("MS130-24P");
  });
});
