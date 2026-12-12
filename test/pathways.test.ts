import { describe, expect, it } from "vitest";
import {
  cableFeet,
  cableLengthText,
  deviceRunOn,
  devicesNearRoute,
  nearestOnPolyline,
  parsePathways,
  pathwayFeet,
  pathwayLabel,
  polylineLengthIn,
  polylineToBox,
  prunePathwayLinks,
  routeLengthIn,
  SLACK_FT,
  type Pathway,
} from "../src/document/pathways.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
/** 3/16" = 1'-0": one paper inch is 64 real inches, 5 1/3 ft. */
const SCALE = 3 / 16 / 12;
const placed = (id: string, xIn: number, yIn: number, sheetId = "B1") => ({
  id,
  placement: { kind: "placed" as const, sheetId, xIn, yIn, widthIn: 0.2, heightIn: 0.2 },
});
const homeRun = (deviceIds: string[]): Pathway => ({
  id: "hr",
  kind: "homeRun",
  layerId: "layer-pathways",
  points: [p(1, 1), p(5, 1), p(5, 4)],
  toLabel: "IDF-1",
  deviceIds,
});
const scaledSheet = (pathways: Pathway[]) => ({
  id: "B1",
  pathways,
  viewport: {
    drawingScale: null,
    underlay: { source: { page: 1 }, pageScales: [{ page: 1, label: '3/16" = 1\'-0"', paperInPerWorldIn: SCALE }] },
  } as never,
});

describe("pathway geometry", () => {
  it("measures a polyline on paper", () => {
    expect(polylineLengthIn([p(0, 0), p(3, 0), p(3, 4)])).toBe(7);
    expect(polylineLengthIn([p(0, 0)])).toBe(0);
  });

  it("finds the nearest point and how far along the route it sits", () => {
    const near = nearestOnPolyline([p(0, 0), p(4, 0), p(4, 4)], p(2, 1));
    expect(near.point).toEqual(p(2, 0));
    expect(near.distance).toBe(1);
    expect(near.alongIn).toBe(2);
    const corner = nearestOnPolyline([p(0, 0), p(4, 0), p(4, 4)], p(5, 3));
    expect(corner.point).toEqual(p(4, 3));
    expect(corner.alongIn).toBe(7);
  });

  it("runs a Device's cable to the route, then along it to the closet end", () => {
    // 1 in over to the route at x=2, then 2 in to the corner and 4 in down.
    expect(routeLengthIn([p(0, 0), p(4, 0), p(4, 4)], p(2, 1))).toBe(7);
    // A Device past the closet end still reaches it.
    expect(routeLengthIn([p(0, 0), p(4, 0)], p(4, 3))).toBe(3);
  });

  it("turns paper inches into feet with slack, rounded up", () => {
    // 6 paper inches at 3/16" = 32 ft, plus 10 ft slack.
    expect(cableFeet(6, SCALE)).toBe(32 + SLACK_FT);
    expect(cableFeet(6.01, SCALE)).toBe(43);
    expect(cableFeet(6, null)).toBeNull();
    expect(cableFeet(6, 0)).toBeNull();
    expect(cableFeet(0, SCALE, 0)).toBe(0);
    expect(pathwayFeet([p(0, 0), p(6, 0)], SCALE)).toBe(32);
    expect(pathwayFeet([p(0, 0), p(6, 0)], null)).toBeNull();
  });

  it("measures how near a route comes to a glyph", () => {
    const box = { xIn: 2, yIn: 2, widthIn: 1, heightIn: 1 };
    expect(polylineToBox([p(0, 2.5), p(5, 2.5)], box)).toBe(0);
    expect(polylineToBox([p(0, 3.1), p(5, 3.1)], box)).toBeCloseTo(0.1);
    expect(polylineToBox([p(0, 0), p(1, 0)], box)).toBeCloseTo(Math.hypot(1, 2));
  });

  it("links the Devices the route passes within 1/8 in of, on its own Sheet only", () => {
    const devices = [placed("a", 2, 1.15), placed("b", 2, 1.4), placed("c", 3, 1, "B2"), { id: "d", placement: { kind: "unplaced" as const } }];
    expect(devicesNearRoute([p(0, 1), p(5, 1)], devices, "B1")).toEqual(["a"]);
  });
});

