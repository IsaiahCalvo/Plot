import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { localMeters, metersPerPixel, parseLatLon, planTiles, worldPx } from "../src/document/map-geo.ts";
import { footprintsFrom, longestSideDeg, mapSource, MAP_SOURCES, overpassQuery, tileUrl } from "../src/document/map-sources.ts";
import { frameWithoutMap, insideView, mapScaleFor, requireMapWidthFt, ringToViewport } from "../src/document/map-place.ts";
import { osmCreditAt } from "../src/document/print-fill.ts";
import type { Sheet } from "../src/document/sheet.ts";

type Doc = ReturnType<typeof createProject>;
const sheetOf = (document: Doc): Sheet => document.sections.find((section) => section.letter === "B")!.sheets[0]!;
const SCHOOL = { lat: 40.8856, lon: -74.0526 };

/** A square building 40 m on a side around SCHOOL, with a 10 m courtyard, as Overpass answers. */
function overpassAnswer(): unknown {
  const node = (dx: number, dy: number) => ({ lat: SCHOOL.lat - dy / 111320, lon: SCHOOL.lon + dx / (111320 * Math.cos((SCHOOL.lat * Math.PI) / 180)) });
  const square = (half: number, ox = 0, oy = 0) => [node(ox - half, oy - half), node(ox + half, oy - half), node(ox + half, oy + half), node(ox - half, oy + half), node(ox - half, oy - half)];
  return {
    elements: [
      { type: "way", tags: { building: "yes" }, geometry: square(5, 120, 0) },
      { type: "relation", tags: { building: "school", name: "Hackensack High" }, members: [{ type: "way", role: "outer", geometry: square(20) }, { type: "way", role: "inner", geometry: square(5) }] },
      { type: "node" },
    ],
  };
}

describe("map math", () => {
  it("reads a typed latitude and longitude, and leaves an address alone", () => {
    expect(parseLatLon("40.8856, -74.0526")).toEqual({ lat: 40.8856, lon: -74.0526 });
    expect(parseLatLon("40.8856 -74.0526")).toEqual({ lat: 40.8856, lon: -74.0526 });
    expect(parseLatLon("100 Example Road, Anytown")).toBeNull();
    expect(parseLatLon("95, 10")).toBeNull();
  });

  it("finds the tiles for a picture, sharp but under 3000 px", () => {
    const plan = planTiles(SCHOOL, 183, 122, 19);
    expect(plan.widthPx).toBeLessThanOrEqual(3000);
    expect(plan.widthPx * plan.mpp).toBeCloseTo(183, 0);
    expect(plan.z).toBe(19);
    const wide = planTiles(SCHOOL, 1500, 1000, 19);
    expect(wide.z).toBeLessThan(19);
    const covered = new Set(wide.tiles.map((t) => `${t.x}/${t.y}`));
    expect(covered.size).toBe(wide.tiles.length);
    expect(Math.min(...wide.tiles.map((t) => t.dx))).toBeLessThanOrEqual(0);
    expect(() => planTiles(SCHOOL, 0, 10, 19)).toThrow("width above 0");
  });

  it("agrees with itself: one pixel east is metersPerPixel on the ground", () => {
    const z = 18;
    const here = worldPx(SCHOOL, z);
    const east = localMeters(SCHOOL, { lat: SCHOOL.lat, lon: SCHOOL.lon + 0.001 });
    const there = worldPx({ lat: SCHOOL.lat, lon: SCHOOL.lon + 0.001 }, z);
    expect((there.x - here.x) * metersPerPixel(SCHOOL.lat, z)).toBeCloseTo(east.x, 0);
  });

  it("names every source plainly, and adds a key only where one is needed", () => {
    for (const source of MAP_SOURCES) expect(source.label).toMatch(/^[A-Z][a-z]/);
    const esri = mapSource("esri-imagery")!;
    expect(tileUrl(esri, 18, 5, 7, "secret")).toBe("https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/7/5");
    expect(tileUrl({ ...esri, needsKey: true }, 18, 5, 7, "a b")).toContain("?token=a%20b");
    expect(mapSource("google")).toBeNull();
  });
});

