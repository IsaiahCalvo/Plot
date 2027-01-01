/**
 * KAL-907: Home's labels and Last opened in the Kal Voe account, as Survey's
 * (document_tags, document_opens) and Walkthru's (walkthrough_labels,
 * walkthrough_opens), so they follow the person to every device.
 *
 * The rows are Plot's own, in Survey's database (schema plot, migration
 * 20261217120000_plot_kal_907_job_labels_and_opens.sql in Survey's repo):
 * plot.job_labels and plot.job_opens, one row per person and job, keyed by
 * the job's own id (home-marks.ts markKey), reached through public.plot_*
 * functions as every Plot row is:
 *
 *   plot_list_job_marks()                  this person's labels and opens
 *   plot_set_job_labels(job, labels[])     one job's labels, replaced
 *   plot_mark_job_opened(job)              an open, on the server's clock
 *   plot_merge_job_marks(marks jsonb)      what a device kept, added once
 *
 * Signed in, the account is the store and the device keeps its copy (the
 * signed-in person's book in home-marks.ts), so Home draws at once and works
 * offline. On sign-in, what the device has (that person's book and the guest
 * book) is added to the account once, then the account's rows are read back
 * and replace the copy. A change made while the account can't be reached is
 * remembered and sent on the next sync. If the tables are not there yet, the
 * device copy is used as before, with no error shown.
 */
import { LABEL_MAX_LENGTH, type LabelBook } from "./home-ledger.ts";
import { isJobKey, LABELS_KEY, OPENED_KEY, readLabelBook, readOpened, writeLabelBook, writeOpened, type Store } from "./home-marks.ts";

export type RpcAnswer = { data: unknown; error: { message?: string; code?: string } | null };
export type MarksRpc = (name: string, args: Record<string, unknown>) => Promise<RpcAnswer>;

/** How the account's marks stand for this visit. */
export type AccountMarksStatus = "idle" | "loading" | "ready" | "missing" | "offline";

const UPLOADED_KEY = "plot.home.marks.uploaded.v1";
const PENDING_KEY = "plot.home.marks.pending.v1";
/** The account keeps at most this many label rows per person (the database's cap). */
export const ACCOUNT_LABEL_CAP = 2000;
/** A label is 1 to 40 characters, as Survey's tags. */
export const LABEL_MAX = LABEL_MAX_LENGTH;

let rpc: MarksRpc = async (name, args) => {
  const { suiteRpc } = await import("../suite/suite-account.ts");
  return (await suiteRpc(name, args)) as RpcAnswer;
};

let current: { userId: string; status: AccountMarksStatus; run: Promise<void> | null } | null = null;
const listeners = new Set<() => void>();

/** Tests hand in their own client. */
export function setMarksRpc(next: MarksRpc): void {
  rpc = next;
}

export function resetAccountMarks(): void {
  current = null;
}

export function onAccountMarks(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function changed(): void {
  for (const listener of listeners) listener();
}

export function accountMarksStatus(userId: string | null | undefined): AccountMarksStatus {
  return userId && current?.userId === userId ? current.status : "idle";
}

function storage(): Store {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The tables or functions are not in this database yet (an older Survey): fall back to the device, quietly. */
export function isMissing(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code && ["PGRST202", "PGRST205", "42883", "42P01", "3F000"].includes(error.code)) return true;
  return /does not exist|could not find the function|schema cache/i.test(error.message ?? "");
}

function readJson<T>(key: string, store: Store, fallback: T): T {
  try {
    const raw: unknown = JSON.parse(store?.getItem(key) ?? "null");
    return raw && typeof raw === "object" ? raw as T : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown, store: Store): void {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    // A browser that keeps nothing sends again next visit.
  }
}

type Pending = { labels: string[]; opened: string[] };

function pendingFor(userId: string, store: Store): Pending {
  const all = readJson<Record<string, Partial<Pending>>>(PENDING_KEY, store, {});
  const one = all[userId] ?? {};
  return { labels: Array.isArray(one.labels) ? one.labels.filter(isJobKey) : [], opened: Array.isArray(one.opened) ? one.opened.filter(isJobKey) : [] };
}

function writePending(userId: string, pending: Pending, store: Store): void {
  const all = readJson<Record<string, Pending>>(PENDING_KEY, store, {});
  if (!pending.labels.length && !pending.opened.length) delete all[userId];
  else all[userId] = { labels: [...new Set(pending.labels)], opened: [...new Set(pending.opened)] };
  writeJson(PENDING_KEY, all, store);
}

function addPending(userId: string, kind: keyof Pending, keys: readonly string[], store: Store): void {
  const pending = pendingFor(userId, store);
  pending[kind] = [...pending[kind], ...keys.filter(isJobKey)];
  writePending(userId, pending, store);
}

function uploaded(userId: string, store: Store): boolean {
  const all = readJson<Record<string, boolean>>(UPLOADED_KEY, store, {});
  return all[userId] === true;
}

function markUploaded(userId: string, store: Store): void {
  writeJson(UPLOADED_KEY, { ...readJson<Record<string, boolean>>(UPLOADED_KEY, store, {}), [userId]: true }, store);
}

/** Labels as the account keeps them: trimmed, 1 to 40 characters, each once (case aside). */
export function cleanLabels(labels: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of labels) {
    const label = raw.trim();
    if (!label || label.length > LABEL_MAX) continue;
    if (!out.some((one) => one.toLowerCase() === label.toLowerCase())) out.push(label);
  }
  return out;
}

