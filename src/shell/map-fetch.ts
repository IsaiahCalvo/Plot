import { planTiles, type LatLon, type TilePlan } from "../document/map-geo.ts";
import type { Footprint, MapSource } from "../document/map-sources.ts";
import { fetchOutlineOnWeb, fetchPhoto, findPlaceOnWeb, mapsOnWeb } from "./map-web.ts";

/**
 * The desk's side of map backgrounds: it asks the local app (src/node/map-api.ts)
 * for the place, the tiles and the outline, and stitches the tiles into one
 * picture. On the web and in the desktop app there is no local app, so the
 * page asks the map services itself (map-web.ts).
 */

export const NO_LOCAL_APP = "Maps need the Plot app on your computer.";
const OFFLINE = "Plot can't reach the map service. Check your internet connection, then try again.";

/** Fetches JSON from the local map door, turning every failure into one plain sentence. */
async function askLocal<T>(url: string, init?: RequestInit): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(url, init);
  } catch {
    throw new Error(OFFLINE);
  }
  const json = (reply.headers.get("content-type") ?? "").includes("application/json");
  if (!json) {
    throw new Error(NO_LOCAL_APP);
  }
  const body = (await reply.json()) as T & { error?: string };
  if (!reply.ok) {
    throw new Error(body.error ?? OFFLINE);
  }
  return body;
}

export function findPlace(text: string): Promise<LatLon & { label: string }> {
  if (mapsOnWeb.on) return findPlaceOnWeb(text);
  return askLocal(`/api/map/find?q=${encodeURIComponent(text)}`);
}

export async function fetchOutline(at: LatLon): Promise<Footprint[]> {
  if (mapsOnWeb.on) return fetchOutlineOnWeb(at);
  return (await askLocal<{ footprints: Footprint[] }>(`/api/map/outline?lat=${at.lat}&lon=${at.lon}`)).footprints;
}

export async function mapKeySaved(): Promise<boolean> {
  return (await askLocal<{ saved: boolean }>("/api/map/key")).saved;
}

export async function saveMapKey(key: string): Promise<boolean> {
  const body = JSON.stringify({ key });
  return (await askLocal<{ saved: boolean }>("/api/map/key", { method: "POST", headers: { "Content-Type": "application/json" }, body })).saved;
}

export type MapPicture = { readonly plan: TilePlan; readonly bytesBase64: string; readonly mimeType: string };

async function tileBitmap(source: MapSource, z: number, x: number, y: number): Promise<ImageBitmap | null> {
  let reply: Response;
  try {
    reply = await fetch(`/api/map/tile?source=${source.id}&z=${z}&x=${x}&y=${y}`);
  } catch {
    throw new Error(OFFLINE);
  }
  if ((reply.headers.get("content-type") ?? "").includes("text/html")) {
    throw new Error(NO_LOCAL_APP);
  }
  if (!reply.ok) {
    if ((reply.headers.get("content-type") ?? "").includes("application/json")) {
      const why = ((await reply.json()) as { error?: string }).error;
      if (reply.status !== 404) throw new Error(why ?? OFFLINE);
    }
    return null;
  }
  return createImageBitmap(await reply.blob());
}

async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** The map picture around `at`: `widthM` by `heightM` ground meters, as one JPEG. */
export async function fetchMapPicture(source: MapSource, at: LatLon, widthM: number, heightM: number): Promise<MapPicture> {
  const plan = planTiles(at, widthM, heightM, source.maxZoom);
  if (mapsOnWeb.on) return { plan, bytesBase64: await base64Of(await fetchPhoto(source, at, plan)), mimeType: "image/jpeg" };
  const canvas = document.createElement("canvas");
  canvas.width = plan.widthPx;
  canvas.height = plan.heightPx;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Plot can't draw the map picture.");
  context.fillStyle = "#e6e6e6";
  context.fillRect(0, 0, canvas.width, canvas.height);
  let drawn = 0;
  // Six at a time, as a browser loads a web map.
  for (let i = 0; i < plan.tiles.length; i += 6) {
    const batch = plan.tiles.slice(i, i + 6);
    const bitmaps = await Promise.all(batch.map((tile) => tileBitmap(source, plan.z, tile.x, tile.y)));
    bitmaps.forEach((bitmap, k) => {
      if (!bitmap) return;
      context.drawImage(bitmap, batch[k]!.dx, batch[k]!.dy);
      bitmap.close();
      drawn += 1;
    });
  }
  if (drawn === 0) {
    throw new Error("The map service has no picture for this spot. Try another background.");
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("Plot can't save the map picture.");
  return { plan, bytesBase64: await base64Of(blob), mimeType: "image/jpeg" };
}
