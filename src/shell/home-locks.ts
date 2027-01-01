/**
 * Locked documents (KAL-1001, Survey's documentLockService.js): a document
 * declared final opens, prints and exports, and takes no change until it is
 * unlocked.
 *
 * A document in a Kal Voe project is locked on the server, which refuses
 * every save to it (Survey's plot_lock_job). One kept only on this device is
 * locked here. This book holds both, by the job's own id, so a shared lock
 * still holds with no connection.
 */
export const LOCKS_KEY = "plot.home.locks.v1";
export const LOCK_LABEL_MAX = 120;

export type DocLock = {
  readonly at: string;
  readonly label?: string;
  /** Who locked it: "you", or a person's name; absent when not known. */
  readonly by?: string;
  /** Locked in the Kal Voe project, not only here. */
  readonly server?: true;
};

type Store = Pick<Storage, "getItem" | "setItem"> | null | undefined;

function storage(): Store {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function readLocks(store: Store = storage()): Record<string, DocLock> {
  try {
    const raw: unknown = JSON.parse(store?.getItem(LOCKS_KEY) ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter((entry): entry is [string, DocLock] => {
      const lock = entry[1] as DocLock | null;
      return Boolean(lock) && typeof lock === "object" && typeof lock!.at === "string";
    }));
  } catch {
    return {};
  }
}

/** Throws when this browser keeps no storage: a lock that would not hold must not look as if it does. */
function writeLocks(locks: Record<string, DocLock>, store: Store): void {
  if (!store) throw new Error("This browser keeps no storage, so Plot can't lock documents here.");
  store.setItem(LOCKS_KEY, JSON.stringify(locks));
}

/** The id a document is locked under: its shared job's, else its own. */
export function lockId(project: { readonly id?: string; readonly suite?: { readonly jobId: string } | null } | null | undefined): string {
  return (project?.suite?.jobId ?? project?.id ?? "").toLowerCase();
}

export function lockOf(id: string, store: Store = storage()): DocLock | null {
  return id ? readLocks(store)[id] ?? null : null;
}

export function putLock(id: string, lock: DocLock, store: Store = storage()): void {
  writeLocks({ ...readLocks(store), [id]: lock }, store);
}

export function dropLock(id: string, store: Store = storage()): void {
  const { [id]: gone, ...rest } = readLocks(store);
  if (gone) writeLocks(rest, store);
}

type ServerJob = { readonly id: string; readonly lockedAt?: string | null; readonly lockedBy?: string | null; readonly lockedLabel?: string | null; readonly canManage?: boolean };

/** Take the server's word for the jobs it lists; the locks made here on this device's own documents stay. True when any changed. */
export function mirrorServerLocks(jobs: readonly ServerJob[], userId: string | null, store: Store = storage()): boolean {
  const locks = readLocks(store);
  const before = JSON.stringify(locks);
  for (const job of jobs) {
    // A server from before locks says nothing about them.
    if (job.canManage === undefined) continue;
    if (job.lockedAt) locks[job.id] = { at: job.lockedAt, ...(job.lockedLabel ? { label: job.lockedLabel } : {}), ...(job.lockedBy && job.lockedBy === userId ? { by: "you" } : {}), server: true };
    else if (locks[job.id]?.server) delete locks[job.id];
  }
  if (JSON.stringify(locks) === before) return false;
  try {
    writeLocks(locks, store);
  } catch {
    return false;
  }
  return true;
}

/** Survey's words for a locked document's note (LockBanner.jsx). */
export function lockedWords(lock: DocLock): string {
  const at = new Date(lock.at);
  const when = Number.isNaN(at.getTime()) ? "" : ` on ${at.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}`;
  return `Signed off${when}${lock.by ? ` by ${lock.by}` : ""}.${lock.label ? ` Label: "${lock.label}".` : ""} Edits are disabled.`;
}

/** What a rename, a move or a save of a locked document answers. */
export const LOCKED_REFUSAL = "This document is locked. Unlock it to change it.";
