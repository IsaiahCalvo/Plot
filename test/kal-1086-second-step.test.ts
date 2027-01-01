import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { passwordBlockHtml } from "../src/shell/settings-password.ts";
import { generalHtml } from "../src/shell/settings-window.ts";
import { secondStepWords } from "../src/suite/auth-flow.ts";
import { authDialogHtml, type AuthDialog } from "../src/suite/auth-form.ts";

/** KAL-1086: with two-step sign-in on, a right password is only half a sign-in until the code from the phone is in. */
const USER = "11111111-1111-4111-8111-111111111111";
const EMAIL = "sam@example.com";
const factor = (id: string, status = "verified") => ({ id, status, factor_type: "totp" });
const claims = (body: object) => `h.${Buffer.from(JSON.stringify({ sub: USER, ...body })).toString("base64url")}.s`;
const HALF = claims({ aal: "aal1", amr: [{ method: "password" }] });
const WHOLE = claims({ aal: "aal2", amr: [{ method: "totp" }] });
const session = (access_token: string, factors: object[] = [factor("app-1")]) => ({
  access_token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: USER, email: EMAIL, user_metadata: {}, app_metadata: {}, factors },
});

const cookies = new Map<string, string>();
const store = new Map<string, string>();
/** What the sign-in server got, as "path" lines, and how it answers one of them. */
let asked: string[] = [];
let answer: (path: string, body: Record<string, unknown>) => unknown = () => undefined;
const refuse = (status: number, code: string) => new Response(JSON.stringify({ code, error_code: code, msg: code, message: code }), { status });

function openAt(hostname: string, more: object = {}): void {
  const href = `https://${hostname}/`;
  const localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
  const window = { location: { protocol: "https:", hostname, origin: `https://${hostname}`, href, search: "", assign: vi.fn() }, navigator: { onLine: true, userAgent: "Chrome" }, localStorage, sessionStorage: localStorage, addEventListener() {}, removeEventListener() {}, setInterval: () => 0, ...more };
  vi.stubGlobal("window", Object.assign(window, { top: window }));
  vi.stubGlobal("localStorage", localStorage);
}
const save = (value: object | null) => value ? store.set("kv_sb_auth", JSON.stringify(value)) : store.delete("kv_sb_auth");
const saved = () => JSON.parse(store.get("kv_sb_auth") ?? "null") as { access_token: string } | null;
const account = () => import("../src/suite/suite-account.ts");

