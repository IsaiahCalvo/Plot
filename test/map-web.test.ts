import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { localMeters, mercatorBox, metersPerPixel, planTiles } from "../src/document/map-geo.ts";
import { MAP_SOURCES, mapFileName, WEB_MAP_SOURCES } from "../src/document/map-sources.ts";
import { isFlat, photoUrl } from "../src/shell/map-web.ts";

const school = { lat: 40.8935, lon: -74.044 };

function latLonOf(x: number, y: number) {
  const r = 6378137;
  return { lat: (Math.atan(Math.sinh(y / r)) * 180) / Math.PI, lon: (x / r) * (180 / Math.PI) };
}

describe("map backgrounds on the web", () => {
  it("asks for exactly the ground the picture is placed as", () => {
    const plan = planTiles(school, 183, 118, 19);
    const [west, south, east, north] = mercatorBox(school, plan.z, plan.widthPx, plan.heightPx);
    const nw = localMeters(school, latLonOf(west, north));
    const se = localMeters(school, latLonOf(east, south));
    expect(se.x - nw.x).toBeCloseTo(plan.widthPx * metersPerPixel(school.lat, plan.z), 0);
    expect(se.y - nw.y).toBeCloseTo(118, 0);
    expect(nw.x + se.x).toBeCloseTo(0, 1);
    expect(nw.y + se.y).toBeCloseTo(0, 1);
  });

  it("gets the photo in one request, and only from a public domain source", () => {
    expect(WEB_MAP_SOURCES.map((source) => source.label)).toEqual(["Aerial photo (USGS)"]);
    expect(mapFileName(WEB_MAP_SOURCES[0]!)).toBe("Map, Aerial photo.jpg");
    expect(MAP_SOURCES).not.toContain(WEB_MAP_SOURCES[0]);
    const url = new URL(photoUrl(WEB_MAP_SOURCES[0]!, school, { z: 19, widthPx: 800, heightPx: 516 }));
    expect(url.searchParams.get("size")).toBe("800,516");
    expect(url.searchParams.get("bbox")!.split(",").map(Number).every(Number.isFinite)).toBe(true);
  });

  it("knows a flat picture (no photo there) from a real one", () => {
    expect(isFlat(new Uint8ClampedArray([255, 255, 255, 255, 254, 255, 255, 255]))).toBe(true);
    expect(isFlat(new Uint8ClampedArray([255, 255, 255, 255, 90, 100, 80, 255]))).toBe(false);
  });

  it("lets the page reach every map service it asks", () => {
    const code = readFileSync("src/shell/map-web.ts", "utf8");
    const hosts = [...code.matchAll(/"(https:\/\/[^/"]+)/g)].map((match) => match[1]!).concat(new URL(WEB_MAP_SOURCES[0]!.tileUrl).origin);
    expect(hosts).toHaveLength(4);
    const rules = [...readFileSync("public/_headers", "utf8").matchAll(/connect-src ([^;]+);/g)].map((match) => match[1]!);
    expect(rules).toHaveLength(3);
    for (const rule of rules) for (const host of hosts) expect(rule.split(" ")).toContain(host);
  });
});
