import { afterEach, beforeEach, expect, it, vi } from "vitest";

// KAL-1078: Google refuses to sign anyone in inside an app's window, so Plot's
// desktop app opens each sign-in in the person's own browser (desktop/main.cjs).
const made = vi.hoisted(() => [] as { flowType?: string; detectSessionInUrl?: boolean }[]);
const auth = vi.hoisted(() => ({ signInWithOAuth: vi.fn(), signInWithSSO: vi.fn(), linkIdentity: vi.fn(), resetPasswordForEmail: vi.fn(), getSession: vi.fn(async () => ({ data: { session: null }, error: null })) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (_url: string, _key: string, options: { auth: { flowType?: string } }) => {
    made.push(options.auth);
    return { auth: { ...auth } };
  },
}));

const RETURN = "http://127.0.0.1:50123/0123456789abcdef01234567";
const signInReturn = vi.fn(async (_page: string) => RETURN);
function page(search: string, desktop: object | undefined) {
  vi.stubGlobal("window", { location: { origin: "https://plot.example", hostname: "plot.example", search }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, kalvoeDesktop: desktop });
}
const account = () => import("../src/suite/suite-account.ts");

beforeEach(() => {
  made.length = 0;
  vi.clearAllMocks();
  vi.resetModules();
  for (const call of [auth.signInWithOAuth, auth.signInWithSSO, auth.linkIdentity, auth.resetPasswordForEmail]) call.mockResolvedValue({ error: null });
});
afterEach(() => vi.unstubAllGlobals());

it("sends Google, a company's page and a link back to this computer, with a secret the window keeps", async () => {
  page("", { platform: "darwin", signInReturn });
  const { signInWithProvider, signInWithCompany, linkOAuthProvider } = await account();
  await signInWithProvider("google");
  await signInWithCompany("acme.example");
  await linkOAuthProvider("google");
  expect(signInReturn).toHaveBeenCalledWith("https://plot.example/");
  for (const call of [auth.signInWithOAuth, auth.signInWithSSO, auth.linkIdentity]) expect(call.mock.calls[0]![0].options.redirectTo).toBe(RETURN);
  expect(made.every(({ flowType, detectSessionInUrl }) => flowType === "pkce" && detectSessionInUrl === false)).toBe(true);
});

it("keeps emailed links on the plain flow: they are often opened on another device", async () => {
  page("", { platform: "darwin", signInReturn });
  await (await account()).sendResetLink("a@example.com");
  expect(made).toEqual([expect.not.objectContaining({ flowType: "pkce" })]);
});

it("reads the answer when the app opens Plot with it, and leaves Plot's own Microsoft answer alone", async () => {
  for (const [search, flow] of [["?code=abc", "pkce"], ["?code=abc&state=plot-ms-1", undefined], ["", undefined]] as const) {
    vi.resetModules();
    made.length = 0;
    page(search, { platform: "darwin", signInReturn });
    await (await account()).suiteSession();
    expect(made[0]!.flowType, search).toBe(flow);
  }
});

it("is as before on the web and in an app from before this", async () => {
  for (const desktop of [undefined, { platform: "win32" }]) {
    vi.resetModules();
    made.length = 0;
    page("?code=abc", desktop);
    await (await account()).signInWithProvider("google");
    expect(auth.signInWithOAuth.mock.lastCall![0].options.redirectTo).toBe("https://plot.example/");
    expect(made).toEqual([expect.not.objectContaining({ flowType: "pkce" })]);
  }
});
