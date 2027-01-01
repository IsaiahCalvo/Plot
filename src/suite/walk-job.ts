import type { SuiteJob } from "./suite-jobs.ts";
import { walkTransferJobId } from "./walk-transfer.ts";

/**
 * Which Plot document a walk or a Survey job that comes again belongs to, when some of them are in Archive (KAL-1055).
 * One in use goes before one in Archive, so a send never brings back an old copy beside the document people work in.
 */
export function inUseFirst<T>(matches: readonly T[], archived: (match: T) => boolean): readonly T[] {
  const inUse = matches.filter((match) => !archived(match));
  return inUse.length ? inUse : matches;
}

/** The shared document with this id: in its Project's list, or in Archive. */
export function sharedJob(jobId: string, suite: { readonly jobs: readonly SuiteJob[]; readonly archivedJobs?: readonly SuiteJob[] | undefined }): { readonly remote?: SuiteJob; readonly shelved?: SuiteJob } {
  const remote = suite.jobs.find((job) => job.id === jobId);
  if (remote) return { remote };
  const shelved = suite.archivedJobs?.find((job) => job.id === jobId);
  return shelved ? { shelved } : {};
}

/**
 * A locked document takes no changes, from a file neither: its walk or Survey job stays out until it is unlocked
 * (KAL-1055). `mine`: whether this person can unlock it.
 */
export function lockRefusal(name: string, mine: boolean): string {
  return `“${name}” is locked, so nothing was added. ${mine ? "Unlock it" : "Ask the person who shared it, or the project's owner, to unlock it"}, then open this file again.`;
}

/** Why a document in Archive can't take what was sent: null when he may restore it. */
export function archiveRefusal(job: Pick<SuiteJob, "name" | "canManage">, opened: "file" | "link" = "file"): string | null {
  return job.canManage ? null : `“${job.name}” is in Archive. Ask the person who shared it, or the project's owner, to restore it. Then open this ${opened} again.`;
}

/**
 * The shared document a walk or a Survey job already made in one of these Projects, for a computer that has no copy of it (KAL-1055).
 * The id of such a document comes from its walk and its Project, or the server says which walk it was made from, so nothing is guessed.
 * One in use goes before one in Archive, then the Project on screen, then the one saved last. `madeFrom`: the Plot jobs the walk
 * itself was made from, and those the server says were made from it. `walkIds`: a Survey drawing has one for each of its versions.
 */
export async function sharedForWalk(
  walkIds: string | readonly string[],
  projectIds: readonly string[],
  suite: { readonly jobs: readonly SuiteJob[]; readonly archivedJobs?: readonly SuiteJob[] | undefined },
  options: { readonly madeFrom?: ReadonlySet<string>; readonly onScreen?: string | null | undefined } = {},
): Promise<{ readonly remote?: SuiteJob; readonly shelved?: SuiteJob }> {
  const ids = new Set([...(await Promise.all(projectIds.flatMap((projectId) => [walkIds].flat().map((walkId) => walkTransferJobId({ projectId, walkId }))))), ...(options.madeFrom ?? [])]);
  const projects = new Set(projectIds);
  const first = (jobs: readonly SuiteJob[] = []) => jobs.filter((job) => ids.has(job.id) && projects.has(job.projectId)).sort((a, b) =>
    Number(b.projectId === options.onScreen) - Number(a.projectId === options.onScreen) || b.updatedAt.localeCompare(a.updatedAt))[0];
  const remote = first(suite.jobs);
  if (remote) return { remote };
  const shelved = first(suite.archivedJobs);
  return shelved ? { shelved } : {};
}
