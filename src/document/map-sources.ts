import { localMeters, type LatLon } from "./map-geo.ts";

/**
 * Where a map background and a starter outline come from.
 *
 * Pictures are web map tiles. Esri's public World Imagery, Light Gray and
 * Streets tile services and the USGS National Map imagery (public domain) need
 * no key. A source with `needsKey` gets the ArcGIS key Isaiah saves in the
 * app (map-settings in the jobs root, never in a .plt); none needs it today,
 * so it is the hook for Esri services that do.
 *
 * The outline is a building footprint from OpenStreetMap (Overpass API). OSM
 * data is under the ODbL, so an outline from it carries `source: "osm"` and
 * prints "Outline from OpenStreetMap" beside it.
 */
export type MapSourceId = "esri-imagery" | "usgs-imagery" | "esri-light-gray" | "esri-streets" | "usgs-photo";

export type MapSource = {
  readonly id: MapSourceId;
  readonly label: string;
  /** {z}, {y}, {x} filled in per tile. */
  readonly tileUrl: string;
  readonly maxZoom: number;
  readonly needsKey: boolean;
};

const ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services";

export const MAP_SOURCES: readonly MapSource[] = [
  { id: "esri-imagery", label: "Aerial photo (Esri)", tileUrl: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, maxZoom: 19, needsKey: false },
  {
    id: "usgs-imagery",
    label: "Aerial photo (USGS)",
    tileUrl: "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}",
    maxZoom: 16,
    needsKey: false,
  },
  { id: "esri-light-gray", label: "Light gray map (Esri)", tileUrl: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, maxZoom: 16, needsKey: false },
  { id: "esri-streets", label: "Street map (Esri)", tileUrl: `${ESRI}/World_Street_Map/MapServer/tile/{z}/{y}/{x}`, maxZoom: 19, needsKey: false },
];

export const DEFAULT_MAP_SOURCE: MapSourceId = "esri-imagery";

/**
 * What Plot offers on the web and in the desktop app, where the page itself
 * asks the map services (map-web.ts). Only the USGS photo, which is public
 * domain: Esri's open tiles were cleared for EDC's own prints, not for a site
 * anyone can use. The photo comes as one picture of any piece of ground, about
 * a foot to two feet a pixel, so there are no tiles.
 */
export const WEB_MAP_SOURCES: readonly MapSource[] = [
  {
    id: "usgs-photo",
    label: "Aerial photo (USGS)",
    tileUrl: "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage",
    maxZoom: 19,
    needsKey: false,
  },
];

/**
 * The Underlay's file name for a map picture: "Map, Aerial photo.jpg". The
 * maker stays out of it, because a set that cannot draw the picture prints the
 * file name in its place, and no Esri credit prints anywhere (ruling 2026-10-02; bughunt 5).
 */
export function mapFileName(source: Pick<MapSource, "label">): string {
  return `Map, ${source.label.replace(/\s*\([^)]*\)\s*$/, "")}.jpg`;
}

/**
 * An Underlay file name as the set prints it: a map placed before bughunt 5
 * kept "Map, Aerial photo (Esri).jpg" in the job, so the maker's name comes
 * out here too (decisions audit 4). Any other file name is unchanged.
 */
export function printedUnderlayName(fileName: string): string {
  return fileName.replace(/\s*\((?:Esri|ArcGIS)\)(?=\.\w+$|$)/i, "");
}

export function mapSource(id: string): MapSource | null {
  return [...MAP_SOURCES, ...WEB_MAP_SOURCES].find((source) => source.id === id) ?? null;
}

export function tileUrl(source: MapSource, z: number, x: number, y: number, key?: string): string {
  const url = source.tileUrl.replace("{z}", String(z)).replace("{y}", String(y)).replace("{x}", String(x));
  return source.needsKey && key ? `${url}?token=${encodeURIComponent(key)}` : url;
}

/** Buildings within this many meters of the point are fetched; the one under it, or the nearest, is kept. */
export const FOOTPRINT_RADIUS_M = 150;

/** One Overpass request: every building way and multipolygon near the point, with its geometry. */
export function overpassQuery(at: LatLon, radiusM = FOOTPRINT_RADIUS_M): string {
  const near = `(around:${radiusM},${at.lat.toFixed(6)},${at.lon.toFixed(6)})`;
  return `[out:json][timeout:25];(way["building"]${near};relation["building"]${near};);out geom;`;
}

export type Ring = readonly { readonly x: number; readonly y: number }[];
/** A building footprint in meters east and south of the looked-up point. */
export type Footprint = { readonly outer: Ring; readonly inners: readonly Ring[]; readonly name: string };

type OsmNode = { lat: number; lon: number };
type OsmElement = {
  type?: string;
  tags?: Record<string, string>;
  geometry?: OsmNode[];
  members?: { type?: string; role?: string; geometry?: OsmNode[] }[];
};

function ringOf(origin: LatLon, nodes: readonly OsmNode[] | undefined): Ring | null {
  if (!Array.isArray(nodes) || nodes.length < 4) return null;
  const points = nodes.filter((n) => Number.isFinite(n?.lat) && Number.isFinite(n?.lon)).map((n) => localMeters(origin, n));
  const first = points[0];
  const last = points.at(-1);
  // OSM closes a ring by repeating its first node; Plot's Polygon closes itself.
  if (first && last && Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) points.pop();
  return points.length >= 3 ? points : null;
}

export function ringContains(ring: Ring, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function ringDistance(ring: Ring): number {
  if (ringContains(ring, 0, 0)) return 0;
  return Math.min(...ring.map((p) => Math.hypot(p.x, p.y)));
}

/**
 * The Overpass answer as footprints, nearest first: the building the point is
 * in, then the rest by distance. A multipolygon's inner rings are courtyards.
 */
export function footprintsFrom(answer: unknown, origin: LatLon): Footprint[] {
  const elements = (answer as { elements?: OsmElement[] } | null)?.elements;
  if (!Array.isArray(elements)) {
    throw new Error("OpenStreetMap sent an answer Plot can't read.");
  }
  const found: Footprint[] = [];
  for (const element of elements) {
    const name = element.tags?.name ?? "";
    if (element.type === "way") {
      const outer = ringOf(origin, element.geometry);
      if (outer) found.push({ outer, inners: [], name });
    } else if (element.type === "relation") {
      const members = element.members ?? [];
      const inners = members.filter((m) => m.role === "inner").map((m) => ringOf(origin, m.geometry)).filter((r): r is Ring => r !== null);
      for (const member of members.filter((m) => m.role === "outer")) {
        const outer = ringOf(origin, member.geometry);
        if (outer) found.push({ outer, inners: inners.filter((ring) => ringContains(outer, ring[0]!.x, ring[0]!.y)), name });
      }
    }
  }
  return found.sort((a, b) => ringDistance(a.outer) - ringDistance(b.outer));
}

/** The longest side's direction in degrees on the page (y down): the building's main axis. */
export function longestSideDeg(ring: Ring): number {
  let best = -1;
  let deg = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y);
    if (length > best) {
      best = length;
      deg = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
    }
  });
  return deg;
}
