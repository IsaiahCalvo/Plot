import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { importJobsFile } from "../src/demo/jobs-import.ts";
import { jobsKey, mergeSnapshots, MOVE_KIND, MOVE_VERSION, snapshotJobs, type Snapshot } from "../src/demo/move-jobs.ts";
import { saveState, setHostedSaveWord, sharedSaveWord } from "../src/shell/contracts.ts";
import { placeWords } from "../src/shell/desktop-words.ts";
import { renderSaveStateHtml } from "../src/shell/title-bar.ts";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  rpc: vi.fn(),
  invoke: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { ...auth }, rpc: auth.rpc, functions: { invoke: auth.invoke } }) }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("words in the desktop app", () => {
  it("names the computer there, and leaves the web's words alone", () => {
    const words = "This browser has no room left to save your jobs. That job is not saved in this browser. Your latest changes stay while this tab is open.";
    expect(placeWords(words)).toBe(words);
    vi.stubGlobal("window", { kalvoeDesktop: { platform: "win32" } });
    expect(placeWords(words)).toBe("This computer has no room left to save your jobs. That job is not saved on this computer. Your latest changes stay while Plot is open.");
    expect(placeWords("Open Plot in a new tab and delete jobs you no longer need, or free up space on this computer. Keep this tab open.")).toBe("Free up space on this computer. Keep Plot open.");
  });
});

describe("the site ships the desktop app's worker", () => {
  it("makes it last, and the host never keeps an old one", () => {
    const build = readFileSync("scripts/demo/build-site.mjs", "utf8");
    expect(build.indexOf("makeWorker(OUT)")).toBeGreaterThan(build.indexOf("escape-control.mjs"));
    expect(readFileSync("public/_headers", "utf8")).toMatch(/^\/desktop-sw\.js\n {2}Cache-Control: no-cache$/m);
  });
});

/** A signed-in person whose hour-old session can't be renewed: the client answers "no session" and keeps it stored. */
describe("signed in with no signal", () => {
  const user = { id: "user-1", email: "designer@example.com" };
  let stored: Map<string, string>;
  let account: typeof import("../src/suite/suite-account.ts");
  let hear: (event: string, session: unknown) => void;

  beforeEach(async () => {
    vi.resetModules();
    stored = new Map([["kv_sb_auth", JSON.stringify({ access_token: "old", refresh_token: "r", expires_at: 1, user })]]);
    vi.stubGlobal("window", {
      location: { hostname: "localhost" },
      localStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value), removeItem: (key: string) => stored.delete(key) },
    });
    auth.getSession.mockResolvedValue({ data: { session: null }, error: new Error("Failed to fetch") });
    auth.onAuthStateChange.mockImplementation((listener: typeof hear) => { hear = listener; });
    auth.rpc.mockResolvedValue({ data: [], error: null });
    account = await import("../src/suite/suite-account.ts");
  });

  it("stays signed in, says Offline, and never takes a signed-out answer for an empty list", async () => {
    const started = account.startSuite();
    hear("INITIAL_SESSION", null);
    await started;
    expect(account.suiteState()).toMatchObject({ ready: true, email: user.email, online: false, problem: "Offline. Shared jobs send when Plot is back online." });
    expect(auth.rpc).not.toHaveBeenCalled();
    stored.clear();
    hear("SIGNED_OUT", null);
    expect(account.suiteState().email).toBeNull();
  });

  it("doesn't sign out when a file is refused only because the session isn't renewed yet", async () => {
    await account.startSuite();
    auth.invoke.mockResolvedValue({ data: null, error: { context: new Response("{}", { status: 401 }) } });
    expect(await account.uploadJobFile("job", "rev", "{}")).toMatchObject({ stored: false, stop: false });
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(account.suiteState().email).toBe(user.email);
  });

  it("asks Survey again by itself, with no word from the computer that the internet is back", async () => {
    let tick = (): void => undefined;
    Object.assign(window, { addEventListener: () => undefined, setInterval: (run: () => void) => { tick = run; } });
    const main = await import("../src/suite/suite-main.ts");
    await main.startSuiteLanding({ paint: () => undefined, plots: () => [], refreshPlots: async () => undefined, status: () => undefined, jobOpen: () => false });
    expect(account.suiteState().online).toBe(false);
    auth.getSession.mockResolvedValue({ data: { session: { access_token: "new", user } }, error: null });
    tick();
    await vi.waitFor(() => expect(account.suiteState().online).toBe(true));
  });
});

