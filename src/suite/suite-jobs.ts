/**
 * KAL-580: Plot jobs in Survey Projects, the pure part.
 *
 * Which local jobs Survey's job list is missing or holds out of date, and the
 * one list the landing shows: every job on this computer, plus the shared jobs
 * that are only on someone else's.
 */
import type { SuiteLink } from "../document/suite-link.ts";

/** Where Home keeps the account's archived Projects on this device; signing out forgets them. */
export const ARCHIVED_PROJECTS_KEY = "plot.home.archivedProjects.v1";

/** A Survey Project the signed-in person is in, with their role there. */
export type SuiteProject = {
  readonly id: string;
  readonly name: string;
  readonly role: "viewer" | "editor" | "owner";
};

/** One row of Survey's job list (plot.jobs). */
export type SuiteJob = {
  readonly id: string;
  readonly projectId: string;
  readonly name: string;
  readonly fileName: string;
  readonly sheets: number;
  readonly devices: number;
  readonly revision: string | null;
  readonly savedAt: string | null;
  readonly updatedAt: string;
  /** Where its file is in Plot's file store (KAL-581), once uploaded. */
  readonly fileKey?: string | null;
  /** The online file's size, and when the job was first shared. */
  readonly bytes?: number;
  readonly createdAt?: string;
  /** KAL-1001: who shared it, its lock, when it went to Archive, and whether this person may lock, archive and restore it. */
  readonly createdBy?: string | null;
  readonly lockedAt?: string | null;
  readonly lockedBy?: string | null;
  readonly lockedLabel?: string | null;
  readonly archivedAt?: string | null;
  readonly canManage?: boolean;
};

/** What the listing knows of one local .plt. */
export type LocalJob = {
  readonly path: string;
  readonly name: string;
  readonly projectName?: string | null;
  readonly modifiedAt?: string;
  readonly share?: {
    readonly projectId: string;
    readonly suite: SuiteLink | null;
    readonly sheets: number;
    readonly devices: number;
    readonly revision: string;
    readonly walkIds?: readonly string[];
    readonly surveyIds?: readonly string[];
  };
};

/** What Plot sends for one job (public.plot_save_job). */
/** How the server's list names a walk, or a Survey job, that a shared job was made from. */
export function walkSource(id: string, survey = false): string {
  return `${survey ? "survey" : "walkthru"}:${id.toLowerCase()}`;
}

export type JobToSend = {
  readonly path: string;
  /** The walks and Survey jobs it was made from, for a colleague who opens the same one (KAL-1055). */
  readonly madeFrom?: readonly string[];
  readonly row: {
    readonly p_id: string;
    readonly p_project_id: string;
    readonly p_name: string;
    readonly p_file_name: string;
    readonly p_sheets: number;
    readonly p_devices: number;
    readonly p_revision: string;
    readonly p_saved_at: string | null;
    /** The save this copy grew from: the server refuses the send when the job holds another one by then (#681). */
    readonly p_base_revision?: string;
  };
};

export function canEdit(project: SuiteProject | undefined): boolean {
  return project?.role === "editor" || project?.role === "owner";
}

/**
 * True when this person's role in the job's Project lets them look, not change. A Project the account doesn't list
 * (signed out, or not read yet) says nothing, so the job stays open for edits as it was.
 */
export function viewsOnly(suite: { readonly projects: readonly SuiteProject[] }, projectId: string | undefined): boolean {
  const project = projectId ? suite.projects.find((entry) => entry.id === projectId) : undefined;
  return project !== undefined && !canEdit(project);
}

/** `gone`: archived, deleted, or he was taken out of it; the list says only that it is not there. */
export type ProjectAccess = { readonly key: string; readonly state: "open" | "gone" | "signed-out" };

/** What this account can do with the job's Project. Undefined while that can't be told: no Project, or the list was not read just now. */
export function projectAccess(suite: { readonly ready: boolean; readonly projects: readonly SuiteProject[]; readonly userId: string | null; readonly online: boolean }, projectId: string | undefined): ProjectAccess | undefined {
  if (!projectId || !suite.ready) return undefined;
  const key = `${suite.userId ?? ""}/${projectId}`;
  if (!suite.userId) return { key, state: "signed-out" };
  if (!suite.online) return undefined;
  return { key, state: suite.projects.some((entry) => entry.id === projectId) ? "open" : "gone" };
}

/**
 * The shared local jobs Survey doesn't have yet, or has an older save of.
 * Sending one again changes nothing, so a job made offline and sent when the
 * computer is back online, or sent twice, is still one row. Two files that
 * hold the same job (a "my copy" save) send only the newer one.
 * `remote` is everything Survey listed, the archived ones too: a save sent for one of those takes it out of Archive
 * for everyone (KAL-1016).
 */
