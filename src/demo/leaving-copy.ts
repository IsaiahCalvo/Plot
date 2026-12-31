/**
 * The jobs of a page that closes, in localStorage too. In Safari a write to IndexedDB asked for while the window closes
 * is dropped most times, committed or not, while one to localStorage always lands (KAL-1016): a mark drawn right before
 * he closed Plot was gone, and its new revision said the job was saved. Only the jobs whose write is still on its way go
 * here. The next start lays them over what IndexedDB holds, writes them there, and drops them from here.
 *
 * A job goes as text with its files by id (blob-dedupe.ts). A file that is not down yet goes with it while there is room.
 */

export type LeavingJob = {
  /** The revision this copy is. Null for a job he deleted. */
  readonly rev: string | null;
  /** The job as text. Null for a job he deleted. */
  readonly text: string | null;
  /** Files the job names that had not landed yet. */
  readonly files?: Readonly<Record<string, string>>;
};
export type LeavingJobs = Readonly<Record<string, LeavingJob>>;

type Shelf = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const isJob = (value: unknown): value is LeavingJob => {
  if (typeof value !== "object" || value === null) return false;
  const { rev, text } = value as LeavingJob;
  return (rev === null || typeof rev === "string") && (text === null || typeof text === "string");
};

export function readLeaving(shelf: Shelf, key: string): LeavingJobs {
  try {
    const kept: unknown = JSON.parse(shelf.getItem(key) ?? "{}");
    if (typeof kept !== "object" || kept === null) return {};
    return Object.fromEntries(Object.entries(kept).filter(([, job]) => isJob(job)));
  } catch {
    return {};
  }
}

function write(shelf: Shelf, key: string, jobs: LeavingJobs): boolean {
  try {
    if (Object.keys(jobs).length === 0) shelf.removeItem(key);
    else shelf.setItem(key, JSON.stringify(jobs));
    return true;
  } catch {
    return false;
  }
}

/** Keeps these jobs beside any another tab left. True when they are down. */
export function keepLeaving(shelf: Shelf, key: string, jobs: LeavingJobs): boolean {
  const all = { ...readLeaving(shelf, key), ...jobs };
  if (write(shelf, key, all)) return true;
  // No room for all of it: one at a time, the short ones first, each without the files that came along.
  let kept: LeavingJobs = readLeaving(shelf, key);
  let every = true;
  for (const [path, job] of Object.entries(jobs).sort(([, a], [, b]) => (a.text?.length ?? 0) - (b.text?.length ?? 0))) {
    const next = { ...kept, [path]: { rev: job.rev, text: job.text } };
    if (!job.files && write(shelf, key, next)) kept = next;
    else every = false;
  }
  return every;
}

/** `landed` are in IndexedDB now. A copy that is no longer the newest save of its job (`revs`) goes too. */
export function dropLeaving(shelf: Shelf, key: string, landed: ReadonlyMap<string, string | null>, revs: Readonly<Record<string, string>>): void {
  const kept = readLeaving(shelf, key);
  const left = Object.fromEntries(Object.entries(kept).filter(([path, job]) => (revs[path] ?? null) === job.rev && !(landed.has(path) && landed.get(path) === job.rev)));
  if (Object.keys(left).length !== Object.keys(kept).length) write(shelf, key, left);
}

/** The left jobs that are the newest save of their job: `revs` went to localStorage with them, or never got there. */
export function leavingToTake(jobs: LeavingJobs, revs: Readonly<Record<string, string>> | null): [string, LeavingJob][] {
  return Object.entries(jobs).filter(([path, job]) => revs === null || (revs[path] ?? null) === job.rev);
}
