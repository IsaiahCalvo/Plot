import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { JobToSend, SuiteJob } from "../src/suite/suite-jobs.ts";

// Tester report #883: a failed send to Survey left a red "isn't shared yet ... Try again" toast up after Plot's own
// retry had saved the job, and the toast began with the job's folder path. Now it names the job, and a short
// "is shared now" note takes its place once the job is up.

const P1 = "10000000-0000-4000-8000-000000000001";
const J1 = "20000000-0000-4000-8000-000000000001";
const J2 = "20000000-0000-4000-8000-000000000002";
const row = (id: string, name: string, revision: string): SuiteJob => ({ id, projectId: P1, name, fileName: `${name}.plt`, sheets: 3, devices: 7, revision, savedAt: "2026-12-08T09:00:00Z", updatedAt: "2026-12-08T09:00:00Z" });

const account = vi.hoisted(() => ({
  state: { ready: true, email: "a@example.com", online: true, problem: "", projects: [] as unknown[], jobs: [] as unknown[] },
  fresh: [] as unknown[],
  fail: false,
  failPaths: null as string[] | null,
}));

vi.mock("../src/suite/suite-account.ts", () => ({
  suiteState: () => account.state,
  onSuiteChange: () => () => undefined,
  startSuite: async () => undefined,
  syncSuiteSession: async () => undefined,
  refreshSuite: async () => {
    account.state = { ...account.state, jobs: account.fresh };
  },
  sendJobs: async (jobs: readonly JobToSend[]) => {
    const hit = account.failPaths ? jobs.filter((job) => account.failPaths!.includes(job.path)) : account.fail ? jobs : [];
    return hit.map((job) => ({ path: job.path, problem: "Plot tries again by itself." }));
  },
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
    account.failPaths = null;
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
    account.state = { ...account.state, jobs: [row(J1, "Collier", "r1")] };
    account.fresh = [row(J1, "Collier", "r1")];
    await sendShared();
    expect(said).toHaveLength(2);

    // A new save fails (the error is said again), but the send had reached Survey after all: its list holds the
    // save, so nothing is sent and the note still replaces the error.
    revision = "r2";
    account.fresh = [row(J1, "Collier", "r1")];
    account.fail = true;
    await sendShared();
    expect(said.at(-1)).toEqual(["Collier isn't shared yet. Plot tries again by itself.", "error"]);
    account.fail = false;
    account.state = { ...account.state, jobs: [row(J1, "Collier", "r2")] };
    account.fresh = [row(J1, "Collier", "r2")];
    await sendShared();
    expect(said.at(-1)).toEqual(["Collier is shared now.", "ok"]);
  });

  it("keeps a remaining share error up when another job recovers", async () => {
    const { startSuiteLanding, sendShared } = await import("../src/suite/suite-main.ts");
    const collier = "8f2c0e/Collier.plt";
    const woodland = "9a3d1f/Woodland.plt";
    const plots = () => [
      { path: collier, name: "Collier.plt", projectName: "Collier", modifiedAt: "2026-12-08T10:00:00Z", share: { projectId: J1, suite: { jobId: J1, projectId: P1, projectName: "Collier NYC" }, sheets: 3, devices: 7, revision: "r1" } },
      { path: woodland, name: "Woodland.plt", projectName: "Woodland", modifiedAt: "2026-12-08T10:00:00Z", share: { projectId: J2, suite: { jobId: J2, projectId: P1, projectName: "Collier NYC" }, sheets: 3, devices: 7, revision: "r1" } },
    ];
    const said: [string, string | undefined][] = [];
    store.clear();
    account.fail = true;
    account.failPaths = null;
    account.fresh = [];
    account.state = { ...account.state, projects: [{ id: P1, name: "Collier NYC", role: "editor" }], jobs: [] };
    void startSuiteLanding({ paint: () => undefined, plots: plots as never, refreshPlots: async () => undefined, status: (words, kind) => void said.push([words, kind]), jobOpen: () => false });

    await sendShared();
    expect(said).toEqual([["Collier isn't shared yet. Plot tries again by itself.", "error"]]);

    // Collier is up; Woodland still fails the same way, so nothing is "fresh". The remaining error stays;
    // a "Collier is shared now" note would replace it and hide that Woodland is still unshared.
    account.fail = false;
    account.failPaths = [woodland];
    account.state = { ...account.state, jobs: [row(J1, "Collier", "r1")] };
    account.fresh = [row(J1, "Collier", "r1")];
    await sendShared();
    expect(said.at(-1)).toEqual(["Woodland isn't shared yet. Plot tries again by itself.", "error"]);
    expect(said.some(([words]) => words.includes("is shared now"))).toBe(false);
  });
});
