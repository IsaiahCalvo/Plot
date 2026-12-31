import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JobToSend } from "../src/suite/suite-jobs.ts";

// Two companies share the same .plt. The first one's row holds the file's id, in a Project the second can't see, so
// the server refused the second one's send for good: "You can't change jobs in that Project" about his own Project.
const MINE = "10000000-0000-4000-8000-000000000001";
const FILE = "20000000-0000-4000-8000-000000000001";

const account = vi.hoisted(() => ({
  state: { ready: true, email: "b@example.com", online: true, problem: "", projects: [] as unknown[], jobs: [] as unknown[] },
  sent: [] as string[],
  taken: new Set<string>(),
  linked: [] as string[],
}));
vi.mock("../src/suite/suite-account.ts", () => ({
  suiteState: () => account.state, onSuiteChange: () => () => undefined, startSuite: async () => undefined, refreshSuite: async () => undefined,
  sendJobs: async (jobs: readonly JobToSend[]) => jobs.flatMap((job) => {
    account.sent.push(job.row.p_id);
    return account.taken.has(job.row.p_id) || account.taken.has("every") ? [{ path: job.path, problem: "You can't change jobs in that Project.", taken: true as const }] : [];
  }),
  removeJob: async () => null, uploadJobFile: async () => ({ stored: true }), downloadJobFile: async () => ({ problem: "no" }),
}));

const store = new Map<string, string>();
const said: string[] = [];
let plot = { path: "Annex/Annex.plt", name: "Annex.plt", projectName: "Annex", modifiedAt: "2026-12-02T10:00:00Z", share: { projectId: FILE, suite: { jobId: FILE, projectId: MINE, projectName: "Mine" }, sheets: 1, devices: 1, revision: "r1" } };
const g = globalThis as Record<string, unknown>;
const fetchWas = g.fetch;
beforeAll(() => {
  g.window = { addEventListener: () => undefined, setInterval: () => 0 };
  g.localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
  g.fetch = async (_url: string, init?: { body: string }) => {
    if (!init) return { ok: true, json: async () => ({ plots: [plot] }) };
    const { link } = JSON.parse(init.body) as { link: { jobId: string; projectId: string; projectName: string } };
    account.linked.push(link.jobId);
    plot = { ...plot, share: { ...plot.share, suite: link } };
    return { ok: true, json: async () => ({ revision: "r1" }) };
  };
});
afterAll(() => { delete g.window; delete g.localStorage; g.fetch = fetchWas; });

describe("a job whose row someone else holds", () => {
  beforeEach(() => {
    vi.resetModules();
    store.clear(); said.length = 0; account.sent.length = 0; account.linked.length = 0; account.taken = new Set([FILE]);
    account.state = { ...account.state, projects: [{ id: MINE, name: "Mine", role: "editor" }] };
    plot = { ...plot, share: { ...plot.share, suite: { jobId: FILE, projectId: MINE, projectName: "Mine" } } };
  });
  const send = async () => {
    const { sendShared, startSuiteLanding } = await import("../src/suite/suite-main.ts");
    void startSuiteLanding({ paint: () => undefined, plots: () => [plot] as never, refreshPlots: async () => undefined, status: (words: string) => void said.push(words), jobOpen: () => false } as never);
    await sendShared();
    await vi.waitFor(() => expect(account.sent.length).toBeGreaterThan(0));
    await new Promise((done) => setTimeout(done, 20));
  };

  it("takes a row of its own and goes up, with nothing said", async () => {
    await send();
    expect(account.linked).toHaveLength(1);
    expect(account.linked[0]).not.toBe(FILE);
    expect(account.sent).toEqual([FILE, account.linked[0]]);
    expect(said).toEqual([]);
  });

  it("asks for a new row once, then says why it can't", async () => {
    account.taken.add("every");
    await send();
    expect(account.linked).toHaveLength(1);
    expect(said.join()).toContain("You can't change jobs in that Project.");
  });

  it("a job that was up before was moved out of his reach: it keeps its row and says so", async () => {
    store.set("plot.suite.knownSaves", JSON.stringify({ [FILE]: "r0" }));
    await send();
    expect(account.linked).toEqual([]);
    expect(said.join()).toContain("You can't change jobs in that Project.");
  });
});
