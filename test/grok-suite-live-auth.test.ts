import { afterEach, expect, it, vi } from "vitest";
import { AUTH_STORAGE_KEY, kalvoeSharedAuthStorage as storage } from "../src/suite/kalvoe-shared-auth-storage.ts";
import { refreshSuite, startSuite, suiteState, syncSuiteSession } from "../src/suite/suite-account.ts";

const mock = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn(), onAuthStateChange: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: mock, rpc: mock.rpc }) }));
afterEach(() => vi.unstubAllGlobals());

it("drops the old account immediately on return and ignores its late requests (Survey #2180 and #2254)", async () => {
  const cookies = new Map<string, string>();
  vi.stubGlobal("window", { location: { hostname: "plot.kalvoe.com" }, localStorage: { getItem: () => null, removeItem: () => {} } });
  vi.stubGlobal("document", {
    get cookie() { return Array.from(cookies, ([key, value]) => key + "=" + value).join("; "); },
    set cookie(raw: string) {
      const [pair] = raw.split(";");
      const at = pair!.indexOf("=");
      const key = pair!.slice(0, at);
      if (raw.includes("Max-Age=0;")) cookies.delete(key);
      else cookies.set(key, pair!.slice(at + 1));
    },
  });
  const account = (id: string, email: string) => storage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user: { id, email }, access_token: "token" }));
  const current = () => JSON.parse(storage.getItem(AUTH_STORAGE_KEY) ?? "null");
  mock.getSession.mockImplementation(async () => ({ data: { session: current() } }));
  mock.rpc.mockImplementation(async (name: string) => ({ data: name === "plot_my_projects" ? [{ project_id: current().user.id, name: current().user.id }] : [] }));

  account("owner", "same@example.test");
  await startSuite();
  expect(suiteState().projects).toMatchObject([{ id: "owner" }]);

  let finishOld!: (reply: unknown) => void;
  mock.rpc.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
  const old = refreshSuite();
  // The email can stay the same across accounts. The id decides whose list to keep.
  account("viewer", "same@example.test");
  const swapped = syncSuiteSession();
  expect(suiteState()).toMatchObject({ email: null, projects: [], jobs: [] });
  await swapped;
  finishOld({ data: [{ project_id: "late-owner", name: "Old job" }] });
  await old;
  expect(suiteState().projects).toMatchObject([{ id: "viewer" }]);

  storage.removeItem(AUTH_STORAGE_KEY);
  await syncSuiteSession();
  expect(suiteState()).toMatchObject({ email: null, projects: [], jobs: [], online: false });
  expect(cookies.size).toBe(0);
});
