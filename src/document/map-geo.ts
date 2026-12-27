/**
 * Map backgrounds (map-sources.ts): the math that turns a place on Earth into
 * map tiles, pixels and feet. Web Mercator, the projection every web tile
 * service uses (Esri, USGS, OpenStreetMap): the world is a 256 px square at
 * zoom 0 and doubles with each zoom.
 */

export type LatLon = { readonly lat: number; readonly lon: number };

const TILE_PX = 256;
const EARTH_M = 6378137;
/** Ground meters per pixel at zoom 0 on the equator. */
const M_PER_PX_Z0 = (2 * Math.PI * EARTH_M) / TILE_PX;
export const FEET_PER_M = 3.28084;
export const INCHES_PER_M = 39.3701;

/**
 * "40.7128, -74.0060" or "40.7128 -74.0060" as a place, or null when the text
 * is not two numbers in range (then it is an address to look up).
 */
export function parseLatLon(text: string): LatLon | null {
  const match = text.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!(Math.abs(lat) <= 85) || !(Math.abs(lon) <= 180)) return null;
  return { lat, lon };
}

/** The place in world pixels at zoom `z`. */
export function worldPx(at: LatLon, z: number): { x: number; y: number } {
  const size = TILE_PX * 2 ** z;
  const sin = Math.sin((at.lat * Math.PI) / 180);
  return {
    x: ((at.lon + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

/** Ground meters one pixel covers at zoom `z` at this latitude. */
export function metersPerPixel(lat: number, z: number): number {
  return (M_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
}

export type TilePlan = {
  readonly z: number;
  /** Ground meters per pixel of the finished picture. */
  readonly mpp: number;
  readonly widthPx: number;
  readonly heightPx: number;
  /** Each tile and where its corner lands on the finished picture. */
  readonly tiles: readonly { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number }[];
};

/** The ground a `widthPx` by `heightPx` picture centered on `at` covers at zoom `z`, in Web Mercator meters: west, south, east, north. */
export function mercatorBox(at: LatLon, z: number, widthPx: number, heightPx: number): [number, number, number, number] {
  const half = Math.PI * EARTH_M;
  const step = M_PER_PX_Z0 / 2 ** z;
  const middle = worldPx(at, z);
  const x = middle.x * step - half;
  const y = half - middle.y * step;
  return [x - (widthPx / 2) * step, y - (heightPx / 2) * step, x + (widthPx / 2) * step, y + (heightPx / 2) * step];
}

/** Most pixels across the finished picture: sharp on an Arch D sheet, still a quick download. */
export const MAX_PICTURE_PX = 3000;

/**
 * The tiles for a picture `widthM` by `heightM` ground meters centered on
 * `at`, at the sharpest zoom the service has that keeps the picture under
 * MAX_PICTURE_PX across.
 */
export function planTiles(at: LatLon, widthM: number, heightM: number, maxZoom: number): TilePlan {
  if (!(widthM > 0) || !(heightM > 0)) {
    throw new Error("The map needs a width above 0.");
  }
  let z = maxZoom;
  while (z > 1 && widthM / metersPerPixel(at.lat, z) > MAX_PICTURE_PX) z -= 1;
  const mpp = metersPerPixel(at.lat, z);
  const widthPx = Math.max(1, Math.round(widthM / mpp));
  const heightPx = Math.max(1, Math.round(heightM / mpp));
  const middle = worldPx(at, z);
  const left = middle.x - widthPx / 2;
  const top = middle.y - heightPx / 2;
  const tiles: { x: number; y: number; dx: number; dy: number }[] = [];
  const last = 2 ** z - 1;
  for (let ty = Math.floor(top / TILE_PX); ty <= Math.floor((top + heightPx - 1) / TILE_PX); ty += 1) {
    for (let tx = Math.floor(left / TILE_PX); tx <= Math.floor((left + widthPx - 1) / TILE_PX); tx += 1) {
      if (ty < 0 || ty > last) continue;
      const x = ((tx % (last + 1)) + last + 1) % (last + 1);
      tiles.push({ x, y: ty, dx: Math.round(tx * TILE_PX - left), dy: Math.round(ty * TILE_PX - top) });
    }
  }
  return { z, mpp, widthPx, heightPx, tiles };
}

/** The place `x` meters east and `y` meters south of `origin`: localMeters run backward. */
export function offsetLatLon(origin: LatLon, x: number, y: number): LatLon {
  const k = (Math.PI / 180) * EARTH_M;
  return { lat: origin.lat - y / k, lon: origin.lon + x / (k * Math.cos((origin.lat * Math.PI) / 180)) };
}

/**
 * Meters east and south of `origin`, flat-Earth: within a school campus the
 * error is far under an inch. South is +y, as y runs down the page.
 */
export function localMeters(origin: LatLon, at: LatLon): { x: number; y: number } {
  const k = (Math.PI / 180) * EARTH_M;
  return {
    x: (at.lon - origin.lon) * k * Math.cos((origin.lat * Math.PI) / 180),
    y: -(at.lat - origin.lat) * k,
  };
}
