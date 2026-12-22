import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { PLOT_FILE_NAME_MAX, validateJobFolderName, validatePlotName } from "./names.ts";

export const INTENDED_JOBS_ROOT =
  "C:\\Users\\icalvo\\OneDrive - Eastern DataComm, LLC\\Documents\\Projects";

export function resolveJobsRoot(input?: {
  env?: NodeJS.ProcessEnv;
  exists?: (filePath: string) => boolean;
  home?: string;
}): string {
  const env = input?.env ?? process.env;
  const exists = input?.exists ?? existsSync;
  const override = env.PLOT_JOBS_ROOT?.trim();
  if (override) {
    return override;
  }
  if (exists(INTENDED_JOBS_ROOT)) {
    return INTENDED_JOBS_ROOT;
  }
  return path.join(input?.home ?? homedir(), "Plot-jobs");
}

export function sanitizeFileName(name: string): string {
  return validatePlotName(name, "File name");
}

export function assertSafeRelativeName(name: string, label: string): string {
  if (label === "Job folder") return validateJobFolderName(name);
  // A file is the job's name and Plot's own ending. Held to the job's 80 letters, a long-named job never saved
  // again, and its issued PDF never reached the job folder.
  return validatePlotName(name, label, PLOT_FILE_NAME_MAX);
}

export function resolveUnderRoot(root: string, relativePath: string): string {
  const rootResolved = path.resolve(root);
  const resolved = path.resolve(rootResolved, relativePath);
  if (resolved !== rootResolved && !resolved.startsWith(`${rootResolved}${path.sep}`)) {
    throw new Error(`That path is outside the jobs folder. Copy or save the file inside "${rootResolved}" and try again.`);
  }
  return resolved;
}

export function plotFileName(projectName: string): string {
  return `${sanitizeFileName(projectName)}.plt`;
}
