import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { JobToSend, SuiteJob } from "../src/suite/suite-jobs.ts";

// Tester report #883: a failed send to Survey left a red "isn't shared yet ... Try again" toast up after Plot's own
// retry had saved the job, and the toast began with the job's folder path. Now it names the job, and a short
// "is shared now" note takes its place once the job is up.

const P1 = "10000000-0000-4000-8000-000000000001";
const J1 = "20000000-0000-4000-8000-000000000001";
const row = (revision: string): SuiteJob => ({ id: J1, projectId: P1, name: "Collier", fileName: "Collier.plt", sheets: 3, devices: 7, revision, savedAt: "2026-12-08T09:00:00Z", updatedAt: "2026-12-08T09:00:00Z" });

const account = vi.hoisted(() => ({
  state: { ready: true, email: "a@example.com", online: true, problem: "", projects: [] as unknown[], jobs: [] as unknown[] },
  fresh: [] as unknown[],
  fail: false,
  failPaths: new Set<string>(),
}));

vi.mock("../src/suite/suite-account.ts", () => ({
  suiteState: () => account.state,
  onSuiteChange: () => () => undefined,
  startSuite: async () => undefined,
  syncSuiteSession: async () => undefined,
  refreshSuite: async () => {
    account.state = { ...account.state, jobs: account.fresh };
  },
  sendJobs: async (jobs: readonly JobToSend[]) => jobs.filter((job) => account.fail || account.failPaths.has(job.path)).map((job) => ({ path: job.path, problem: "Plot tries again by itself." })),
  removeJob: async () => null,
  uploadJobFile: async () => ({ stored: true }),
  downloadJobFile: async () => ({ problem: "no" }),
  signIn: async () => null,
  signOut: async () => undefined,
}));

const store = new Map<string, string>();
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window = { addEventListener: () => undefined, setInterval: () => 0 };
  g.localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
});
afterAll(() => {
  const g = globalThis as Record<string, unknown>;
  delete g.window;
  delete g.localStorage;
});

describe("tester #883: the share error goes once the job is shared", () => {
  it("names the job, then says it is shared when a later send lands or Survey already holds the save", async () => {
    const { startSuiteLanding, sendShared } = await import("../src/suite/suite-main.ts");
    let revision = "r1";
    const plots = () => [{ path: "8f2c0e/Collier.plt", name: "Collier.plt", projectName: "Collier", modifiedAt: "2026-12-08T10:00:00Z", share: { projectId: J1, suite: { jobId: J1, projectId: P1, projectName: "Collier NYC" }, sheets: 3, devices: 7, revision } }];
    const said: [string, string | undefined][] = [];
    account.state = { ...account.state, projects: [{ id: P1, name: "Collier NYC", role: "editor" }], jobs: [] };
    void startSuiteLanding({ paint: () => undefined, plots: plots as never, refreshPlots: async () => undefined, status: (words, kind) => void said.push([words, kind]), jobOpen: () => false });

    // The connection is cut: the send fails. The toast names the job, not its folder path, and doesn't say "Try again".
    account.fail = true;
    await sendShared();
    expect(said).toEqual([["Collier isn't shared yet. Plot tries again by itself.", "error"]]);
    expect(said[0]![0]).not.toContain(".plt");

    // The next try fails the same way: said once, not again.
    await sendShared();
    expect(said).toHaveLength(1);

    // The connection is back and Plot's own retry lands: a short note replaces the red toast.
    account.fail = false;
    await sendShared();
    expect(said.at(-1)).toEqual(["Collier is shared now.", "ok"]);
    expect(said).toHaveLength(2);

    // Nothing more to say on the next quiet round.
    account.state = { ...account.state, jobs: [row("r1")] };
    account.fresh = [row("r1")];
    await sendShared();
    expect(said).toHaveLength(2);

    // A new save fails (the error is said again), but the send had reached Survey after all: its list holds the
    // save, so nothing is sent and the note still replaces the error.
    revision = "r2";
    account.fresh = [row("r1")];
    account.fail = true;
    await sendShared();
    expect(said.at(-1)).toEqual(["Collier isn't shared yet. Plot tries again by itself.", "error"]);
    account.fail = false;
    account.state = { ...account.state, jobs: [row("r2")] };
    account.fresh = [row("r2")];
    await sendShared();
    expect(said.at(-1)).toEqual(["Collier is shared now.", "ok"]);
  });

  it("keeps another job's error up when one job goes up (PR #913 review)", async () => {
    const { startSuiteLanding, sendShared } = await import("../src/suite/suite-main.ts");
    const J2 = "20000000-0000-4000-8000-000000000002";
    const J3 = "20000000-0000-4000-8000-000000000003";
    const job = (path: string, jobId: string, projectName: string) => ({ path, name: `${projectName}.plt`, projectName, modifiedAt: "2026-12-08T10:00:00Z", share: { projectId: jobId, suite: { jobId, projectId: P1, projectName: "Collier NYC" }, sheets: 1, devices: 1, revision: "r1" } });
    let depotShared = true;
    const depot = job("bb/Depot.plt", J3, "Depot");
    const plots = () => [job("aa/Lobby.plt", J2, "Lobby"), depotShared ? depot : { ...depot, share: undefined }];
    const said: [string, string | undefined][] = [];
    account.state = { ...account.state, projects: [{ id: P1, name: "Collier NYC", role: "editor" }], jobs: [] };
    account.fresh = [];
    account.fail = false;
    void startSuiteLanding({ paint: () => undefined, plots: plots as never, refreshPlots: async () => undefined, status: (words, kind) => void said.push([words, kind]), jobOpen: () => false });

    // Both sends fail.
    account.failPaths = new Set(["aa/Lobby.plt", "bb/Depot.plt"]);
    await sendShared();
    expect(said.at(-1)).toEqual(["Lobby isn't shared yet. Plot tries again by itself.", "error"]);

    // Lobby goes up, Depot still fails: Depot's error shows, not "Lobby is shared now".
    account.failPaths = new Set(["bb/Depot.plt"]);
    await sendShared();
    expect(said.at(-1)).toEqual(["Depot isn't shared yet. Plot tries again by itself.", "error"]);
    expect(said.some(([words]) => words === "Lobby is shared now.")).toBe(false);

    // Depot stops being shared: its failure is forgotten, with nothing said.
    const before = said.length;
    depotShared = false;
    await sendShared();
    expect(said).toHaveLength(before);

    // Shared again and failing for the same reason: said again, since the old failure was forgotten.
    depotShared = true;
    await sendShared();
    expect(said.at(-1)).toEqual(["Depot isn't shared yet. Plot tries again by itself.", "error"]);
    expect(said).toHaveLength(before + 1);

    // Depot goes up: now the note shows.
    account.failPaths = new Set();
    await sendShared();
    expect(said.at(-1)).toEqual(["Depot is shared now.", "ok"]);
  });
});
