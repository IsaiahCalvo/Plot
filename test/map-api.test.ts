import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleMapApi, MAP_SETTINGS_FILE, USER_AGENT } from "../src/node/map-api.ts";

type Reply = { status: number; body: unknown; type: string };

/** Runs one request through the map door with a fake response, and the given fetch. */
async function ask(url: string, method = "GET", body: unknown = {}, root = mkdtempSync(path.join(tmpdir(), "plot-map-"))): Promise<Reply> {
  const out: Reply = { status: 0, body: null, type: "" };
  const res = {
    statusCode: 0,
    setHeader: (_: string, value: string) => (out.type = value),
    end: (data: unknown) => {
      out.status = res.statusCode;
      out.body = data;
    },
  };
  const handled = await handleMapApi({
    req: { method } as never,
    res: res as never,
    url,
    root,
    send: (_res, status, json) => {
      out.status = status;
      out.body = json;
    },
    body: async () => body,
  });
  expect(handled).toBe(true);
  return out;
}

afterEach(() => vi.unstubAllGlobals());

describe("the local app's map door", () => {
  it("leaves other URLs to the rest of the API", async () => {
    const handled = await handleMapApi({ req: { method: "GET" } as never, res: {} as never, url: "/api/jobs", root: "/tmp", send: () => {}, body: async () => ({}) });
    expect(handled).toBe(false);
  });

  it("takes a typed latitude and longitude without asking anyone", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const reply = await ask("/api/map/find?q=40.88%2C%20-74.05");
    expect(reply.body).toMatchObject({ lat: 40.88, lon: -74.05 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("looks an address up once, with Plot's own User-Agent, and says plainly when it is not found", async () => {
    const fetch = vi.fn(async () => new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const reply = await ask("/api/map/find?q=nowhere%20at%20all");
    expect(reply.status).toBe(404);
    expect((reply.body as { error: string }).error).toBe("Plot can't find that address. Add the town and state, or type a latitude and longitude.");
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = (fetch.mock.calls[0] as unknown[])[1] as { headers: Record<string, string> };
    expect(init.headers["User-Agent"]).toBe(USER_AGENT);
    expect((await ask("/api/map/find?q=")).status).toBe(400);
  });

  it("says the connection is down when the service can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    const reply = await ask("/api/map/outline?lat=40.8&lon=-74");
    expect(reply.status).toBe(503);
    expect((reply.body as { error: string }).error).toMatch(/^Plot can't reach the map service/);
  });

  it("passes a tile through, and refuses one it would never ask for", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "image/jpeg" } })));
    const tile = await ask("/api/map/tile?source=esri-imagery&z=18&x=1&y=2");
    expect(tile.status).toBe(200);
    expect(tile.type).toBe("image/jpeg");
    expect((await ask("/api/map/tile?source=usgs-imagery&z=19&x=1&y=2")).status).toBe(400);
    expect((await ask("/api/map/tile?source=nope&z=1&x=1&y=2")).status).toBe(400);
  });

  it("keeps the ArcGIS key in the jobs root, never sending it back", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-map-"));
    expect((await ask("/api/map/key", "GET", {}, root)).body).toEqual({ saved: false });
    expect((await ask("/api/map/key", "POST", { key: " abc " }, root)).body).toEqual({ saved: true });
    expect(JSON.parse(readFileSync(path.join(root, MAP_SETTINGS_FILE), "utf8"))).toEqual({ arcgisKey: "abc" });
    expect((await ask("/api/map/key", "POST", { key: "" }, root)).body).toEqual({ saved: false });
  });
});