/**
 * What a device adds to the account on sign-in: the person's own book and the
 * guest book on this device, joined, only for keys that are job ids.
 */
export function deviceMarks(userId: string, store: Store): { job_id: string; labels: string[]; opened_at: string | null }[] {
  const labels = new Map<string, string[]>();
  const opened = new Map<string, string>();
  for (const owner of ["guest", userId]) {
    for (const [key, list] of Object.entries(readLabelBook(owner, store))) {
      if (!isJobKey(key)) continue;
      labels.set(key, cleanLabels([...(labels.get(key) ?? []), ...list]));
    }
    for (const [key, at] of Object.entries(readOpened(owner, store))) {
      if (!isJobKey(key)) continue;
      if (!opened.has(key) || at > opened.get(key)!) opened.set(key, at);
    }
  }
  const keys = [...new Set([...labels.keys(), ...opened.keys()])].sort();
  return keys.map((key) => ({ job_id: key, labels: labels.get(key) ?? [], opened_at: opened.get(key) ?? null }));
}

/** The rows plot_list_job_marks returns, as a book and a Last opened map. */
export function readAccountRows(rows: unknown): { labels: LabelBook; opened: Record<string, string> } {
  const labels: LabelBook = {};
  const opened: Record<string, string> = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row !== "object") continue;
    const { job_id: id, labels: list, opened_at: at } = row as { job_id?: unknown; labels?: unknown; opened_at?: unknown };
    if (typeof id !== "string" || !isJobKey(id)) continue;
    const key = id.toLowerCase();
    const clean = cleanLabels(Array.isArray(list) ? list.filter((label): label is string => typeof label === "string") : []);
    if (clean.length) labels[key] = clean;
    if (typeof at === "string" && Number.isFinite(Date.parse(at))) opened[key] = new Date(at).toISOString();
  }
  return { labels, opened };
}

/**
 * The account was deleted (Settings > Delete account): this device forgets its
 * copy of that person's labels and Last opened, and what it still meant to
 * send. The guest's book and other people's stay.
 */
export function forgetAccountMarks(userId: string | null | undefined, store: Store = storage()): void {
  if (!userId) return;
  if (current?.userId === userId) {
    current = null;
    changed();
  }
  for (const key of [PENDING_KEY, UPLOADED_KEY, LABELS_KEY, OPENED_KEY]) {
    const all = readJson<Record<string, unknown>>(key, store, {});
    if (!(userId in all)) continue;
    delete all[userId];
    writeJson(key, all, store);
  }
}

/**
 * Bring the account and this device into step for one person: add what the
 * device kept (once), send what changed while away, then read the account's
 * rows back as the device copy. Keys that are not job ids stay as they were.
 */
