import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authWords, companySignInWords, HUMAN_CHECK_WORDS } from "../src/suite/auth-flow.ts";
import { currentPasswordProblem } from "../src/suite/password-change.ts";

/** KAL-1086: the "are you a person?" check runs in a frame of accounts.kalvoe.com, only when the sign-in server asks. */
const EMAIL = "sam@example.com";
const session = () => ({ access_token: "h.e30.s", refresh_token: "r", token_type: "bearer", expires_in: 3600, user: { id: "11111111-1111-4111-8111-111111111111", email: EMAIL, user_metadata: {}, app_metadata: {}, factors: [] } });
const refuse = (status: number, code: string) => new Response(JSON.stringify({ code, error_code: code, msg: code }), { status });

/** Whether the server wants the check, what it got from each guarded call, and the frames a person was shown. */
let guarded = true;
let passes: [path: string, pass: string | undefined][] = [];
let rest: string[] = [];
let frames: URL[] = [];
/** What the person does at the check. */
let atCheck: (tell: (what: object) => void, cancel: () => void) => void = (tell) => tell({ pass: `pass-${frames.length}` });
const signInReturn = vi.fn(async () => `http://127.0.0.1:50123/${signInReturn.mock.calls.length}`);
const assign = vi.fn();

class Part {
  style = { cssText: "" };
  dataset: Record<string, string> = {};
  contentWindow = {};
  src = "";
  open = false;
  parts: Part[] = [];
  heard: Record<string, () => void> = {};
  setAttribute() {}
  append(...parts: Part[]) { this.parts = parts; }
  addEventListener(type: string, run: () => void) { this.heard[type] = run; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  remove() {}
}

beforeEach(() => {
  vi.resetModules();
  guarded = true;
  [passes, rest, frames] = [[], [], []];
  atCheck = (tell) => tell({ pass: `pass-${frames.length}` });
  signInReturn.mockClear();
  assign.mockClear();
  const hear = new Set<(event: object) => void>();
  const document = {
    documentElement: { dataset: { theme: "light" } },
    createElement: () => new Part(),
    body: {
      append(box: Part) {
        const [, frame, stop] = box.parts as [Part, Part, Part];
        frames.push(new URL(frame.src));
        const tell = (what: object) => hear.forEach((run) => run({ source: frame.contentWindow, origin: "https://accounts.kalvoe.com", data: { kalvoe: "human-check", ...what } }));
        queueMicrotask(() => atCheck(tell, () => stop.heard.click!()));
      },
    },
    addEventListener() {}, removeEventListener() {}, visibilityState: "visible", hidden: false, cookie: "",
  };
  const store = new Map<string, string>();
  const localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
  const window = {
    document, localStorage, sessionStorage: localStorage, navigator: { onLine: true }, kalvoeDesktop: { signInReturn },
    location: { protocol: "https:", hostname: "plot.example", origin: "https://plot.example", href: "https://plot.example/", search: "", assign },
    addEventListener: (type: string, run: (event: object) => void) => void (type === "message" && hear.add(run)),
    removeEventListener: (type: string, run: (event: object) => void) => void (type === "message" && hear.delete(run)),
    setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args), clearTimeout: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer), setInterval: () => 0,
  };
  vi.stubGlobal("window", Object.assign(window, { top: window }));
  vi.stubGlobal("document", document);
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const path = url.pathname.replace(/^\/(auth|rest|functions)\/v1/, "");
    const body = JSON.parse(String(init?.body ?? "{}")) as { gotrue_meta_security?: { captcha_token?: string } };
    // The client sends /sso without this part when it has no pass.
    if (!("gotrue_meta_security" in body) && path !== "/sso") {
      rest.push(path);
      return path === "/rpc/begin_auth_change" ? Response.json(null) : path === "/user" ? Response.json(session().user) : Response.json([]);
    }
    const pass = body.gotrue_meta_security?.captcha_token;
    passes.push([path, pass]);
    if (guarded && !pass) return refuse(400, "captcha_failed");
    if (path === "/sso") return Response.json({ url: "https://sso.example/start" });
    return Response.json(path === "/token" || path === "/signup" ? session() : {});
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const account = () => import("../src/suite/suite-account.ts");
type Account = Awaited<ReturnType<typeof account>>;
const CALLS: [name: string, path: string, action: string, call: (suite: Account) => Promise<unknown>][] = [
  ["a password sign-in", "/token", "login", (suite) => suite.signIn(EMAIL, "right-password")],
  ["a new account", "/signup", "signup", async (suite) => { const answer = await suite.signUp({ email: EMAIL, password: "p", firstName: "Sam", lastName: "Lee" }); return "problem" in answer ? answer.problem : null; }],
  ["the confirmation email again", "/resend", "resend", (suite) => suite.resendConfirmation(EMAIL)],
  ["a reset link", "/recover", "reset", (suite) => suite.sendResetLink(EMAIL)],
  ["a company's sign-in", "/sso", "sso", (suite) => suite.signInWithCompany("acme.example")],
];

describe("the sign-in server asks for a person", () => {
  it.each(CALLS)("%s goes again with the pass", async (_, path, action, call) => {
    expect(await call(await account())).toBeNull();
    expect(passes).toEqual([[path, undefined], [path, "pass-1"]]);
    expect(frames.map(String)).toEqual([`https://accounts.kalvoe.com/check?action=${action}&theme=light`]);
  });

  it.each(CALLS)("%s goes once, with no check, while the server asks for none", async (_, path, _action, call) => {
    guarded = false;
    expect(await call(await account())).toBeNull();
    expect(passes).toEqual([[path, undefined]]);
    expect(frames).toEqual([]);
  });

  it.each(CALLS)("%s says so in words when the check is cancelled, and is not sent again", async (_, _path, _action, call) => {
    atCheck = (tell, cancel) => { tell({ show: true }); cancel(); };
    expect(await call(await account())).toBe(HUMAN_CHECK_WORDS);
    expect(passes).toHaveLength(1);
    // The password was never looked at, so this says nothing about a company's own sign-in.
    expect(rest).not.toContain("/rpc/company_sign_in_for_email");
  });

  it("asks before the current password is checked for a new one, and each later call brings its own pass", async () => {
    const suite = await account();
    await suite.signIn(EMAIL, "right-password");
    passes = [];
    expect(await suite.savePasswordAndName({ current: "right-password", next: "New-password-1!", name: null })).toMatchObject({ message: expect.stringContaining("password") });
    expect(passes).toEqual([["/token", "pass-2"]]);
    expect(frames.at(-1)!.searchParams.get("action")).toBe("account");
  });

  it("takes the pass of the form's own check first", async () => {
    expect(await (await account()).signIn(EMAIL, "right-password", "from-the-form")).toBeNull();
    expect(passes).toEqual([["/token", "from-the-form"]]);
    expect(frames).toEqual([]);
  });

  it("never times out the person at the check, only the server", async () => {
    vi.useFakeTimers();
    atCheck = (tell) => { tell({ show: true }); setTimeout(() => tell({ pass: "slow" }), 100_000); };
    const answer = (await account()).sendResetLink(EMAIL);
    await vi.advanceTimersByTimeAsync(100_000);
    expect(await answer).toBeNull();
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    guarded = false;
    atCheck = (tell) => tell({ pass: "quick" });
    const late = (await account()).sendResetLink(EMAIL);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await late).toBe("Could not send a reset link right now. Check your connection and try again.");
  });

  it("asks the desktop app for a fresh way back after the check, as the first may have run out", async () => {
    await (await account()).signInWithCompany("acme.example");
    expect(signInReturn).toHaveBeenCalledTimes(2);
  });
});

