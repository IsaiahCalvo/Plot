import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FileAnswer, SuiteState } from "../src/suite/suite-account.ts";
import type { LocalJob } from "../src/suite/suite-jobs.ts";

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
let sendShared: typeof import("../src/suite/suite-main.ts").sendShared;

function listSave(revision: string): void {
  plots = [{ path, name: fileName, share: { projectId: jobId, suite: { jobId, projectId, projectName: name }, sheets: 1, devices: 0, revision } }];
  account.suiteState.mockReturnValue({
    ready: true,
    userId: "editor",
    email: "editor@example.com",
    online: true,
    problem: "",
    projects: [{ id: projectId, name, role: "editor" }],
    jobs: [{ id: jobId, projectId, name, fileName, sheets: 1, devices: 0, revision, savedAt: null, updatedAt: "2026-12-03T12:00:00Z", fileKey: null }],
  });
}

beforeEach(async () => {
  vi.resetModules();
  account.uploadJobFile.mockReset().mockResolvedValue({ stored: true });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
  vi.stubGlobal("window", { addEventListener: vi.fn(), setInterval: vi.fn() });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(raw)));
  listSave("r1");
  const suiteMain = await import("../src/suite/suite-main.ts");
  suiteMain.startSuiteLanding({ paint: vi.fn(), plots: () => plots, refreshPlots: async () => undefined, status: vi.fn(), jobOpen: () => false });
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

  it("blocks overlapping sync and waits five minutes after upload completes", async () => {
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
    vi.setSystemTime(Date.now() + 5 * 60_000 - 1);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 1);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledTimes(2);
    expect(account.uploadJobFile).toHaveBeenLastCalledWith(jobId, "r2", raw);
  });

  it("keeps a permanent failure blocked for the session", async () => {
    account.uploadJobFile.mockResolvedValueOnce({ stored: false, stop: true, problem: "The job file is over 200 MB, too big to keep online." });
    await sendShared();

    vi.setSystemTime(Date.now() + 6 * 60_000);
    await sendShared();
    expect(account.uploadJobFile).toHaveBeenCalledExactlyOnceWith(jobId, "r1", raw);
  });
});
