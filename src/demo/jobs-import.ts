import { describeMove, isSnapshot, receiveSnapshot, type MoveStorage } from "./move-jobs.ts";

/** What a job's folder gets when a different job of the same name is already here. */
const FILE_SUFFIX = "from file";

/**
 * Bring in the file "Download my jobs as a file" made (jobs-download.ts): the way
 * from Plot in a browser to the desktop app, which keeps its own jobs. Jobs
 * already here stay as they are. Says what came in; the page then has to load again.
 */
export async function importJobsFile(file: Blob, prefix: string, opts?: MoveStorage): Promise<string> {
  let value: unknown = null;
  try {
    value = JSON.parse(await file.text());
  } catch {
    // Not JSON: refused below.
  }
  if (!isSnapshot(value)) throw new Error("That file holds no Plot jobs. Choose the file that Download my jobs as a file made.");
  const report = await receiveSnapshot(value, prefix, opts, FILE_SUFFIX);
  if (report.added.length + report.renamed.length + report.same.length === 0) return "That file has no saved jobs in it.";
  return describeMove(report, FILE_SUFFIX);
}
