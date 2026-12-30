import type { SuiteJob } from "./suite-jobs.ts";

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

/** Why a document in Archive can't take what was sent: null when he may restore it. */
export function archiveRefusal(job: Pick<SuiteJob, "name" | "canManage">): string | null {
  return job.canManage ? null : `“${job.name}” is in Archive. Ask the person who shared it, or the project's owner, to restore it. Then open this file again.`;
}