describe("the save dot on a Wi-Fi with no internet", () => {
  it("says Offline, in amber, for a shared job with changes to send", () => {
    vi.stubGlobal("navigator", { onLine: true });
    saveState.set("saved");
    setHostedSaveWord(() => sharedSaveWord(false, false));
    const html = renderSaveStateHtml();
    setHostedSaveWord(() => undefined);
    expect(html).toContain(`aria-label="Offline. Plot can't reach the server. Changes still save to the job file on this computer."`);
    expect(html).toContain('class="save-dot is-unsaved"');
  });
});

describe("the jobs file from Plot in a browser", () => {
  const PREFIX = "plot.site";
  const REVS = `${PREFIX}.revisions.v1`;
  const job = (id: string, name: string, floors: number, suite?: object) => ({ project: { id, name, floors, ...(suite ? { suite } : {}) } });
  const snapshot = (jobs: Record<string, unknown>, revisions: Record<string, string>): Snapshot => ({
    kind: MOVE_KIND, version: MOVE_VERSION, from: "https://plot.example", at: "2026-12-23T00:00:00Z",
    local: { [REVS]: JSON.stringify(revisions) }, keeps: { [jobsKey(PREFIX)]: JSON.stringify(jobs) }, blobs: {},
  });

  it("adds jobs with their save numbers, and never makes a second copy of a shared job", () => {
    const link = { jobId: "a", projectId: "p", projectName: "Project" };
    const here = snapshot({ "A/A.plt": job("a", "A", 2, link) }, { "A/A.plt": "new" });
    const file = snapshot({ "A/A.plt": job("a", "A", 1, link), "B/B.plt": job("b", "B", 1, link) }, { "A/A.plt": "old", "B/B.plt": "b1" });
    const { snapshot: out } = mergeSnapshots(here, file, PREFIX, "from file");
    const jobs = snapshotJobs(out, PREFIX) as Record<string, { project: { id: string; name: string; floors: number; suite?: object } }>;
    expect(jobs["A/A.plt"]).toEqual(job("a", "A", 2, link));
    expect(jobs["B/B.plt"]).toEqual(job("b", "B", 1, link));
    const copy = jobs["A (from file)/A (from file).plt"]!.project;
    expect(copy).toMatchObject({ name: "A (from file)", floors: 1 });
    expect(copy.suite).toBeUndefined();
    expect(copy.id).not.toBe("a");
    expect(JSON.parse(out.local[REVS]!)).toEqual({ "A/A.plt": "new", "A (from file)/A (from file).plt": "old", "B/B.plt": "b1" });
  });

  it("comes in whole, and any other file is refused in words", async () => {
    const kept = new Map<string, string>();
    const localStorage = { get length() { return kept.size; }, key: (n: number) => [...kept.keys()][n] ?? null, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
    const file = new Blob([JSON.stringify(snapshot({ "A/A.plt": job("a", "A", 1) }, { "A/A.plt": "1" }))]);
    expect(await importJobsFile(file, PREFIX, { localStorage })).toBe("Brought 1 job here.");
    expect(JSON.parse(kept.get(jobsKey(PREFIX))!)).toEqual({ "A/A.plt": job("a", "A", 1) });
    await expect(importJobsFile(new Blob(["{}"]), PREFIX, { localStorage })).rejects.toThrow("That file holds no Plot jobs.");
    await expect(importJobsFile(new Blob(["not json"]), PREFIX, { localStorage })).rejects.toThrow("That file holds no Plot jobs.");
  });
});
