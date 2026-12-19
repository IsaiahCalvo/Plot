import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  accountMarksStatus,
  cleanLabels,
  deviceMarks,
  isMissing,
  onAccountMarks,
  readAccountRows,
  resetAccountMarks,
  sendLabelChanges,
  sendOpened,
  setMarksRpc,
  syncAccountMarks,
  type MarksRpc,
  type RpcAnswer,
} from "../src/shell/home-marks-account.ts";
import { docKey, markKey, migrateMarkKeys, readLabelBook, readOpened, writeLabelBook, writeOpened, markOpened } from "../src/shell/home-marks.ts";

/**
 * KAL-907 follow-up (owner 2026-12-17): Plot's labels and Last opened live in
 * the Kal Voe account, as Survey's and Walkthru's, keyed by the job's own id,
 * so they follow the person to another device. Signed out, the device keeps
 * them as before. The account is reached through a mocked client here.
 */

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const U = "11111111-1111-4111-8111-111111111111";

function memoryStore(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, String(value)),
  };
}

type Call = { name: string; args: Record<string, unknown> };

/** A pretend account: rows per job, and every call written down. */
function fakeAccount(seed: Record<string, { labels?: string[]; opened_at?: string | null }> = {}, options: { missing?: boolean; offline?: boolean; now?: string } = {}) {
  const rows = new Map(Object.entries(seed).map(([id, row]) => [id, { labels: row.labels ?? [], opened_at: row.opened_at ?? null }]));
  const calls: Call[] = [];
  const now = options.now ?? "2026-12-17T12:00:00.000Z";
  const rpc: MarksRpc = async (name, args): Promise<RpcAnswer> => {
    calls.push({ name, args });
    if (options.missing) return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${name}` } };
    if (options.offline) return { data: null, error: { message: "TypeError: Failed to fetch" } };
    if (name === "plot_list_job_marks") return { data: [...rows].map(([job_id, row]) => ({ job_id, ...row })), error: null };
    if (name === "plot_set_job_labels") {
      const id = String(args.p_job_id);
      rows.set(id, { ...(rows.get(id) ?? { opened_at: null }), labels: args.p_labels as string[] });
      return { data: args.p_labels, error: null };
    }
    if (name === "plot_mark_job_opened") {
      const id = String(args.p_job_id);
      rows.set(id, { ...(rows.get(id) ?? { labels: [] }), opened_at: now });
      return { data: now, error: null };
    }
    if (name === "plot_merge_job_marks") {
      for (const mark of args.p_marks as { job_id: string; labels: string[]; opened_at: string | null }[]) {
        const have = rows.get(mark.job_id) ?? { labels: [], opened_at: null };
        const at = mark.opened_at && mark.opened_at > now ? now : mark.opened_at;
        rows.set(mark.job_id, { labels: cleanLabels([...have.labels, ...mark.labels]), opened_at: at && (!have.opened_at || at > have.opened_at) ? at : have.opened_at });
      }
      return { data: (args.p_marks as unknown[]).length, error: null };
    }
    return { data: null, error: { message: "unknown" } };
  };
  return { rows, calls, rpc };
}

beforeEach(() => resetAccountMarks());
afterEach(() => resetAccountMarks());

describe("a mark's key is the job's own id", () => {
  it("uses the Plot Project id (= plot.jobs.id once shared), the same on every device", () => {
    expect(markKey({ path: "Tower/Level 1.plt", share: { projectId: A.toUpperCase() } })).toBe(A);
    expect(markKey({ path: "", remote: { id: B } })).toBe(B);
    // A file that does not open has no id to read: its path, kept on this device only.
    expect(markKey({ path: "Tower/Broken.plt" })).toBe("Tower/Broken.plt");
    // Rows are still picked by their row key.
    expect(docKey({ path: "Tower/Level 1.plt" })).toBe("Tower/Level 1.plt");
  });

  it("moves round 4's path and remote:<id> keys to the job id, in every person's book, joining labels", () => {
    const store = memoryStore();
    writeLabelBook("guest", { "Tower/Level 1.plt": ["Bid"], [`remote:${B}`]: ["Theirs"], "Tower/Broken.plt": ["Keep"] }, store);
    writeLabelBook(U, { "Tower/Level 1.plt": ["Mine"], [A]: ["bid", "Fire"] }, store);
    markOpened("guest", "Tower/Level 1.plt", "2026-12-10T00:00:00.000Z", store);
    const moved = migrateMarkKeys([
      { path: "Tower/Level 1.plt", share: { projectId: A } },
      { path: "", remote: { id: B } },
      { path: "Tower/Broken.plt" },
    ], store);
    expect(moved).toBe(true);
    expect(readLabelBook("guest", store)).toEqual({ [A]: ["Bid"], [B]: ["Theirs"], "Tower/Broken.plt": ["Keep"] });
    expect(readLabelBook(U, store)).toEqual({ [A]: ["bid", "Fire", "Mine"] });
    expect(readOpened("guest", store)).toEqual({ [A]: "2026-12-10T00:00:00.000Z" });
    // Once moved, nothing more to do.
    expect(migrateMarkKeys([{ path: "Tower/Level 1.plt", share: { projectId: A } }], store)).toBe(false);
  });
});

describe("signed in, the account is the store", () => {
  it("adds what the device kept once on sign-in (the person's book and the guest book), then reads the account back", async () => {
    const store = memoryStore();
    writeLabelBook("guest", { [A]: ["Bid"], "Tower/Broken.plt": ["Keep"] }, store);
    writeLabelBook(U, { [A]: ["Fire"] }, store);
    writeOpened("guest", { [A]: "2026-12-10T00:00:00.000Z" }, store);
    const account = fakeAccount({ [B]: { labels: ["From laptop"], opened_at: "2026-12-16T09:00:00.000Z" } });
    setMarksRpc(account.rpc);
    let painted = 0;
    const off = onAccountMarks(() => painted++);
    await syncAccountMarks(U, { store });
    off();
    expect(account.calls.map((call) => call.name)).toEqual(["plot_merge_job_marks", "plot_list_job_marks"]);
    expect(account.calls[0]!.args.p_marks).toEqual([{ job_id: A, labels: ["Bid", "Fire"], opened_at: "2026-12-10T00:00:00.000Z" }]);
    // The account's rows become this device's copy; a path-keyed label stays on the device.
    expect(readLabelBook(U, store)).toEqual({ [A]: ["Bid", "Fire"], [B]: ["From laptop"] });
    expect(readOpened(U, store)).toEqual({ [A]: "2026-12-10T00:00:00.000Z", [B]: "2026-12-16T09:00:00.000Z" });
    expect(accountMarksStatus(U)).toBe("ready");
    expect(painted).toBe(1);
    // A later read does not add the device's marks again.
    account.calls.length = 0;
    await syncAccountMarks(U, { store, force: true });
    expect(account.calls.map((call) => call.name)).toEqual(["plot_list_job_marks"]);
  });

  it("shows labels made on another device: the account's rows replace the device copy", async () => {
    const store = memoryStore();
    const account = fakeAccount({ [A]: { labels: ["Bid"] } });
    setMarksRpc(account.rpc);
    await syncAccountMarks(U, { store });
    expect(readLabelBook(U, store)).toEqual({ [A]: ["Bid"] });
    account.rows.set(A, { labels: ["Bid", "Phase 2"], opened_at: null });
    account.rows.delete(B);
    await syncAccountMarks(U, { store, force: true });
    expect(readLabelBook(U, store)).toEqual({ [A]: ["Bid", "Phase 2"] });
  });

  it("sends each job whose labels changed, and only job ids", async () => {
    const store = memoryStore();
    const account = fakeAccount();
    setMarksRpc(account.rpc);
    await sendLabelChanges(U, { [A]: ["Bid"], [B]: ["Keep"], "Tower/Broken.plt": ["x"] }, { [A]: ["Bid", "Fire"], [B]: ["Keep"], "Tower/Broken.plt": ["y"] }, store);
    expect(account.calls).toEqual([{ name: "plot_set_job_labels", args: { p_job_id: A, p_labels: ["Bid", "Fire"] } }]);
    account.calls.length = 0;
    await sendLabelChanges(U, { [A]: ["Bid"] }, {}, store);
    expect(account.calls).toEqual([{ name: "plot_set_job_labels", args: { p_job_id: A, p_labels: [] } }]);
  });

  it("stamps an open with the account's clock", async () => {
    const store = memoryStore();
    const account = fakeAccount({}, { now: "2026-12-17T12:00:00.000Z" });
    setMarksRpc(account.rpc);
    expect(await sendOpened(U, A, store)).toBe("2026-12-17T12:00:00.000Z");
    expect(readOpened(U, store)).toEqual({ [A]: "2026-12-17T12:00:00.000Z" });
    expect(await sendOpened(U, "Tower/Broken.plt", store)).toBeNull();
    expect(account.calls).toHaveLength(1);
  });

  it("keeps a change made while offline and sends it on the next sync, before reading back", async () => {
    const store = memoryStore();
    const away = fakeAccount({}, { offline: true });
    setMarksRpc(away.rpc);
    writeLabelBook(U, { [A]: ["Bid"] }, store);
    await sendLabelChanges(U, {}, { [A]: ["Bid"] }, store);
    markOpened(U, B, "2026-12-17T08:00:00.000Z", store);
    await sendOpened(U, B, store);
    const back = fakeAccount({ [A]: { labels: ["Old"] } });
    setMarksRpc(back.rpc);
    await syncAccountMarks(U, { store });
    const names = back.calls.map((call) => call.name);
    expect(names.slice(-3)).toEqual(["plot_set_job_labels", "plot_merge_job_marks", "plot_list_job_marks"]);
    expect(back.rows.get(A)!.labels).toEqual(["Bid"]);
    expect(readLabelBook(U, store)[A]).toEqual(["Bid"]);
    expect(readOpened(U, store)[B]).toBe("2026-12-17T08:00:00.000Z");
  });

  it("works on the device as before when the account's tables are not there yet, with no error", async () => {
    const store = memoryStore();
    writeLabelBook(U, { [A]: ["Bid"] }, store);
    const account = fakeAccount({}, { missing: true });
    setMarksRpc(account.rpc);
    await expect(syncAccountMarks(U, { store })).resolves.toBeUndefined();
    expect(accountMarksStatus(U)).toBe("missing");
    expect(readLabelBook(U, store)).toEqual({ [A]: ["Bid"] });
    // Missing: no more calls for this visit.
    account.calls.length = 0;
    await sendLabelChanges(U, {}, { [A]: ["Bid", "Fire"] }, store);
    expect(await sendOpened(U, A, store)).toBeNull();
    expect(account.calls).toEqual([]);
    expect(isMissing({ code: "42P01", message: 'relation "plot.job_labels" does not exist' })).toBe(true);
    expect(isMissing({ message: "Failed to fetch" })).toBe(false);
  });

  it("signed out, nothing goes to the account", async () => {
    const account = fakeAccount();
    setMarksRpc(account.rpc);
    await syncAccountMarks(null);
    await sendLabelChanges(null, {}, { [A]: ["Bid"] });
    expect(await sendOpened(null, A)).toBeNull();
    expect(account.calls).toEqual([]);
    expect(accountMarksStatus(null)).toBe("idle");
  });
});

describe("the account's rows and the device's marks", () => {
  it("reads rows defensively: bad ids, bad dates and over-long labels are left out", () => {
    expect(readAccountRows([
      { job_id: A.toUpperCase(), labels: ["Bid", " bid ", "x".repeat(41)], opened_at: "2026-12-16T09:00:00Z" },
      { job_id: "nope", labels: ["X"] },
      { job_id: B, labels: [], opened_at: "not a date" },
      null,
    ])).toEqual({ labels: { [A]: ["Bid"] }, opened: { [A]: "2026-12-16T09:00:00.000Z" } });
    expect(readAccountRows(null)).toEqual({ labels: {}, opened: {} });
  });

  it("joins the guest book and the person's book, newest open, job ids only", () => {
    const store = memoryStore();
    writeLabelBook("guest", { [A]: ["Bid"], "x.plt": ["no"] }, store);
    writeLabelBook(U, { [A]: ["BID", "Fire"] }, store);
    writeOpened("guest", { [A]: "2026-12-01T00:00:00.000Z" }, store);
    writeOpened(U, { [A]: "2026-12-05T00:00:00.000Z", [B]: "2026-12-02T00:00:00.000Z" }, store);
    expect(deviceMarks(U, store)).toEqual([
      { job_id: A, labels: ["Bid", "Fire"], opened_at: "2026-12-05T00:00:00.000Z" },
      { job_id: B, labels: [], opened_at: "2026-12-02T00:00:00.000Z" },
    ]);
  });
});

describe("Plot wires it in", () => {
  const main = readFileSync("src/main.ts", "utf8");
  const docs = readFileSync("src/shell/home-docs.ts", "utf8");

  it("reads each row's labels and Last opened by the job's id, and syncs on sign-in and each list refresh", () => {
    expect(main).toContain("doc.labels = book[key] ?? [];");
    expect(main).toMatch(/const key = markKey\(doc\);/);
    expect(main).toMatch(/onSuiteChange\(\(next\) => \{[^]*?syncAccountMarks\(null\)[^]*?syncAccountMarks\(next\.userId, \{ force: again \}\)/);
    expect(main).toMatch(/if \(userId\) void sendLabelChanges\(userId, before, book\);/);
    expect(docs).toContain('`data-home-labels="${esc(markKey(plot))}"`');
  });

  it("keeps a moved job's id, so its labels follow it", () => {
    expect(main).toContain('const newId = kind === "move" && !document.project.suite && isJobKey(oldId) ? document.project.id : crypto.randomUUID();');
  });
});
