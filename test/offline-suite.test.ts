import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** KAL-1016 (Survey's KAL-1038): an hour with no internet, and a Wi-Fi that gets its internet back and tells nobody. */
const USER = "11111111-1111-4111-8111-111111111111";
const session = (endsInMs: number) => JSON.stringify({
  access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 3600,
  expires_at: Math.floor((Date.now() + endsInMs) / 1000), user: { id: USER, email: "sam@example.com", user_metadata: {} },
});
const store = new Map<string, string>();
const answers = { server: "gone" as "gone" | "silent" | "back" };

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  store.clear();
  const localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { location: { hostname: "localhost", origin: "http://localhost", href: "http://localhost/" }, localStorage, addEventListener: () => undefined, removeEventListener: () => undefined });
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const stop = new AbortController();
    setTimeout(() => stop.abort(new DOMException("signal timed out", "TimeoutError")), ms);
    return stop.signal;
  });
  vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (answers.server === "gone") return Promise.reject(new TypeError("Failed to fetch"));
    if (answers.server === "silent") return new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    // Survey turns away a read with no sign-in: "permission denied".
    const signedIn = new Headers(init?.headers).get("authorization") === "Bearer a.b.c";
    if (url.includes("/rest/") && !signedIn) return Promise.resolve(new Response(JSON.stringify({ message: "permission denied for table projects" }), { status: 401, headers: { "Content-Type": "application/json" } }));
    const body = url.includes("/token") ? session(3_600_000) : url.includes("plot_my_projects") ? JSON.stringify([{ project_id: USER, name: "Oak Hall", role: "owner" }]) : "[]";
    return Promise.resolve(new Response(body, { status: 200, headers: { "Content-Type": "application/json" } }));
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });

async function start(endsInMs: number, server: typeof answers.server) {
  answers.server = server;
  store.set("kv_sb_auth", session(endsInMs));
  const account = await import("../src/suite/suite-account.ts");
  void account.startSuite();
  return account;
}

describe("the shared account with no server", () => {
  it("says Offline at once when the sign-in ran out, not after the client's 30 seconds of tries", async () => {
    const account = await start(-60_000, "gone");
    await vi.advanceTimersByTimeAsync(1_500);
    expect(account.suiteState()).toMatchObject({ email: "sam@example.com", online: false, problem: expect.stringMatching(/^Offline/) });
  });

  it("says Offline within 14 seconds on a Wi-Fi with no internet", async () => {
    const account = await start(3_600_000, "silent");
    await vi.advanceTimersByTimeAsync(14_000);
    expect(account.suiteState().problem).toMatch(/^Offline/);
  });

  it.each([["ran out", -60_000, 5_000], ["ran out", -60_000, 45_000], ["still holds", 3_600_000, 45_000]])("reads the lists again by itself when the server is back (the sign-in %s)", async (_, endsInMs, gone) => {
    const account = await start(endsInMs, "gone");
    // Past the half minute after which the client gives up on a sign-in and remembers it for a whole one.
    await vi.advanceTimersByTimeAsync(gone);
    expect(account.suiteState().online).toBe(false);
    answers.server = "back";
    await vi.advanceTimersByTimeAsync(31_000);
    expect(account.suiteState()).toMatchObject({ online: true, problem: "", projects: [{ name: "Oak Hall" }] });
  });

  it("never sends a read signed out while a sign-in is saved: Home would say it has no permission", async () => {
    const account = await start(-60_000, "gone");
    await vi.advanceTimersByTimeAsync(45_000);
    const asked = account.suiteRpc("plot_my_projects", {}) as Promise<{ error: { message: string } }>;
    answers.server = "back";
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await asked).error?.message ?? "").not.toMatch(/permission/);
  });

  it("gives a call that ran out of time the words of a lost connection", async () => {
    const account = await start(3_600_000, "silent");
    const asked = account.suiteRpc("plot_my_projects", {}) as Promise<{ error: { message: string } }>;
    await vi.advanceTimersByTimeAsync(120_000);
    expect((await asked).error.message).toMatch(/Failed to fetch/);
  });
});
