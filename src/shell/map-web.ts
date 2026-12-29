import { mercatorBox, parseLatLon, type LatLon, type TilePlan } from "../document/map-geo.ts";
import { footprintsFrom, overpassQuery, type Footprint, type MapSource } from "../document/map-sources.ts";

/**
 * Map backgrounds on the web and in the desktop app. There is no local app
 * there (src/node/map-api.ts), so the page asks the map services itself. All
 * of them take requests from any site; public/_headers lists each one. The
 * browser sends Plot's address as the Referer, which is what the
 * OpenStreetMap usage policies ask of a website.
 */

/** Switched on when Plot runs without its local app (demo-api.ts). */
export const mapsOnWeb = { on: false };

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
/** The main Overpass server, then one public mirror when it is down or busy. */
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const OFFLINE = "Plot can't reach the map service. Check your internet connection, then try again.";
const PLACE_BUSY = "OpenStreetMap did not answer. Try again in a minute, or type a latitude and longitude.";
/** OpenStreetMap asks for no more than one search a second. */
const PLACE_REST_MS = 1_500;
const PHOTO_BUSY = "The USGS photo service did not answer. Try again in a minute.";

async function ask(url: string, init: RequestInit, ms: number, silent: string): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  } catch {
    throw new Error(navigator.onLine === false ? OFFLINE : silent);
  }
}

export async function findPlaceOnWeb(text: string): Promise<LatLon & { label: string }> {
  const typed = parseLatLon(text);
  if (typed) return { ...typed, label: text };
  // One of its servers sometimes turns a search away that the next one answers, so ask twice (KAL-1016).
  const search = (): Promise<Response> => ask(`${NOMINATIM}?format=jsonv2&limit=1&q=${encodeURIComponent(text)}`, {}, 30_000, PLACE_BUSY);
  let reply = await search().catch((why: unknown) => {
    if (navigator.onLine === false) throw why;
    return null;
  });
  if (!reply?.ok) {
    await new Promise((resolve) => setTimeout(resolve, PLACE_REST_MS));
    reply = await search();
  }
  if (!reply.ok) throw new Error(PLACE_BUSY);
  const first = ((await reply.json()) as { lat?: string; lon?: string; display_name?: string }[])[0];
  if (!first?.lat || !first.lon) {
    throw new Error("Plot can't find that address. Add the town and state, or type a latitude and longitude.");
  }
  return { lat: Number(first.lat), lon: Number(first.lon), label: first.display_name ?? text };
}

export async function fetchOutlineOnWeb(at: LatLon): Promise<Footprint[]> {
  let busy = false;
  for (const server of OVERPASS) {
    try {
      const reply = await ask(server, { method: "POST", body: new URLSearchParams({ data: overpassQuery(at) }) }, 25_000, "");
      if (reply.ok) return footprintsFrom(await reply.json(), at);
      busy = reply.status === 429;
    } catch {
      // The next server may answer.
    }
  }
  if (navigator.onLine === false) throw new Error(OFFLINE);
  throw new Error(busy ? "OpenStreetMap is busy. Wait a minute, then try again." : "OpenStreetMap did not answer. Try again in a minute.");
}

/** Where to get the whole picture of `plan` in one request. */
export function photoUrl(source: MapSource, at: LatLon, plan: Pick<TilePlan, "z" | "widthPx" | "heightPx">): string {
  const box = mercatorBox(at, plan.z, plan.widthPx, plan.heightPx).map((n) => n.toFixed(3)).join(",");
  return `${source.tileUrl}?bbox=${box}&bboxSR=3857&imageSR=3857&size=${plan.widthPx},${plan.heightPx}&format=jpg&f=image`;
}

/** Off the map the service sends one flat color, not an error. */
export function isFlat(pixels: Uint8ClampedArray): boolean {
  for (let i = 4; i < pixels.length; i += 4) {
    for (let c = 0; c < 3; c += 1) if (Math.abs(pixels[i + c]! - pixels[c]!) > 4) return false;
  }
  return true;
}

/** The aerial photo `plan` describes. The service is often slow at first and quick once it has the spot, so ask up to three times. */
export async function fetchPhoto(source: MapSource, at: LatLon, plan: TilePlan): Promise<Blob> {
  const url = photoUrl(source, at, plan);
  let photo: Blob | null = null;
  for (let turn = 0; turn < 3 && !photo; turn += 1) {
    try {
      const reply = await ask(url, {}, 60_000, PHOTO_BUSY);
      if (reply.ok && (reply.headers.get("content-type") ?? "").startsWith("image/")) photo = await reply.blob();
    } catch (why) {
      if (turn === 2 || navigator.onLine === false) throw why;
    }
  }
  if (!photo) throw new Error(PHOTO_BUSY);
  const bitmap = await createImageBitmap(photo);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 24;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context?.drawImage(bitmap, 0, 0, 24, 24);
  bitmap.close();
  if (context && isFlat(context.getImageData(0, 0, 24, 24).data)) {
    throw new Error("There is no USGS photo of this spot. The photos cover the lower 48 states.");
  }
  return photo;
}