describe("pathway words", () => {
  it("names each kind the way the Schedule shows it", () => {
    expect(pathwayLabel({ kind: "conduit", size: '3/4"' })).toBe('Conduit 3/4"');
    expect(pathwayLabel({ kind: "tray", size: '12"' })).toBe('Cable tray 12"');
    expect(pathwayLabel({ kind: "homeRun", toLabel: "IDF-1" })).toBe("Home run to IDF-1");
    expect(pathwayLabel({ kind: "homeRun" })).toBe("Home run");
    expect(pathwayLabel({ kind: "jHooks" })).toBe("J-hooks every 4 ft");
    expect(pathwayLabel({ kind: "jHooks", spacingFt: 5 })).toBe("J-hooks every 5 ft");
  });
});

describe("reading Pathways from a .plt", () => {
  it("keeps good entries and drops bad ones", () => {
    const good = { id: "x", kind: "conduit", points: [p(0, 0), p(1, 0)], size: ' 3/4" ', deviceIds: ["a", "a", 3] };
    const read = parsePathways([good, { id: "y", kind: "rope", points: [p(0, 0), p(1, 0)] }, { id: "z", kind: "tray", points: [p(0, 0)] }, null, good]);
    expect(read).toEqual([{ id: "x", kind: "conduit", layerId: "layer-pathways", points: [p(0, 0), p(1, 0)], size: '3/4"', deviceIds: ["a"] }]);
    expect(parsePathways(undefined)).toEqual([]);
    expect(parsePathways({})).toEqual([]);
  });
});

describe("a Device's cable run", () => {
  it("gives the length along its home run, with slack", () => {
    const sheet = scaledSheet([homeRun(["a"])]);
    // The Device sits 0.5 in under the route at x=3: 0.5 + 2 + 3 = 5.5 in, 29 1/3 ft, plus 10.
    const run = deviceRunOn(sheet, placed("a", 3, 1.5));
    expect(run?.lengthFt).toBe(40);
    expect(run?.label).toBe("Home run to IDF-1");
    expect(cableLengthText(run)).toBe("40 ft");
  });

  it("has no length on a plan with no scale, and no run when nothing serves it", () => {
    const sheet = { id: "B1", pathways: [homeRun(["a"])], viewport: { drawingScale: null, underlay: null } };
    expect(deviceRunOn(sheet, placed("a", 3, 1.5))?.lengthFt).toBeNull();
    expect(cableLengthText(deviceRunOn(sheet, placed("a", 3, 1.5)))).toBe("");
    expect(deviceRunOn(sheet, placed("b", 3, 1.5))).toBeNull();
  });

  it("measures along the home run and names every pathway that serves it", () => {
    const conduit: Pathway = { id: "c", kind: "conduit", layerId: "layer-pathways", points: [p(0, 0), p(1, 0)], size: '3/4"', deviceIds: ["a"] };
    const run = deviceRunOn(scaledSheet([conduit, homeRun(["a"])]), placed("a", 3, 1.5));
    expect(run?.pathwayId).toBe("hr");
    expect(run?.label).toBe('Conduit 3/4", Home run to IDF-1');
  });

  it("drops Devices that left the Sheet from every route", () => {
    const sheets = [{ ...scaledSheet([homeRun(["a", "b", "gone"])]) }];
    const pruned = prunePathwayLinks(sheets, [placed("a", 1, 1), placed("b", 1, 1, "B2")]);
    expect(pruned?.[0]?.pathways?.[0]?.deviceIds).toEqual(["a"]);
    expect(prunePathwayLinks(pruned!, [placed("a", 1, 1)])).toBeNull();
  });
});