export function jobsToSend(local: readonly LocalJob[], remote: readonly SuiteJob[], projects: readonly SuiteProject[], known: KnownSaves = new Map()): JobToSend[] {
  const byId = new Map(remote.map((job) => [job.id, job]));
  const editable = new Set(projects.filter(canEdit).map((project) => project.id));
  const out: JobToSend[] = [];
  for (const [jobId, job] of newestShared(local)) {
    const share = job.share!;
    const suite = share.suite!;
    if (!editable.has(suite.projectId)) continue;
    const there = byId.get(jobId);
    if (there && there.projectId === suite.projectId && there.revision === share.revision) continue;
    // Locked or in Archive (KAL-1001): the server takes no save of it.
    if (there?.lockedAt || there?.archivedAt) continue;
    // Taken out or deleted forever by someone since: an untouched copy here never puts it back. New work in it does.
    if (!there && known.get(jobId) === share.revision) continue;
    // Another computer's newer save is never written over: the designer picks (jobsBehind).
    if (there && movedOn(there, job, known)) continue;
    const madeFrom = [...(share.walkIds ?? []).map((id) => walkSource(id)), ...(share.surveyIds ?? []).map((id) => walkSource(id, true))];
    out.push({
      path: job.path,
      ...(madeFrom.length > 0 ? { madeFrom } : {}),
      row: {
        p_id: jobId,
        p_project_id: suite.projectId,
        p_name: (job.projectName ?? job.name.replace(/\.plt$/i, "")).trim() || job.name,
        p_file_name: job.name,
        p_sheets: share.sheets,
        p_devices: share.devices,
        p_revision: share.revision,
        p_saved_at: job.modifiedAt ?? null,
        ...(there?.revision ? { p_base_revision: there.revision } : {}),
      },
    });
  }
  return out;
}

/**
 * The save of each shared job this computer last knew Survey to hold, by job id: the one it sent, the one it
 * copied here, or the one it found already there. Kept on this computer (suite-main.ts).
 */
export type KnownSaves = ReadonlyMap<string, string>;

/** Two files that hold the same job (a "my copy" save): the newer one speaks for it. */
function newestShared(local: readonly LocalJob[]): Map<string, LocalJob> {
  const newest = new Map<string, LocalJob>();
  for (const job of local) {
    const suite = job.share?.suite;
    if (!suite) continue;
    const kept = newest.get(suite.jobId);
    if (!kept || (job.modifiedAt ?? "") > (kept.modifiedAt ?? "")) newest.set(suite.jobId, job);
  }
  return newest;
}

/**
 * True when Survey's save of the job is not one this computer's copy grew from (tester report #681): another computer
 * sent a save since this one last sent or copied it. Sending would put this copy over that save with no word, so it
 * waits for the designer. With no save known here (a copy from before this check), a listed save newer than this
 * file counts as moved on: an older file never goes over a newer save.
 */
function movedOn(there: SuiteJob, job: LocalJob, known: KnownSaves): boolean {
  const suite = job.share?.suite;
  if (!suite || !there.revision || there.projectId !== suite.projectId || there.revision === job.share!.revision) return false;
  const seen = known.get(suite.jobId);
  if (seen !== undefined) return there.revision !== seen;
  return !!there.savedAt && !!job.modifiedAt && there.savedAt > job.modifiedAt;
}

/**
 * A shared job this computer holds a different save of than the one another computer sent since. `clean`: the copy
 * here is the very save this computer last sent or took, so nothing of this designer's is lost when theirs takes its
 * place. `revision` is the save the copy here holds.
 */
export type BehindJob = { readonly path: string; readonly jobId: string; readonly name: string; readonly theirs: SuiteJob; readonly clean: boolean; readonly revision: string };

export function jobsBehind(local: readonly LocalJob[], remote: readonly SuiteJob[], projects: readonly SuiteProject[], known: KnownSaves): BehindJob[] {
  const byId = new Map(remote.map((job) => [job.id, job]));
  const editable = new Set(projects.filter(canEdit).map((project) => project.id));
  const out: BehindJob[] = [];
  for (const [jobId, job] of newestShared(local)) {
    const there = byId.get(jobId);
    if (!there || !movedOn(there, job, known)) continue;
    const revision = job.share!.revision;
    const clean = known.get(jobId) === revision;
    // Someone who can only view sends nothing, so there is nothing to ask them; an untouched copy still follows.
    if (!clean && !editable.has(job.share!.suite!.projectId)) continue;
    out.push({ path: job.path, jobId, name: (job.projectName ?? job.name.replace(/\.plt$/i, "")).trim() || job.name, theirs: there, clean, revision });
  }
  return out;
}

/** A shared job that is not on this computer: listed, but its file is on the computer that shared it. */
export type ElsewhereJob = SuiteJob & { readonly projectName: string };

