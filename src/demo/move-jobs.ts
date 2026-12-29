/**
 * Carry a browser's saved jobs from one address of the test site to another.
 *
 * The test site keeps everything in the browser (demo-idb.ts, demo-api.ts):
 * small settings in localStorage under `plot.`, and the jobs and their
 * backups in IndexedDB, with each big plan PDF or photo stored once in a
 * `blobs` pool. All of it belongs to the address it was saved at, so moving
 * the site to a new address starts every browser empty.
 *
 * A move copies that storage as it is (a snapshot), so nothing about a job's
 * format changes on the way. The receiving browser:
 *  - takes the snapshot whole when it has never saved a job here;
 *  - otherwise keeps everything it has and adds the old jobs beside them. A
 *    job with the same name but different content comes in renamed
 *    "<name> (from old address)", so nothing is overwritten.
 */

import { BLOB_REF_PREFIX, extractBlobsFromJson, leaveMissing, packDeduplicatedJson, unpackDeduplicatedJson } from "../document/blob-dedupe.ts";
import { openSiteDb, SITE_STORES } from "./demo-idb.ts";
import { putWhole } from "./idb-parts.ts";
import { readSnapshot, type MoveStorage, type Snapshot } from "./move-read.ts";

export { MOVE_KIND, MOVE_VERSION, isSnapshot, readSnapshot, type MoveStorage, type Snapshot } from "./move-read.ts";

/** What a renamed job's folder gets, when a job of the same name already sits here. */
export const MOVED_SUFFIX = "from old address";

export type MoveReport = {
  /** True when this browser had no saved jobs, so it took the snapshot whole. */
  readonly replaced: boolean;
  /** Jobs that came in under their own name (`folder/file.plt`). */
  readonly added: readonly string[];
  /** Jobs that came in renamed: [old path, new path]. */
  readonly renamed: readonly (readonly [string, string])[];
  /** Jobs already here, the same as the old copy. */
  readonly same: readonly string[];
  /** Settings this browser already had, kept instead of the old address's. */
  readonly keptHere: readonly string[];
};

export const jobsKey = (prefix: string): string => `${prefix}.plots.v1`;
export const backupsKey = (prefix: string): string => `${prefix}.backups.v1`;
const revisionsKey = (prefix: string): string => `${prefix}.revisions.v1`;

/** Keys that describe this browser's visit, not the user's work: never copied over a value already here. */
const visitKeys = (prefix: string): string[] => [revisionsKey(prefix), `${prefix}.seed-edition`, `${prefix}.last-open.v1`];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The keeps live in localStorage on a browser with no IndexedDB: treat them as keeps either way. */
function normalize(snapshot: Snapshot, prefix: string): Snapshot {
  const local = { ...snapshot.local };
  const keeps = { ...snapshot.keeps };
  for (const key of [jobsKey(prefix), backupsKey(prefix)]) {
    const inLocal = local[key];
    if (inLocal === undefined) continue;
    if (keeps[key] === undefined) keeps[key] = inLocal;
    delete local[key];
  }
  return { ...snapshot, local, keeps };
}

function readKeep<T>(snapshot: Snapshot, key: string): Record<string, T> {
  const raw = snapshot.keeps[key];
  if (!raw) return {};
  const value = unpackDeduplicatedJson<unknown>(raw, (id) => snapshot.blobs[id], leaveMissing);
  return isRecord(value) ? (value as Record<string, T>) : {};
}

/** The saved jobs in `snapshot`, by `folder/file.plt` path. */
export function snapshotJobs(snapshot: Snapshot, prefix: string): Record<string, unknown> {
  return readKeep<unknown>(normalize(snapshot, prefix), jobsKey(prefix));
}

/** True when the browser has never saved a job (the samples only sit in memory until then). */
export function isPristine(snapshot: Snapshot, prefix: string): boolean {
  const s = normalize(snapshot, prefix);
  return s.local[revisionsKey(prefix)] === undefined && s.keeps[jobsKey(prefix)] === undefined;
}

