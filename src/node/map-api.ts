import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { parseLatLon } from "../document/map-geo.ts";
import { footprintsFrom, MAP_SOURCES, overpassQuery, tileUrl } from "../document/map-sources.ts";

/**
 * The local app's door to map services (map-sources.ts). The desk asks here,
 * not the services, so every request carries Plot's own User-Agent (the
 * OpenStreetMap usage policies ask for one) and an ArcGIS key never reaches
 * the page or a .plt. The in-browser test site has no such door.
 *
 * - GET /api/map/find?q=...       address or "lat, lon" -> a place (Nominatim: one request)
 * - GET /api/map/tile?source=&z=&x=&y=  one map tile, passed through
 * - GET /api/map/outline?lat=&lon=     building footprints near the place (Overpass: one request)
 * - GET/POST /api/map/key          whether a key is saved / save or clear it
 */

export const USER_AGENT = "Plot/0.1 (Eastern DataComm shop drawings; local desktop app)";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
/** The main Overpass server, then one public mirror when it is down or busy. */
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
export const MAP_SETTINGS_FILE = "Plot map settings.json";

type Send = (res: ServerResponse, status: number, body: unknown) => void;

function readKey(root: string): string {
  const file = path.join(root, MAP_SETTINGS_FILE);
  try {
    const value = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { arcgisKey?: unknown }).arcgisKey : "";
    return typeof value === "string" ? value.trim() : "";
  } catch {
    return "";
  }
}

function writeKey(root: string, key: string): void {
  const file = path.join(root, MAP_SETTINGS_FILE);
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(key ? { arcgisKey: key } : {}, null, 2)}\n`);
  renameSync(temp, file);
}

async function fetchWithin(url: string, init: RequestInit = {}, ms = 30_000): Promise<Response> {
  return fetch(url, { ...init, headers: { "User-Agent": USER_AGENT, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(ms) });
}

const OFFLINE = "Plot can't reach the map service. Check your internet connection, then try again.";

/** Handles a /api/map/ request; false when the URL is not one of these. */
export async function handleMapApi(input: { req: IncomingMessage; res: ServerResponse; url: string; root: string; send: Send; body: () => Promise<unknown> }): Promise<boolean> {
  const { req, res, root, send } = input;
  const url = new URL(input.url, "http://local");
  if (!url.pathname.startsWith("/api/map/")) return false;
  try {
    if (url.pathname === "/api/map/key") {
      if (req.method === "POST") {
        const body = (await input.body()) as { key?: unknown };
        writeKey(root, typeof body?.key === "string" ? body.key.trim() : "");
      }
      send(res, 200, { saved: readKey(root) !== "" });
      return true;
    }
    if (url.pathname === "/api/map/find") {
      const q = (url.searchParams.get("q") ?? "").trim();
      if (!q) {
        send(res, 400, { error: "Type an address, or a latitude and longitude." });
        return true;
      }
      const typed = parseLatLon(q);
      if (typed) {
        send(res, 200, { ...typed, label: q });
        return true;
      }
      const reply = await fetchWithin(`${NOMINATIM}?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`);
      const found = reply.ok ? ((await reply.json()) as { lat?: string; lon?: string; display_name?: string }[]) : [];
      const first = found[0];
      if (!first?.lat || !first.lon) {
        send(res, 404, { error: "Plot can't find that address. Add the town and state, or type a latitude and longitude." });
        return true;
      }
      send(res, 200, { lat: Number(first.lat), lon: Number(first.lon), label: first.display_name ?? q });
      return true;
    }
    if (url.pathname === "/api/map/tile") {
      const source = MAP_SOURCES.find((one) => one.id === url.searchParams.get("source"));
      const [z, x, y] = ["z", "x", "y"].map((name) => Number(url.searchParams.get(name)));
      if (!source || ![z, x, y].every((n) => Number.isInteger(n) && n! >= 0) || z! > source.maxZoom) {
        send(res, 400, { error: "That map tile is not one Plot asks for." });
        return true;
      }
      const key = readKey(root);
      if (source.needsKey && !key) {
        send(res, 403, { error: `${source.label} needs an ArcGIS key. Save one under Map background.` });
        return true;
      }
      const reply = await fetchWithin(tileUrl(source, z!, x!, y!, key));
      if (!reply.ok) {
        send(res, reply.status === 404 ? 404 : 502, { error: "The map service has no picture for this spot." });
        return true;
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", reply.headers.get("content-type") ?? "image/jpeg");
      res.end(Buffer.from(await reply.arrayBuffer()));
      return true;
    }
    if (url.pathname === "/api/map/outline") {
      const at = { lat: Number(url.searchParams.get("lat")), lon: Number(url.searchParams.get("lon")) };
      if (!Number.isFinite(at.lat) || !Number.isFinite(at.lon)) {
        send(res, 400, { error: "Find the place first." });
        return true;
      }
      let reply: Response | null = null;
      for (const server of OVERPASS) {
        try {
          reply = await fetchWithin(server, { method: "POST", body: new URLSearchParams({ data: overpassQuery(at) }) }, 25_000);
        } catch (error) {
          if (server === OVERPASS.at(-1)) throw error;
          continue;
        }
        if (reply.ok || (reply.status < 500 && reply.status !== 429)) break;
      }
      if (!reply || !reply.ok) {
        send(res, 502, { error: reply?.status === 429 ? "OpenStreetMap is busy. Wait a minute, then try again." : "OpenStreetMap did not answer. Try again in a minute." });
        return true;
      }
      send(res, 200, { footprints: footprintsFrom(await reply.json(), at) });
      return true;
    }
    send(res, 404, { error: "No such map request." });
    return true;
  } catch (error) {
    const offline = error instanceof TypeError || (error instanceof Error && /abort|timeout|fetch/i.test(error.name + error.message));
    send(res, offline ? 503 : 500, { error: offline ? OFFLINE : error instanceof Error ? error.message : OFFLINE });
    return true;
  }
}
