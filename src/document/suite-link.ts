/**
 * KAL-580: a Plot Project put in a Survey Project (the suite's shared Project).
 *
 * Kept in the .plt so the job knows where it is shared even offline. jobId is
 * the job's row id in Survey's database: the same id on every send, so a job
 * made offline and sent later, or sent twice, is listed once.
 */
export type SuiteLink = {
  /** The row id in Survey's database (plot.jobs.id). */
  readonly jobId: string;
  /** The Survey Project the job is in. */
  readonly projectId: string;
  /** That Project's name when the link was made, so the list shows it offline. */
  readonly projectName: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** A saved link, or nothing when it is missing or damaged (the job then opens unshared). */
export function parseSuiteLink(raw: unknown): SuiteLink | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { jobId, projectId, projectName } = raw as Record<string, unknown>;
  if (!isUuid(jobId) || !isUuid(projectId)) return undefined;
  return { jobId: jobId.toLowerCase(), projectId: projectId.toLowerCase(), projectName: typeof projectName === "string" ? projectName.trim().slice(0, 200) : "" };
}

/**
 * `after` shared where `now` is. Sharing isn't a step of the drawing: Undo past it took the job back out of its
 * Project, with no word (KAL-1016).
 */
export function keepShare<T extends { readonly project: { readonly suite?: SuiteLink } }>(now: { readonly project: { readonly suite?: SuiteLink } }, after: T): T {
  const link = now.project.suite;
  if (after.project.suite === link) return after;
  const { suite: _old, ...project } = after.project;
  return { ...after, project: link ? { ...project, suite: link } : project };
}

/** The row id a job gets when first shared: its own Project id when that is one, else a new one. */
export function jobIdFor(project: { readonly id: string; readonly suite?: SuiteLink }, newId: () => string = () => crypto.randomUUID()): string {
  if (project.suite) return project.suite.jobId;
  return isUuid(project.id) ? project.id.toLowerCase() : newId();
}
