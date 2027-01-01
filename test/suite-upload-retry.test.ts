import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FileAnswer, SuiteState } from "../src/suite/suite-account.ts";
import { plotFileKey, type LocalJob } from "../src/suite/suite-jobs.ts";

const account = vi.hoisted(() => ({
  suiteState: vi.fn<() => SuiteState>(),
  uploadJobFile: vi.fn<(jobId: string, revision: string, text: string) => Promise<FileAnswer>>(),
}));

vi.mock(import("../src/suite/suite-account.ts"), async (importOriginal) => ({
  ...await importOriginal(),
  ...account,
  onSuiteChange: () => () => undefined,
  startSuite: async () => undefined,
  sendJobs: async () => [],
}));

const projectId = "10000000-0000-4000-8000-000000000001";
const jobId = "20000000-0000-4000-8000-000000000001";
const name = "Collier";
const fileName = `${name}.plt`;
const path = `${name}/${fileName}`;
const raw = '{"project":{}}';
let plots: LocalJob[];
let suiteMain: typeof import("../src/suite/suite-main.ts");
let sendShared: typeof suiteMain.sendShared;
let openPath: string | null;
let page: { hidden: boolean; addEventListener: (kind: string, run: () => void) => void };
let heard: (() => void)[];

function listSave(revision: string, up: string | null = null): void {
  plots = [{ path, name: fileName, share: { projectId: jobId, suite: { jobId, projectId, projectName: name }, sheets: 1, devices: 0, revision } }];
  account.suiteState.mockReturnValue({
    ready: true,
    userId: "editor",
    email: "editor@example.com",
    online: true,
    problem: "",
    projects: [{ id: projectId, name, role: "editor" }],
    jobs: [{ id: jobId, projectId, name, fileName, sheets: 1, devices: 0, revision, savedAt: null, updatedAt: "2026-12-03T12:00:00Z", fileKey: up ? plotFileKey(jobId, up) : null }],
  });
}

