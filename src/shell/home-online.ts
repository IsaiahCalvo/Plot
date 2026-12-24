/**
 * Home's rows for documents kept online (KAL-1001, A37 to A40): what each one
 * can take (rename, move, lock, archive, an offline copy), worked out from the
 * Kal Voe project's roles and the server's own word (`can_manage`), so a menu
 * never offers what the server refuses.
 *
 * A row for a document that is only online has the path `remote:<job id>`, so
 * it picks, opens and drags as every other row does; main.ts turns that path
 * into the file when an action needs it.
 */
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { canEdit, plotFileKey, type SuiteJob, type SuiteProject } from "../suite/suite-jobs.ts";
import { lockId, type DocLock } from "./home-locks.ts";

const REMOTE = "remote:";

export function remotePath(jobId: string): string {
  return `${REMOTE}${jobId}`;
}

/** The job id in an online row's path; null for a document kept on this device. */
export function remoteId(path: string): string | null {
  return path.startsWith(REMOTE) ? path.slice(REMOTE.length) : null;
}

export type DocFacts = {
  readonly lock: DocLock | null;
  /** "own": he may lock and unlock it. "others": he may see that it can be locked, not do it. Null: no lock to offer. */
  readonly locking: "own" | "others" | null;
  /** Its name and project are his to change (an editor there, or his own document). */
  readonly edit: boolean;
  /** Delete moves it to Archive, for everyone in its project when it is shared. */
  readonly remove: boolean;
  /** "off": only online. "making": coming down now. "on": kept here too. Null: kept only here. */
  readonly offline: "off" | "making" | "on" | null;
};

export const NOT_YOURS_TO_LOCK = "Only the project's owner or the person who shared it can lock it";

type FactsPlot = {
  readonly remote?: { readonly id: string; readonly available: boolean };
  readonly share?: { readonly projectId: string; readonly suite: { readonly jobId: string; readonly projectId: string } | null } | undefined;
};

export function docFacts(plot: FactsPlot, account: {
  readonly projects: readonly SuiteProject[];
  readonly jobs: readonly SuiteJob[];
  readonly locks: Readonly<Record<string, DocLock>>;
  readonly making?: ReadonlySet<string>;
}): DocFacts {
  const jobId = plot.remote?.id ?? plot.share?.suite?.jobId ?? null;
  const lock = account.locks[jobId?.toLowerCase() ?? lockId({ id: plot.share?.projectId })] ?? null;
  if (!jobId) return { lock, locking: "own", edit: true, remove: true, offline: null };
  const job = account.jobs.find((each) => each.id === jobId);
  const role = account.projects.find((project) => project.id === (job?.projectId ?? plot.share?.suite?.projectId));
  // Shared, but the list has not named it (offline, signed out, not sent yet): this device's copy is what he has.
  const manage = job?.canManage;
  return {
    lock,
    locking: manage === undefined ? null : manage ? "own" : "others",
    edit: plot.remote ? canEdit(role) : !role || canEdit(role),
    remove: plot.remote ? manage === true : true,
    offline: plot.remote ? (account.making?.has(jobId) ? "making" : "off") : job ? "on" : null,
  };
}

/** True when the server holds this device's newest save and its file, so the copy here can go with nothing lost. */
export function safeToRemoveCopy(plot: FactsPlot & { readonly share?: { readonly revision: string } }, jobs: readonly SuiteJob[]): boolean {
  const job = jobs.find((each) => each.id === plot.share?.suite?.jobId);
  return Boolean(job?.revision) && job!.revision === plot.share?.revision && job!.fileKey === plotFileKey(job!.id, job!.revision);
}

/* ------------------------------------------------------------------ */
/* Archive of shared documents, sent when there is a connection        */
/* ------------------------------------------------------------------ */

const SENDS_KEY = "plot.home.archive.sends.v1";
type Store = Pick<Storage, "getItem" | "setItem"> | null | undefined;

function storage(): Store {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Shared documents archived (true) or restored (false) here that the server has not heard of yet, by job id. */
export function archiveSends(store: Store = storage()): Record<string, boolean> {
  try {
    const raw: unknown = JSON.parse(store?.getItem(SENDS_KEY) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean")) : {};
  } catch {
    return {};
  }
}

export function queueArchiveSend(jobId: string, archive: boolean | null, store: Store = storage()): void {
  const { [jobId]: _old, ...rest } = archiveSends(store);
  store?.setItem(SENDS_KEY, JSON.stringify(archive === null ? rest : { ...rest, [jobId]: archive }));
}

const KNOWN_KEY = "plot.home.archive.server.v1";

/** The shared documents the server last said are in Archive, with when, so they stay there with no connection. */
export function knownArchived(store: Store = storage()): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(store?.getItem(KNOWN_KEY) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {};
  } catch {
    return {};
  }
}

export function keepKnownArchived(jobs: readonly SuiteJob[], store: Store = storage()): void {
  try {
    store?.setItem(KNOWN_KEY, JSON.stringify(Object.fromEntries(jobs.filter((job) => job.canManage && job.archivedAt).map((job) => [job.id, job.archivedAt]))));
  } catch {
    // No storage: they show in Archive again once the list is read.
  }
}

/** Whether a document is in Archive: this device's own word waiting to be sent, then the server's, then the mark kept here. */
export function inArchive(plot: FactsPlot & { readonly path: string }, book: { readonly marks: ReadonlySet<string>; readonly sends: Readonly<Record<string, boolean>>; readonly known: Readonly<Record<string, string>> }): boolean {
  const jobId = plot.remote?.id ?? plot.share?.suite?.jobId;
  if (jobId && book.sends[jobId] !== undefined) return book.sends[jobId]!;
  if (jobId && book.known[jobId]) return true;
  return book.marks.has(plot.path);
}

/** A document that is only online, as the list's rows read one. */
export function onlineRow(job: SuiteJob, projectName: string): LandingPlot {
  return {
    name: job.name,
    path: remotePath(job.id),
    projectName: job.name,
    projectLabel: projectName,
    modifiedAt: job.savedAt ?? job.updatedAt,
    ...(job.createdAt ? { createdAt: job.createdAt } : {}),
    ...(job.bytes !== undefined ? { bytes: job.bytes } : {}),
    remote: { id: job.id, available: Boolean(job.fileKey) },
    share: { projectId: job.id, suite: { jobId: job.id, projectId: job.projectId, projectName }, sheets: job.sheets, devices: job.devices, revision: job.revision ?? "" },
  };
}
