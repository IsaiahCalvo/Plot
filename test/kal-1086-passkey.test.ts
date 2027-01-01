import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as handOver from "../src/vendor/survey-feel/passkeyHandOver.js";

/** KAL-1086: "Sign in with a passkey" in the desktop app goes over the person's browser, and Plot loads again with the answer. */
const RETURN = "http://127.0.0.1:50123/0123456789abcdef01234567";
/** The accounts page's side of Survey's file, which Plot's types leave out. */
const readAsk = (handOver as unknown as { readPasskeyAsk(hash: string, allowed: (back: string) => string): { app: string; finished(token: string): string; cancelled(): string } }).readPasskeyAsk;
const signInReturn = vi.fn(async (_page: string) => RETURN);
const tab = new Map<string, string>();
const assign = vi.fn<(url: string) => void>();
const replaceState = vi.fn<(state: unknown, title: string, url: URL) => void>();
const fetched = vi.fn();

/** desktop/main.cjs loads Plot's page with what came back to the waiting address. */
function open(search = "", desktop: object | null = { platform: "darwin", signInReturn }): void {
  const href = `https://plot.example/${search}`;
  const storage = { getItem: (key: string) => tab.get(key) ?? null, setItem: (key: string, value: string) => void tab.set(key, value), removeItem: (key: string) => void tab.delete(key) };
  vi.stubGlobal("window", { location: { origin: "https://plot.example", hostname: "plot.example", href, search, assign }, history: { state: null, replaceState }, sessionStorage: storage, localStorage: storage, kalvoeDesktop: desktop ?? undefined });
}
const passkey = () => import("../src/suite/passkey.ts");
/** Leaves for the page and reads the ask there. */
async function leave() {
  open();
  expect(await (await passkey()).leaveForPasskey()).toBeNull();
  const url = new URL(assign.mock.lastCall![0]);
  expect(url.origin + url.pathname).toBe("https://accounts.kalvoe.com/passkey");
  return readAsk(url.hash, (back) => (back === RETURN ? back : ""));
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  tab.clear();
  vi.stubGlobal("fetch", fetched);
});
afterEach(() => vi.unstubAllGlobals());

it("comes back with the sign-in, once, and leaves nothing of it in the address", async () => {
  const ask = await leave();
  expect(ask.app).toBe("plot");
  expect(signInReturn).toHaveBeenCalledWith("https://plot.example/");
  open(new URL(ask.finished("a-refresh-token")).search);
  const { passkeyAnswer } = await passkey();
  expect(passkeyAnswer()).toEqual({ refreshToken: "a-refresh-token" });
  expect(String(replaceState.mock.lastCall![2])).toBe("https://plot.example/");
  expect(passkeyAnswer()).not.toHaveProperty("refreshToken");
});

it("says nothing when the person turned back, on the page or in the waiting window", async () => {
  const ask = await leave();
  open(new URL(ask.cancelled()).search);
  expect((await passkey()).passkeyAnswer()).toBeNull();
  expect(String(replaceState.mock.lastCall![2])).toBe("https://plot.example/");
  await leave();
  open();
  expect((await passkey()).passkeyAnswer()).toBeNull();
  expect(tab.size).toBe(0);
});

it("takes no sign-in that it didn't ask for", async () => {
  await leave();
  open("?code=c29tZW9uZS1lbHNlcw&state=another-ask");
  expect((await passkey()).passkeyAnswer()).toEqual({ problem: "That passkey didn't work. Try again, or sign in another way." });
  const { takePasskeyAnswer } = await import("../src/suite/suite-main.ts");
  expect(await takePasskeyAnswer()).toBeNull();
});

it("says so when there is no way out to the browser", async () => {
  signInReturn.mockRejectedValueOnce(new Error("no port"));
  open();
  expect(await (await passkey()).leaveForPasskey()).toBe("Could not open your browser. Try again.");
  expect(assign).not.toHaveBeenCalled();
});

it("shows the button once the server takes passkeys, and only in an app with the way out", async () => {
  const card = async (desktop: object | null, settings: object) => {
    vi.resetModules();
    open("", desktop);
    vi.stubGlobal("document", { querySelector: () => null, querySelectorAll: () => [] });
    fetched.mockImplementation(async () => Response.json(settings));
    const main = await import("../src/suite/suite-main.ts");
    main.showOAuthReturnError("https://plot.example/");
    await new Promise((done) => setTimeout(done, 50));
    return main.suiteDialogNow().includes("Sign in with a passkey");
  };
  expect(await card({ signInReturn }, { passkeys_enabled: true })).toBe(true);
  expect(String(fetched.mock.lastCall![0])).toMatch(/\/auth\/v1\/settings$/);
  expect(await card({ signInReturn }, {})).toBe(false);
  fetched.mockClear();
  expect(await card({ platform: "win32" }, { passkeys_enabled: true })).toBe(false);
  expect(await card(null, { passkeys_enabled: true })).toBe(false);
  expect(fetched).not.toHaveBeenCalled();
});