beforeEach(async () => {
  vi.resetModules();
  account.uploadJobFile.mockReset().mockResolvedValue({ stored: true });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
  vi.stubGlobal("window", { addEventListener: vi.fn(), setInterval: vi.fn() });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(url === "/api/plots" ? JSON.stringify({ plots }) : raw)));
  openPath = path;
  heard = [];
  page = { hidden: false, addEventListener: (kind, run) => { if (kind === "visibilitychange") heard.push(run); } };
  vi.stubGlobal("document", page);
  listSave("r1");
  suiteMain = await import("../src/suite/suite-main.ts");
  suiteMain.startSuiteLanding({ paint: vi.fn(), plots: () => plots, refreshPlots: async () => undefined, status: vi.fn(), jobOpen: () => false, openPath: () => openPath });
  sendShared = suiteMain.sendShared;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("shared job file upload timing", () => {
  it("retries a transient failure after a short pause", async () => {
    account.uploadJobFile.mockResolvedValueOnce({ stored: false, stop: false, problem: "File store unavailable" });
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledExactlyOnceWith(jobId, "r1", raw);

    vi.setSystemTime(Date.now() + 14_999);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 1);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(2);
    expect(account.uploadJobFile).toHaveBeenLastCalledWith(jobId, "r1", raw);
  });

  it("blocks overlapping sync and the job on screen waits after an upload completes", async () => {
    let finishUpload!: (answer: FileAnswer) => void;
    account.uploadJobFile.mockReturnValueOnce(new Promise((resolve) => { finishUpload = resolve; }));
    const pending = sendShared();
    await vi.waitFor(() => expect(account.uploadJobFile).toHaveBeenCalledTimes(1));
    vi.setSystemTime(Date.now() + 20_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(1);
    finishUpload({ stored: true });
    await pending;

    listSave("r2");
    vi.setSystemTime(Date.now() + 29_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 1_001);
    await sendShared();
    await vi.waitFor(() => expect(account.uploadJobFile).toHaveBeenCalledTimes(2));
    expect(account.uploadJobFile).toHaveBeenLastCalledWith(jobId, "r2", raw);
  });

  it("a big job waits longer between uploads, five minutes at most", async () => {
    account.uploadJobFile.mockResolvedValue({ stored: true, bytes: 6_000_000 });
    await sendShared();
    listSave("r2");
    vi.setSystemTime(Date.now() + 89_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(1);
    account.uploadJobFile.mockResolvedValue({ stored: true, bytes: 150_000_000 });
    vi.setSystemTime(Date.now() + 2_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(2);
    listSave("r3");
    vi.setSystemTime(Date.now() + 5 * 60_000 + 1);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(3);
  });

  it("keeps a permanent failure blocked for the session", async () => {
    account.uploadJobFile.mockResolvedValueOnce({ stored: false, stop: true, problem: "The job file is over 200 MB, too big to keep online." });
    await sendShared();

    vi.setSystemTime(Date.now() + 6 * 60_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledExactlyOnceWith(jobId, "r1", raw);
  });

  // KAL-1016: he takes the big plan out again, and the smaller save never went up until a reload.
  it("asks again for a later save of a job that was too big, and says why until then", async () => {
    const problem = "The job file is over 200 MB, too big to keep online.";
    account.uploadJobFile.mockResolvedValueOnce({ stored: false, stop: true, problem });
    await sendShared();
    expect(suiteMain.notOnlineWhy(jobId)).toBe(problem);
    listSave("r2", "r1");
    vi.setSystemTime(Date.now() + 6 * 60_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenLastCalledWith(jobId, "r2", raw);
    expect(suiteMain.notOnlineWhy(jobId)).toBeNull();
  });

  // KAL-1016: the save dot stayed green while the file store couldn't be reached.
  it("says why a file isn't online while Plot tries it again, and stops saying it once it is", async () => {
    const problem = "Plot couldn't reach its online file store. It tries again later.";
    account.uploadJobFile.mockResolvedValueOnce({ stored: false, stop: false, problem });
    await sendShared();
    expect(suiteMain.notOnlineWhy(jobId)).toBe(problem);
    vi.setSystemTime(Date.now() + 60_000);
    await sendShared();
    expect(suiteMain.notOnlineWhy(jobId)).toBeNull();
  });
});

// KAL-996: a designer who edited a shared job and closed Plot inside the wait left everyone else the older file until
// that same computer opened Plot again. Opening the job had already used the turn.
describe("the last edit reaches the others", () => {
  const openedThenEdited = async (): Promise<void> => {
    await sendShared();
    listSave("r2", "r1");
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(1);
  };
  const sentNow = () => vi.waitFor(() => expect(account.uploadJobFile).toHaveBeenLastCalledWith(jobId, "r2", raw));

  it("goes at once when the job is closed", async () => {
    await openedThenEdited();
    openPath = null;
    suiteMain.sendLastEdits();
    await sentNow();
  });

  it("goes at once when the tab is hidden", async () => {
    await openedThenEdited();
    page.hidden = true;
    for (const run of heard) run();
    await sentNow();
  });

  it("goes when an edit asks while the send before it is still running", async () => {
    let finish!: (answer: FileAnswer) => void;
    account.uploadJobFile.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    const first = sendShared();
    await vi.waitFor(() => expect(account.uploadJobFile).toHaveBeenCalledTimes(1));
    listSave("r2");
    suiteMain.sendLastEdits();
    finish({ stored: true });
    await first;
    await sentNow();
  });

  it("asks before Plot closes only while a save is still on its way", async () => {
    const owed = (revision: string) => suiteMain.lastEditOwed({ jobId, revision });
    await openedThenEdited();
    expect(owed("r2")).toBe(true);
    listSave("r2", "r2");
    expect(owed("r2")).toBe(false);
    expect(suiteMain.lastEditOwed(null)).toBe(false);
    // A viewer sends nothing, so there is nothing to ask about.
    listSave("r2", "r1");
    const state = account.suiteState();
    account.suiteState.mockReturnValue({ ...state, projects: [{ id: projectId, name, role: "viewer" }] });
    expect(owed("r2")).toBe(false);
    account.suiteState.mockReturnValue({ ...state, online: false });
    expect(owed("r2")).toBe(false);
  });

  it("doesn't ask when the last try failed: closing later would change nothing", async () => {
    account.uploadJobFile.mockResolvedValue({ stored: false, stop: false, problem: "File store unavailable" });
    await sendShared();
    expect(suiteMain.lastEditOwed({ jobId, revision: "r1" })).toBe(false);
  });
});