function folderOf(path: string): string {
  return path.split("/")[0] ?? path;
}

/** `here` is the job that keeps the name. Another copy of that same job becomes its own, so it is never sent to the shared one's Project. */
function renamedJob(document: unknown, name: string, here: unknown): unknown {
  if (!isRecord(document) || !isRecord(document.project)) return document;
  const { suite, ...project } = document.project;
  const twin = suite !== undefined && isRecord(here) && isRecord(here.project) && here.project.id === project.id;
  return { ...document, project: twin ? { ...project, id: crypto.randomUUID(), name } : { ...document.project, name } };
}

function readRevisions(snapshot: Snapshot, prefix: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(snapshot.local[revisionsKey(prefix)] ?? "{}");
    return isRecord(value) ? value : {};
  } catch {
    return {};
  }
}

/** Combine what this browser has (`current`) with what came from the old address (`incoming`). */
export function mergeSnapshots(current: Snapshot, incoming: Snapshot, prefix: string, suffix = MOVED_SUFFIX): { snapshot: Snapshot; report: MoveReport } {
  const here = normalize(current, prefix);
  const old = normalize(incoming, prefix);
  const incomingJobs = readKeep<unknown>(old, jobsKey(prefix));

  if (isPristine(here, prefix)) {
    return {
      snapshot: {
        ...old,
        local: { ...here.local, ...old.local },
        keeps: { ...old.keeps },
        blobs: { ...old.blobs },
      },
      report: {
        replaced: true,
        added: Object.keys(incomingJobs),
        renamed: [],
        same: [],
        keptHere: [],
      },
    };
  }

  const jobs: Record<string, unknown> = {
    ...readKeep<unknown>(here, jobsKey(prefix)),
  };
  const added: string[] = [];
  const renamed: [string, string][] = [];
  const same: string[] = [];
  const moved = new Map<string, string>();
  for (const [path, document] of Object.entries(incomingJobs)) {
    if (!(path in jobs)) {
      jobs[path] = document;
      added.push(path);
      continue;
    }
    if (JSON.stringify(jobs[path]) === JSON.stringify(document)) {
      same.push(path);
      continue;
    }
    const folder = folderOf(path);
    let name = `${folder} (${suffix})`;
    for (let n = 2; Object.keys(jobs).some((p) => folderOf(p) === name); n += 1) name = `${folder} (${suffix} ${n})`;
    const target = `${name}/${name}.plt`;
    jobs[target] = renamedJob(document, name, jobs[path]);
    renamed.push([path, target]);
    moved.set(path, target);
  }

  const backups: Record<string, unknown> = {
    ...readKeep<unknown>(here, backupsKey(prefix)),
  };
  for (const [path, list] of Object.entries(readKeep<unknown>(old, backupsKey(prefix)))) {
    const target = moved.get(path);
    if (target) backups[target] = list;
    else if (!(path in backups)) backups[path] = list;
  }

  // Both pools are keyed by content, so a blob id names the same bytes on both sides; a clash gets its own id.
  const lookup = (id: string): string | undefined => here.blobs[id] ?? old.blobs[id];
  const jobsOut = extractBlobsFromJson(jobs, lookup);
  const backupsOut = extractBlobsFromJson(backups, lookup);
  const blobs: Record<string, string> = { ...here.blobs };
  for (const [id, value] of [...jobsOut.blobs, ...backupsOut.blobs]) blobs[id] = value;

  const local: Record<string, string> = { ...here.local };
  const keptHere: string[] = [];
  const visit = visitKeys(prefix);
  for (const [key, value] of Object.entries(old.local)) {
    if (local[key] === undefined) {
      if (!visit.includes(key)) local[key] = value;
    } else if (local[key] !== value && !visit.includes(key)) {
      keptHere.push(key);
    }
  }

  // The new jobs keep their save numbers: Survey knows a shared job by its own, and another open tab sees that jobs came in.
  const revisions = readRevisions(here, prefix);
  const oldRevisions = readRevisions(old, prefix);
  for (const path of [...added, ...moved.keys()]) {
    const revision = oldRevisions[path];
    if (revision !== undefined) revisions[moved.get(path) ?? path] = revision;
  }
  if (added.length + renamed.length > 0) local[revisionsKey(prefix)] = JSON.stringify(revisions);

  return {
    snapshot: {
      ...here,
      local,
      keeps: {
        ...here.keeps,
        [jobsKey(prefix)]: jobsOut.json,
        [backupsKey(prefix)]: backupsOut.json,
      },
      blobs,
    },
    report: { replaced: false, added, renamed, same, keptHere },
  };
}