describe("the OpenStreetMap outline", () => {
  it("asks once, for buildings near the point, with geometry", () => {
    const query = overpassQuery(SCHOOL);
    expect(query).toContain('way["building"](around:150,40.885600,-74.052600)');
    expect(query).toContain("out geom;");
  });

  it("puts the building under the point first, with its courtyard", () => {
    const [school, shed] = footprintsFrom(overpassAnswer(), SCHOOL);
    expect(school!.name).toBe("Hackensack High");
    expect(school!.outer).toHaveLength(4);
    expect(school!.inners).toHaveLength(1);
    expect(shed!.outer).toHaveLength(4);
    expect(Math.abs(longestSideDeg(school!.outer)) % 90).toBeCloseTo(0, 3);
    expect(() => footprintsFrom({ nope: 1 }, SCHOOL)).toThrow("can't read");
    expect(footprintsFrom({ elements: [] }, SCHOOL)).toEqual([]);
  });

  it("lands at the Sheet's scale in the middle of the Viewport, or fits it with no scale", () => {
    const [school] = footprintsFrom(overpassAnswer(), SCHOOL);
    const view = { w: 30, h: 20 };
    const scaled = ringToViewport(school!.outer, frameWithoutMap(view, school!, 1 / 120));
    const side = scaled[1]!.xIn - scaled[0]!.xIn;
    expect(side).toBeCloseTo((40 * 39.3701) / 120, 1);
    const fitted = ringToViewport(school!.outer, frameWithoutMap(view, school!, null));
    expect(fitted[2]!.yIn - fitted[1]!.yIn).toBeCloseTo(12, 6);
    expect(insideView(fitted, view)).toBe(true);
    expect(insideView([{ xIn: -1, yIn: 2 }], view)).toBe(false);
  });

  it("picks a standard site scale that fits, and checks the width", () => {
    // 30 canvas inches print 13.75 in on 11x17 (2026-10-04): 600 ft fits at 1" = 50'-0", not 1" = 40'-0" (15 in).
    expect(mapScaleFor(30, 600 / 3.28084)!.label).toBe(`1" = 50'-0"`);
    expect(mapScaleFor(30, 50000)).toBeNull();
    expect(requireMapWidthFt("600 ft")).toBe(600);
    expect(() => requireMapWidthFt("10")).toThrow("from 100 to 5000 feet");
    expect(() => requireMapWidthFt("")).toThrow("feet");
  });

  it("keeps its OpenStreetMap mark in the .plt and prints the credit beside it", async () => {
    let document = applyAction({ document: createProject({ name: "OSM Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const ring = [{ xIn: 4, yIn: 4 }, { xIn: 10, yIn: 4 }, { xIn: 10, yIn: 9 }, { xIn: 4, yIn: 9 }];
    const plain = await renderIssuePdf(document);
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: ring, source: "osm" } });
    const shape = sheetOf(parsePlot(serializePlot(document))).shapes[0]!;
    expect(shape.geom.kind === "polyline" && shape.geom.source).toBe("osm");
    expect(osmCreditAt(shape)!.yIn).toBeGreaterThan(9);
    expect((await renderIssuePdf(document)).length).toBeGreaterThan(plain.length);
    const traced = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: ring } });
    expect(osmCreditAt(sheetOf(traced).shapes[1]!)).toBeNull();
  });
});

describe("Line up: match two points", () => {
  it("moves, turns and grows the pick so two points land on two points, in one step", () => {
    let document = applyAction({ document: createProject({ name: "Match" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    document = applyAction({ document, action: { type: "drawPolygon", sheetId: "B1", points: [{ xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 }, { xIn: 4, yIn: 3 }] } });
    const id = sheetOf(document).shapes[0]!.id;
    const items = [{ kind: "shape" as const, id }];
    // (2,2) -> (10,5) and (4,2) -> (10,9): twice as big, turned a quarter.
    document = applyAction({ document, action: { type: "editVerb", sheetId: "B1", edit: { verb: "match", items, from: [{ xIn: 2, yIn: 2 }, { xIn: 4, yIn: 2 }], to: [{ xIn: 10, yIn: 5 }, { xIn: 10, yIn: 9 }] } } });
    const geom = sheetOf(document).shapes[0]!.geom;
    const points = geom.kind === "polyline" ? geom.points : [];
    expect(points[0]!.xIn).toBeCloseTo(10, 9);
    expect(points[0]!.yIn).toBeCloseTo(5, 9);
    expect(points[1]!.xIn).toBeCloseTo(10, 9);
    expect(points[1]!.yIn).toBeCloseTo(9, 9);
    expect(points[2]!.xIn).toBeCloseTo(8, 9);
    expect(() =>
      applyAction({ document, action: { type: "editVerb", sheetId: "B1", edit: { verb: "match", items, from: [{ xIn: 2, yIn: 2 }, { xIn: 2, yIn: 2 }], to: [{ xIn: 1, yIn: 1 }, { xIn: 3, yIn: 3 }] } } }),
    ).toThrow("farther apart");
  });
});
