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
});
