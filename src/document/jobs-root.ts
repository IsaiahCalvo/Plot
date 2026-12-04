import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { validateJobFolderName, validatePlotName } from "./names.ts";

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
  return label === "Job folder" ? validateJobFolderName(name) : validatePlotName(name, label);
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