it("says the same words wherever the check was not passed", () => {
  for (const code of ["captcha_failed", "human_check_failed"]) {
    const error = { code, message: "captcha protection: request disallowed" };
    expect([authWords(error, "sign in"), companySignInWords(error, "acme.com"), currentPasswordProblem(error)]).toEqual(Array(3).fill(HUMAN_CHECK_WORDS));
  }
});

describe("nothing around it stops the frame", () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

  it("every page policy lets accounts.kalvoe.com stand in a frame", () => {
    const policies = read("public/_headers").match(/Content-Security-Policy: .*/g) ?? [];
    expect(policies).toHaveLength(3);
    for (const policy of policies) expect(policy).toMatch(/; frame-src [^;]* https:\/\/accounts\.kalvoe\.com /);
  });

  it("the desktop app's worker answers only for Plot's own address, and its window guards only its own page", () => {
    expect(read("desktop/worker.js")).toContain('if (request.method !== "GET" || url.origin !== self.location.origin) return;');
    expect(read("desktop/main.cjs")).not.toMatch(/will-frame-navigate|webRequest|onHeadersReceived/);
  });

  it("the focus trap of the card under it rests, and Escape shuts the check alone", () => {
    expect(read("src/shell/modal-trap.ts")).toContain('if (document.querySelector("dialog[open]")) {');
    expect(read("src/main.ts")).toContain('if (event.target instanceof Element && event.target.closest("dialog")) return;');
  });
});