export function syncAccountMarks(userId: string | null | undefined, options: { force?: boolean; store?: Store } = {}): Promise<void> {
  if (!userId) {
    if (current) {
      current = null;
      changed();
    }
    return Promise.resolve();
  }
  if (current?.userId === userId && current.run) return current.run;
  if (current?.userId === userId && !options.force && (current.status === "ready" || current.status === "missing")) return Promise.resolve();
  const store = options.store === undefined ? storage() : options.store;
  const was = current?.userId === userId ? current.status : "idle";
  const signature = () => JSON.stringify([readLabelBook(userId, store), readOpened(userId, store)]);
  const before = signature();
  const entry: { userId: string; status: AccountMarksStatus; run: Promise<void> | null } = { userId, status: "loading", run: null };
  current = entry;
  const still = () => current === entry;
  entry.run = (async () => {
    try {
      // 1. Once per person on this device: add what the device kept.
      if (!uploaded(userId, store)) {
        const marks = deviceMarks(userId, store);
        if (marks.length) {
          const answer = await rpc("plot_merge_job_marks", { p_marks: marks });
          if (answer.error) throw answer.error;
        }
        markUploaded(userId, store);
      }
      // 2. What changed while the account could not be reached.
      const pending = pendingFor(userId, store);
      if (pending.labels.length || pending.opened.length) {
        const book = readLabelBook(userId, store);
        const opened = readOpened(userId, store);
        const left: Pending = { labels: [], opened: [] };
        for (const key of pending.labels) {
          const answer = await rpc("plot_set_job_labels", { p_job_id: key, p_labels: cleanLabels(book[key] ?? []) });
          if (answer.error) {
            if (isMissing(answer.error)) throw answer.error;
            left.labels.push(key);
          }
        }
        const opens = pending.opened.filter((key) => opened[key]).map((key) => ({ job_id: key, labels: [], opened_at: opened[key] }));
        if (opens.length) {
          const answer = await rpc("plot_merge_job_marks", { p_marks: opens });
          if (answer.error) {
            if (isMissing(answer.error)) throw answer.error;
            left.opened.push(...pending.opened);
          }
        }
        writePending(userId, left, store);
      }
      // 3. The account is the store: its rows become this device's copy.
      const answer = await rpc("plot_list_job_marks", {});
      if (answer.error) throw answer.error;
      if (!still()) return;
      const account = readAccountRows(answer.data);
      const localLabels = readLabelBook(userId, store);
      const localOpened = readOpened(userId, store);
      const stillPending = pendingFor(userId, store);
      const book: LabelBook = { ...account.labels };
      const opened: Record<string, string> = { ...account.opened };
      for (const [key, list] of Object.entries(localLabels)) {
        // A path key stays on the device; a change still waiting to go keeps the device's word.
        if (!isJobKey(key) || stillPending.labels.includes(key)) book[key] = list;
      }
      for (const key of stillPending.labels) if (!localLabels[key]) delete book[key];
      for (const [key, at] of Object.entries(localOpened)) {
        if (!isJobKey(key) || (stillPending.opened.includes(key) && (!opened[key] || at > opened[key]!))) opened[key] = at;
      }
      writeLabelBook(userId, book, store);
      writeOpened(userId, opened, store);
      entry.status = "ready";
    } catch (error) {
      if (!still()) return;
      entry.status = isMissing(error as { message?: string; code?: string }) ? "missing" : "offline";
    } finally {
      entry.run = null;
    }
    // Home repaints only when something it shows moved.
    if (still() && (entry.status !== was || signature() !== before)) changed();
  })();
  return entry.run;
}

/**
 * A change of labels while signed in: the device copy is already written; send
 * each job whose labels moved. One that can't go now waits for the next sync.
 */
export async function sendLabelChanges(userId: string | null | undefined, before: LabelBook, after: LabelBook, store: Store = storage()): Promise<void> {
  if (!userId || accountMarksStatus(userId) === "missing") return;
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => isJobKey(key) && !sameLabels(before[key], after[key]));
  const failed: string[] = [];
  for (const key of keys) {
    try {
      const answer = await rpc("plot_set_job_labels", { p_job_id: key, p_labels: cleanLabels(after[key] ?? []) });
      if (answer.error) {
        if (isMissing(answer.error)) return markMissing(userId);
        failed.push(key);
      }
    } catch {
      failed.push(key);
    }
  }
  if (failed.length) addPending(userId, "labels", failed, store);
}

/** An open while signed in: the account stamps its own clock; the device copy takes that time. */
export async function sendOpened(userId: string | null | undefined, key: string, store: Store = storage()): Promise<string | null> {
  if (!userId || !isJobKey(key) || accountMarksStatus(userId) === "missing") return null;
  try {
    const answer = await rpc("plot_mark_job_opened", { p_job_id: key });
    if (answer.error) {
      if (isMissing(answer.error)) markMissing(userId);
      else addPending(userId, "opened", [key], store);
      return null;
    }
    const at = typeof answer.data === "string" && Number.isFinite(Date.parse(answer.data)) ? new Date(answer.data).toISOString() : null;
    if (at) writeOpened(userId, { ...readOpened(userId, store), [key]: at }, store);
    return at;
  } catch {
    addPending(userId, "opened", [key], store);
    return null;
  }
}

function markMissing(userId: string): void {
  if (current?.userId === userId) current.status = "missing";
  else current = { userId, status: "missing", run: null };
}

function sameLabels(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  const left = a ?? [];
  const right = b ?? [];
  return left.length === right.length && left.every((label, index) => label === right[index]);
}
