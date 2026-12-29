import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { JobToSend, SuiteJob } from "../src/suite/suite-jobs.ts";

// Tester report #681, Codex's case on PR 682: computer B's job list was read before A sent rA, so it still showed r0,
// the save B grew from, and B sent rB over rA with no dialog. B now reads the list again before any send.

const P1 = "10000000-0000-4000-8000-000000000001";
const J1 = "20000000-0000-4000-8000-000000000001";
const row = (revision: string): SuiteJob => ({ id: J1, projectId: P1, name: "Collier", fileName: "Collier.plt", sheets: 3, devices: 7, revision, savedAt: "2026-12-02T09:00:00Z", updatedAt: "2026-12-02T09:00:00Z" });

const account = vi.hoisted(() => ({
  state: { ready: true, email: "b@example.com", online: true, problem: "", projects: [] as unknown[], jobs: [] as unknown[] },
  fresh: [] as unknown[],
  sent: [] as unknown[],
  /** The save another computer lands between B's last look at the list and B's send. */
  landsFirst: null as unknown,
}));

vi.mock("../src/suite/suite-account.ts", () => ({
  suiteState: () => account.state,
  onSuiteChange: () => () => undefined,
  startSuite: async () => undefined,
  refreshSuite: async () => {
    account.state = { ...account.state, jobs: account.fresh };
  },
  sendJobs: async (jobs: readonly JobToSend[]) => {
    account.sent.push(...jobs);
    if (account.landsFirst) {
      account.state = { ...account.state, jobs: [account.landsFirst] };
      return jobs.map((job) => ({ path: job.path, problem: "", moved: true as const }));
    }
    return [];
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

describe("tester #681: a send reads Survey's list again first", () => {
  it("B's old list shows r0, A has sent rA since: B sends nothing and asks", async () => {
    const { startSuiteLanding, sendShared, suiteDialogNow } = await import("../src/suite/suite-main.ts");
    store.set("plot.suite.knownSaves", JSON.stringify({ [J1]: "r0" }));
    account.state = { ...account.state, projects: [{ id: P1, name: "Collier NYC", role: "editor" }], jobs: [row("r0")] };
    account.fresh = [row("rA")];
    const plots = [{ path: "Collier/Collier.plt", name: "Collier.plt", projectName: "Collier", modifiedAt: "2026-12-02T10:00:00Z", share: { projectId: J1, suite: { jobId: J1, projectId: P1, projectName: "Collier NYC" }, sheets: 3, devices: 7, revision: "rB" } }];
    startSuiteLanding({ paint: () => undefined, plots: () => plots as never, refreshPlots: async () => undefined, status: () => undefined, jobOpen: () => false });
    await sendShared();
    expect(account.sent).toEqual([]);
    expect(suiteDialogNow()).toContain("Collier changed on another computer");
  });

  // KAL-1016: both desks looked at the list, both saw r0, both sent. The later one went over the earlier with no word.
  it("A's save lands between B's look and B's send: the send names r0, the server refuses it, and B is asked", async () => {
    vi.resetModules();
    const { sendShared, suiteDialogNow, startSuiteLanding } = await import("../src/suite/suite-main.ts");
    const J2 = "20000000-0000-4000-8000-000000000002";
    const other = (revision: string) => ({ ...row(revision), id: J2, name: "Annex" });
    store.set("plot.suite.knownSaves", JSON.stringify({ [J2]: "r0" }));
    account.state = { ...account.state, jobs: [other("r0")] };
    account.fresh = [other("r0")];
    account.landsFirst = other("rA");
    const said: string[] = [];
    const plots = [{ path: "Annex/Annex.plt", name: "Annex.plt", projectName: "Annex", modifiedAt: "2026-12-02T10:00:00Z", share: { projectId: J2, suite: { jobId: J2, projectId: P1, projectName: "Collier NYC" }, sheets: 3, devices: 7, revision: "rB" } }];
    startSuiteLanding({ paint: () => undefined, plots: () => plots as never, refreshPlots: async () => undefined, status: (words) => void said.push(words), jobOpen: () => false });
    await sendShared();
    expect(account.sent).toMatchObject([{ row: { p_revision: "rB", p_base_revision: "r0" } }]);
    expect(JSON.parse(store.get("plot.suite.knownSaves")!)[J2]).toBe("r0");
    expect(said).toEqual([]);
    expect(suiteDialogNow()).toContain("Annex changed on another computer");
  });
});
