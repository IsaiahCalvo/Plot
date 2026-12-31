import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPastFilter, isFilterPage } from "../src/suite/web-filter.ts";

const page = (status: number, type = "text/html; charset=utf-8") => new Response("<!DOCTYPE html><h1>Blocked</h1>", { status, headers: { "content-type": type } });

describe("a company's web filter that answers for our server (KAL-1016)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("knows its web page from the server's own answers", () => {
    for (const status of [200, 403, 404, 407]) expect(isFilterPage(page(status))).toBe(true);
    expect(isFilterPage(page(400, "application/json"))).toBe(false);
    expect(isFilterPage(new Response(null, { status: 204 }))).toBe(false);
    // A page with a 5xx is our own host in trouble: the sign-in library already waits that out.
    expect(isFilterPage(page(502))).toBe(false);
  });

  it("counts it as no connection, so nobody is signed out", async () => {
    vi.stubGlobal("fetch", async () => page(403));
    await expect(fetchPastFilter("https://x.test/auth/v1/token")).rejects.toThrow("Failed to fetch");
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 400, headers: { "content-type": "application/json" } }));
    expect((await fetchPastFilter("https://x.test/auth/v1/token")).status).toBe(400);
  });
});