function localOf(opts?: MoveStorage): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
  if (opts?.localStorage) return opts.localStorage;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** A snapshot whose keeps no longer point at a blob pool: for a browser with no IndexedDB. */
function inlineKeeps(snapshot: Snapshot): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(snapshot.keeps)) {
    out[key] = raw.includes(BLOB_REF_PREFIX) ? packDeduplicatedJson(unpackDeduplicatedJson(raw, (id) => snapshot.blobs[id], leaveMissing)) : raw;
  }
  return out;
}

/**
 * Write `snapshot` into this browser. Nothing is cleared: the IndexedDB
 * writes go in one transaction (all or nothing), then the small settings.
 */
export async function writeSnapshot(snapshot: Snapshot, prefix: string, opts?: MoveStorage): Promise<void> {
  const s = normalize(snapshot, prefix);
  const store = localOf(opts);
  const db = await openSiteDb(opts?.indexedDB);
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([SITE_STORES.keeps, SITE_STORES.blobs], "readwrite");
        const blobs = tx.objectStore(SITE_STORES.blobs);
        for (const [id, value] of Object.entries(s.blobs)) putWhole(blobs, id, value);
        const keeps = tx.objectStore(SITE_STORES.keeps);
        for (const [key, value] of Object.entries(s.keeps)) putWhole(keeps, key, value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("The browser stopped the save."));
      });
    } finally {
      db.close();
    }
    // A keep left in localStorage would be taken over the new one when the site opens (openBigKeeps).
    for (const key of Object.keys(s.keeps)) store?.removeItem(key);
  } else {
    if (!store) throw new Error("This browser can't save anything for this site.");
    for (const [key, value] of Object.entries(inlineKeeps(s))) store.setItem(key, value);
  }
  if (store) for (const [key, value] of Object.entries(s.local)) store.setItem(key, value);
}

/** Bring `incoming` into this browser and say what happened. */
export async function receiveSnapshot(incoming: Snapshot, prefix: string, opts?: MoveStorage, suffix = MOVED_SUFFIX): Promise<MoveReport> {
  const current = await readSnapshot(opts);
  const { snapshot, report } = mergeSnapshots(current, incoming, prefix, suffix);
  await writeSnapshot(snapshot, prefix, opts);
  return report;
}

/** A plain sentence for what a move did. */
export function describeMove(report: MoveReport, suffix = MOVED_SUFFIX): string {
  const count = report.added.length + report.renamed.length;
  const jobs = (n: number): string => `${n} job${n === 1 ? "" : "s"}`;
  if (count === 0 && report.same.length === 0) return "The old address had no saved jobs to bring.";
  const parts = [count === 0 ? "Your jobs were already here." : `Brought ${jobs(count)} here.`];
  if (report.renamed.length > 0) {
    parts.push(
      `${jobs(report.renamed.length)} had the same name as a job already here, so ${report.renamed.length === 1 ? "it came" : "they came"} in with "(${suffix})" added.`,
    );
  }
  if (report.keptHere.length > 0) parts.push("Settings you already changed here were kept.");
  return parts.join(" ");
}
