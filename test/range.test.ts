import { describe, expect, it } from "vitest";
import { headingBetween, headingGap, insideAngle, rangeShape } from "../src/document/range-geometry.ts";
import { parseDeviceRange, patchDeviceRange } from "../src/document/range.ts";
import { partRole, reachForProduct } from "../src/document/radio-range.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

describe("rangeShape", () => {
  it("draws a full circle with no apex", () => {
    const ring = rangeShape({ xIn: 1, yIn: 1 }, 0, 360, 2);
    expect(ring.length).toBe(120);
    for (const pt of ring) expect(Math.hypot(pt.xIn - 1, pt.yIn - 1)).toBeCloseTo(2, 9);
  });

  it("draws a narrow beam as a wedge from the apex along the heading", () => {
    const ring = rangeShape({ xIn: 0, yIn: 0 }, 90, 2, 10);
    expect(ring[0]).toEqual({ xIn: 0, yIn: 0 });
    expect(ring.length).toBe(4);
    const mid = ring[2]!;
    expect(mid.xIn).toBeCloseTo(10, 6);
    expect(mid.yIn).toBeCloseTo(0, 6);
  });

  it("measures headings on the page: 0 up, 90 right, y down", () => {
    expect(headingBetween({ xIn: 0, yIn: 0 }, { xIn: 0, yIn: -1 })).toBeCloseTo(0);
    expect(headingBetween({ xIn: 0, yIn: 0 }, { xIn: 1, yIn: 0 })).toBeCloseTo(90);
    expect(headingBetween({ xIn: 0, yIn: 0 }, { xIn: 0, yIn: 1 })).toBeCloseTo(180);
    expect(headingGap(350, 10)).toBeCloseTo(20);
    expect(insideAngle({ xIn: 0, yIn: 0 }, 90, 10, { xIn: 5, yIn: 0.4 })).toBe(true);
    expect(insideAngle({ xIn: 0, yIn: 0 }, 90, 10, { xIn: 5, yIn: 1 })).toBe(false);
    expect(insideAngle({ xIn: 0, yIn: 0 }, 0, 360, { xIn: 5, yIn: 1 })).toBe(true);
  });
});

describe("device range record", () => {
  it("reads leniently and drops bad values", () => {
    expect(parseDeviceRange(undefined)).toBeUndefined();
    expect(parseDeviceRange({ kind: "cone", reachFt: -3, angleDeg: 0 })).toBeUndefined();
    expect(parseDeviceRange({ kind: "beam", reachFt: 500, angleDeg: 8, headingDeg: 370, linkTo: "d2" })).toEqual({ kind: "beam", reachFt: 500, angleDeg: 8, headingDeg: 10, linkTo: "d2" });
  });

  it("patches and clears, and refuses nonsense", () => {
    const one = patchDeviceRange(undefined, { reachFt: 60 });
    expect(one).toEqual({ reachFt: 60 });
    expect(patchDeviceRange(one, { reachFt: null })).toBeUndefined();
    expect(patchDeviceRange(undefined, { reachFt: 0 })).toEqual({ reachFt: 0 });
    expect(() => patchDeviceRange(undefined, { reachFt: -1 })).toThrow("Type the reach in feet");
    expect(() => patchDeviceRange(undefined, { angleDeg: 0 })).toThrow("beam width");
  });
});

describe("radio figures", () => {
  it("knows the makers' numbers", () => {
    expect(reachForProduct("Schlage PIM400-485")).toMatchObject({ role: "gateway", kind: "circle", reachFt: 200 });
    expect(reachForProduct("Schlage GWE")).toMatchObject({ reachFt: 30 });
    expect(reachForProduct("Ubiquiti AF60-LR")).toMatchObject({ role: "radio", kind: "beam", angleDeg: 1.6 });
    expect(reachForProduct("Nobody X1")).toBeNull();
  });

  it("reads a key row's role from its words", () => {
    expect(partRole("Zigbee Gateway")).toBe("gateway");
    expect(partRole("Wireless Panel Interface Module")).toBe("gateway");
    expect(partRole("Wireless Lockset with Card Reader")).toBe("lock");
    // M4's subtitle names the gateway, not a lock (CLI-E2E).
    expect(partRole("Wireless Lock Gateway")).toBe("gateway");
    expect(partRole("Point-to-Point Radio")).toBe("radio");
    expect(partRole("Telecom Outlet")).toBeNull();
  });

  it("finds coverage words only in the Typicals meant to have them", () => {
    const hits = builtinTypicalsLibrary()
      .typicals.filter((typical) => typical.parts.some((row) => partRole(row.description) !== null))
      .map((typical) => typical.id)
      .sort();
    // The Verkada WH52 wireless hub (I7) is a gateway too: its panic buttons pair with it by radio.
    // C5 and C8, Schlage wireless doors, list their gateway (KAL-622).
    expect(hits).toEqual(["lib-alarm-i7", "lib-door-c1", "lib-door-c2", "lib-door-c3", "lib-door-c4", "lib-door-c5", "lib-door-c8", "lib-misc-m10", "lib-misc-m12", "lib-misc-m15", "lib-misc-m16", "lib-misc-m17", "lib-misc-m18", "lib-misc-m19", "lib-misc-m4", "lib-misc-m8", "lib-misc-m9"]);
  });
});