export function jobsElsewhere(local: readonly LocalJob[], remote: readonly SuiteJob[], projects: readonly SuiteProject[]): ElsewhereJob[] {
  // A job here counts whether it is still shared or was just taken out (its own id is the row's).
  const here = new Set(local.flatMap((job) => (job.share ? [job.share.projectId.toLowerCase(), ...(job.share.suite ? [job.share.suite.jobId] : [])] : [])));
  const names = new Map(projects.map((project) => [project.id, project.name]));
  return remote
    .filter((job) => !here.has(job.id) && names.has(job.projectId))
    .map((job) => ({ ...job, projectName: names.get(job.projectId) ?? "" }));
}

/** The Project name a local job shows: today's name when signed in, else the one saved in the file. */
export function sharedInName(job: LocalJob, projects: readonly SuiteProject[]): string {
  const suite = job.share?.suite;
  if (!suite) return "";
  return projects.find((project) => project.id === suite.projectId)?.name ?? suite.projectName;
}

/** Survey's answer rows, read defensively. */
export function readSuiteJob(row: Record<string, unknown>): SuiteJob | null {
  if (typeof row.id !== "string" || typeof row.project_id !== "string" || typeof row.name !== "string") return null;
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    fileName: typeof row.file_name === "string" ? row.file_name : `${row.name}.plt`,
    sheets: typeof row.sheets === "number" ? row.sheets : 0,
    devices: typeof row.devices === "number" ? row.devices : 0,
    revision: typeof row.revision === "string" ? row.revision : null,
    savedAt: typeof row.saved_at === "string" ? row.saved_at : null,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : "",
    fileKey: typeof row.file_key === "string" ? row.file_key : null,
    ...(typeof row.file_bytes === "number" ? { bytes: row.file_bytes } : {}),
    ...(typeof row.created_at === "string" ? { createdAt: row.created_at } : {}),
    ...(typeof row.can_manage === "boolean" ? {
      canManage: row.can_manage,
      createdBy: typeof row.created_by === "string" ? row.created_by : null,
      lockedAt: typeof row.locked_at === "string" ? row.locked_at : null,
      lockedBy: typeof row.locked_by === "string" ? row.locked_by : null,
      lockedLabel: typeof row.locked_label === "string" ? row.locked_label : null,
      archivedAt: typeof row.archived_at === "string" ? row.archived_at : null,
    } : {}),
  };
}

export function readSuiteProject(row: Record<string, unknown>): SuiteProject | null {
  if (typeof row.project_id !== "string" || typeof row.name !== "string") return null;
  const role = row.role === "owner" || row.role === "editor" ? row.role : "viewer";
  return { id: row.project_id, name: row.name.trim() || "Untitled Project", role };
}

/**
 * Jobs taken out of their Project on this computer while offline: the file
 * no longer names a Project, but Survey's list still has the row. Matched by
 * the job's own Project id, the id a first share uses.
 */
export function jobsToTakeOut(local: readonly LocalJob[], remote: readonly SuiteJob[], projects: readonly SuiteProject[]): string[] {
  const unshared = new Set(local.flatMap((job) => (job.share && !job.share.suite ? [job.share.projectId.toLowerCase()] : [])));
  const shared = new Set(local.flatMap((job) => (job.share?.suite ? [job.share.suite.jobId] : [])));
  const editable = new Set(projects.filter(canEdit).map((project) => project.id));
  return remote.filter((job) => unshared.has(job.id) && !shared.has(job.id) && editable.has(job.projectId)).map((job) => job.id);
}

/** The key Plot's file store gives one save of a job (Survey's plot-job-file makes the same). */
export function plotFileKey(jobId: string, revision: string | null): string {
  const name = String(revision ?? "file").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "file";
  return `jobs/${jobId.toLowerCase()}/${name}.plt`;
}

/** One shared job whose file should go online: Survey has this save's row but not its file. */
export type FileToUpload = { readonly path: string; readonly jobId: string; readonly revision: string };

export function filesToUpload(local: readonly LocalJob[], remote: readonly SuiteJob[], projects: readonly SuiteProject[]): FileToUpload[] {
  const byId = new Map(remote.map((job) => [job.id, job]));
  const editable = new Set(projects.filter(canEdit).map((project) => project.id));
  const out: FileToUpload[] = [];
  for (const job of local) {
    const suite = job.share?.suite;
    if (!suite || !editable.has(suite.projectId)) continue;
    const there = byId.get(suite.jobId);
    // Only the save Survey lists, so a "my copy" file never uploads over the newer one.
    if (!there || there.revision !== job.share!.revision || there.projectId !== suite.projectId) continue;
    if (there.fileKey === plotFileKey(suite.jobId, there.revision)) continue;
    out.push({ path: job.path, jobId: suite.jobId, revision: job.share!.revision });
  }
  return out;
}

/** A folder name from a job's name: no slashes or other marks a folder can't hold. */
export function folderFor(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 120) || "Shared job";
}