beforeEach(() => {
  vi.resetModules();
  cookies.clear();
  store.clear();
  asked = [];
  answer = () => undefined;
  openAt("plot.example");
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const path = url.pathname.replace(/^\/(auth|rest|functions)\/v1/, "") + (url.searchParams.get("grant_type") ?? "");
    asked.push(path);
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    const said = answer(path, body);
    if (said instanceof Response) return said;
    return Response.json(said ?? (path.includes("/challenge") ? { id: "challenge", expires_at: 1 } : []));
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("a sign-in that still waits for its code is nobody's", () => {
  it("reads as signed out at start-up, and asks for none of the account's lists", async () => {
    save(session(HALF));
    const suite = await account();
    await suite.startSuite();
    expect(suite.suiteState()).toMatchObject({ ready: true, userId: null, email: null, online: false });
    expect(await suite.suiteSession()).toBeNull();
    expect(suite.accountMoved()).toBe(false);
    expect(suite.waitsForCode()).toBe(EMAIL);
    expect(asked).toEqual([]);
  });

  it.each([
    ["the code", WHOLE, [factor("app-1")], true],
    ["a passkey", claims({ aal: "aal1", amr: [{ method: "passkey" }] }), [factor("app-1")], true],
    ["a password on an account without two-step sign-in", HALF, [factor("app-1", "unverified")], false],
  ])("is whole after %s", async (_, token, factors, twoStep) => {
    save(session(token, factors));
    const suite = await account();
    await suite.startSuite();
    expect(suite.suiteState()).toMatchObject({ email: EMAIL, online: true, twoStep });
    expect(suite.waitsForCode()).toBeNull();
  });

  it("follows the shared sign-in out and back in while the code is typed on the accounts page", async () => {
    vi.stubGlobal("document", {
      get cookie() { return [...cookies].map(([key, value]) => `${key}=${value}`).join("; "); },
      set cookie(raw: string) {
        const pair = raw.split(";")[0]!;
        const at = pair.indexOf("=");
        if (raw.includes("Max-Age=0;")) cookies.delete(pair.slice(0, at));
        else cookies.set(pair.slice(0, at), pair.slice(at + 1));
      },
      addEventListener() {}, removeEventListener() {}, visibilityState: "visible", hidden: false,
    });
    openAt("plot.kalvoe.com");
    const { kalvoeSharedAuthStorage: shared } = await import("../src/suite/kalvoe-shared-auth-storage.ts");
    const put = (token: string) => shared.setItem("kv_sb_auth", JSON.stringify(session(token)));
    put(WHOLE);
    const suite = await account();
    await suite.startSuite();
    const seen: (string | null)[] = [];
    suite.onSuiteChange((next) => { if (seen.at(-1) !== next.email) seen.push(next.email); });
    for (const [token, email] of [[HALF, null], [WHOLE, EMAIL]] as const) {
      put(token);
      expect(suite.accountMoved()).toBe(true);
      await suite.syncSuiteSession();
      expect(suite.suiteState().email).toBe(email);
      // Settled: the minute's round and the next look at the tab change nothing more.
      expect(suite.accountMoved()).toBe(false);
      await suite.syncSuiteSession();
    }
    expect(seen).toEqual([null, EMAIL]);
  });

  it("signs out when two-step sign-in, turned on elsewhere, has ended this sign-in", async () => {
    save(session(HALF, []));
    answer = (path) => path.startsWith("/rpc/") ? refuse(403, "second_step_needed") : path === "/tokenrefresh_token" ? refuse(400, "refresh_token_not_found") : undefined;
    const suite = await account();
    await suite.startSuite();
    await vi.waitFor(() => expect(suite.suiteState().email).toBeNull());
    expect(suite.suiteState().problem).toBe("Sign in again.");
    expect(saved()).toBeNull();
  });
});

describe("Plot's own form asks for the code", () => {
  const started = async () => {
    const suite = await account();
    await suite.startSuite();
    return suite;
  };
  const password = { "/tokenpassword": () => session(HALF, [factor("old-phone"), factor("app-1"), factor("half-made", "unverified")]) } as const;
  const serve = (more: Record<string, (body: Record<string, unknown>) => unknown>) => {
    const all: Record<string, (body: Record<string, unknown>) => unknown> = { ...password, ...more };
    answer = (path, body) => all[path]?.(body);
  };

  it("after the right password, tries each of the person's apps, and is signed in once one takes it", async () => {
    const suite = await started();
    serve({
      "/factors/old-phone/verify": () => refuse(422, "mfa_verification_failed"),
      "/factors/app-1/verify": ({ code }) => (code === "123456" ? session(WHOLE) : refuse(422, "mfa_verification_failed")),
    });
    expect(await suite.signIn(EMAIL, "right-password")).toEqual({ code: true });
    expect(suite.suiteState().email).toBeNull();
    expect(await suite.proveSecondStep("000000")).toBe("That code isn't right. Enter the newest one your app shows.");
    expect(suite.suiteState().email).toBeNull();
    expect(await suite.proveSecondStep("123456")).toBeNull();
    expect(suite.suiteState()).toMatchObject({ email: EMAIL, online: true, twoStep: true });
    expect(saved()?.access_token).toBe(WHOLE);
    expect(asked.some((path) => path.includes("half-made"))).toBe(false);
  });

  it("takes the recovery code for a lost phone, which turns two-step sign-in off", async () => {
    const suite = await started();
    let said = "wrong";
    serve({ "/rpc/use_recovery_code": () => said, "/tokenrefresh_token": () => session(HALF, []) });
    await suite.signIn(EMAIL, "right-password");
    expect(await suite.enterRecoveryCode("AAAAA")).toBe("That recovery code isn't right. Check it and try again.");
    said = "wait";
    expect(await suite.enterRecoveryCode("AAAAA")).toBe("Too many wrong codes. Try again in an hour.");
    expect(suite.suiteState().email).toBeNull();
    said = "ok";
    expect(await suite.enterRecoveryCode("AAAAA")).toBeNull();
    expect(suite.suiteState()).toMatchObject({ email: EMAIL, twoStep: false });
  });

  it("drops the half sign-in for another account, and keeps nothing of it", async () => {
    const suite = await started();
    serve({});
    await suite.signIn(EMAIL, "right-password");
    await suite.leaveSecondStep();
    expect(saved()).toBeNull();
    expect(suite.waitsForCode()).toBeNull();
  });

  it("never swaps a whole sign-in for a half one without saying so when a password changes", async () => {
    save(session(HALF, []));
    const suite = await started();
    serve({});
    expect(await suite.savePasswordAndName({ current: "right-password", next: "New-password-1!", name: null })).toEqual({ problem: "Finish signing in first: enter the code from your authenticator app." });
    expect(suite.suiteState().email).toBeNull();
    expect(asked).not.toContain("/user");
  });

  it("says each refusal in Survey's words", () => {
    expect(secondStepWords(new TypeError("Failed to fetch"))).toBe("Couldn't reach the sign-in server. Check your connection and try again.");
    expect(secondStepWords({ status: 429 })).toBe("Too many tries. Wait a few minutes, then try again.");
    expect(secondStepWords(new Error("boom"))).toBe("Something went wrong on our side. Please try again.");
  });
});

describe("the card", () => {
  const card = (more: Partial<AuthDialog> = {}, passkeys = false) => authDialogHtml({ kind: "sign-in", mode: "code", email: EMAIL, error: "", busy: false, ...more }, passkeys);

  it("draws the code, then the recovery code, in Survey's words", () => {
    const code = card();
    for (const part of ["Enter your code", `Two-step sign-in is on for ${EMAIL}`, "Code from your authenticator app", 'autocomplete="one-time-code"', 'inputmode="numeric"', "Lost your phone?", "Use another account", ">Continue</button>"]) expect(code).toContain(part);
    expect(code).not.toContain("Continue with Google");
    const lost = card({ lost: true });
    for (const part of ["Recovery code", "XXXXX-XXXXX-XXXXX-XXXXX", "This turns two-step sign-in off. You can turn it on again with your new phone.", "Use my authenticator app"]) expect(lost).toContain(part);
    expect(card({ busy: true })).toMatch(/home-spinner[^]*Checking…/);
    expect(card({ email: "<b>" })).not.toContain("<b>");
  });

  it("offers a passkey only where there is a way to one, and only to sign in", () => {
    expect(card({ mode: "login" })).not.toContain("passkey");
    expect(card({ mode: "signup" }, true)).not.toContain("passkey");
    const html = card({ mode: "login" }, true);
    expect(html.indexOf("Sign in with a passkey")).toBeLessThan(html.indexOf("Continue with Google"));
    expect(card({ mode: "login", busy: true, provider: "passkey" }, true)).toContain("Opening your browser…");
  });

  it("sends six numbers by itself, clears a wrong code, and closes when it is in", async () => {
    type Heard = Record<string, (event: unknown) => void>;
    class Box { value = ""; dataset = { suiteField: "code" }; focus = vi.fn(); setAttribute = vi.fn(); }
    vi.stubGlobal("HTMLInputElement", Box);
    const heard: Record<string, Heard> = {};
    const part = (name: string): object => ({ addEventListener: (type: string, run: (event: unknown) => void) => { (heard[name] ??= {})[type] = run; }, querySelector: (selector: string) => (/error|sub|message|rules/.test(selector) ? null : part(selector)), querySelectorAll: () => [], focus() {} });
    const box = new Box();
    vi.stubGlobal("document", { querySelector: (selector: string) => (selector.includes('"code"') ? box : null), querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} });
    const main = await import("../src/suite/suite-main.ts");
    const root = { querySelector: part, querySelectorAll: () => [] } as unknown as ParentNode;
    const status = vi.fn();
    const paint = () => { if (main.suiteDialogNow()) main.bindSuiteLanding(root); };
    save(session(HALF));
    await main.startSuiteLanding({ paint, plots: () => [], refreshPlots: async () => undefined, status, jobOpen: () => false });
    // The app starts signed out and quiet: the code is asked for when he comes back from a sign-in, or presses Sign in.
    expect(main.suiteDialogNow()).toBe("");
    main.askForWaitingCode();
    expect(main.suiteDialogNow()).toContain("Enter your code");

    let tries = 0;
    answer = (path, body) => (path.endsWith("/verify") ? (tries++, body.code === "123456" ? session(WHOLE) : refuse(422, "mfa_verification_failed")) : undefined);
    const type = (words: string) => { box.value = words; heard[".suite-auth"]!.input!({ target: box }); };
    type("12a 34");
    expect(box.value).toBe("1234");
    expect(tries).toBe(0);
    type("000 000");
    await vi.waitFor(() => expect(main.suiteDialogNow()).toContain("That code isn&#39;t right.".replace("&#39;", "'")));
    expect(main.suiteDialogNow()).toMatch(/id="suite-code"[^>]*value=""/);
    type("123456");
    await vi.waitFor(() => expect(main.suiteDialogNow()).toBe(""));
    expect(tries).toBe(2);
    expect(status).toHaveBeenLastCalledWith(`Signed in as ${EMAIL}.`, "ok");
  });

  it("goes to the one sign-in page on kalvoe.com, which asks for the code there", async () => {
    vi.stubGlobal("document", { cookie: "", querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} });
    openAt("plot.kalvoe.com");
    const main = await import("../src/suite/suite-main.ts");
    await main.startSuiteLanding({ paint: () => undefined, plots: () => [], refreshPlots: async () => undefined, status: () => undefined, jobOpen: () => false });
    main.openSignIn();
    expect(vi.mocked(window.location.assign).mock.calls[0]![0]).toMatch(/^https:\/\/accounts\.kalvoe\.com\/sign-in\?/);
    expect(main.suiteDialogNow()).toBe("");
  });
});

describe("Settings sends both to the one account page", () => {
  const view = { available: true, email: EMAIL, firstName: "Sam", lastName: "Lee" };

  it("has a row for them in Account, for an account Plot can reach", () => {
    const html = generalHtml(view);
    expect(html).toMatch(/>Account<[^]*Passkeys and two-step sign-in[^]*Sign in with your face or finger, and ask for a code after your password\.[^]*data-settings-act="sign-in-security">Manage<[^]*>Sign out</);
    expect(generalHtml({ ...view, available: false })).not.toContain("Passkeys");
    expect(generalHtml({ available: true, email: null })).not.toContain("Passkeys");
  });

  it("changes the password there too once two-step sign-in is on, as that page also asks for the code", () => {
    openAt("plot.kalvoe.com", { kalvoeDesktop: {} });
    const block = (twoStep: boolean) => passwordBlockHtml({ off: false, rulesOpen: false, draft: { current: "", next: "", confirm: "" }, owner: { email: EMAIL }, twoStep });
    expect(block(false)).toContain('type="password"');
    expect(block(true)).toMatch(/href="https:\/\/accounts\.kalvoe\.com\/password[^"]*" target="_blank" rel="noreferrer"/);
    expect(block(true)).not.toContain("<input");
  });
});
