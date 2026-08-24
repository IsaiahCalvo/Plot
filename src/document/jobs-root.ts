import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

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
  const sanitized = name
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "");
  if (sanitized.length === 0) {
    throw new Error("File name is empty after sanitizing");
  }
  return sanitized;
}

export function assertSafeRelativeName(name: string, label: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error(`${label} is required`);
  }
  if (trimmed === "." || trimmed === ".." || trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`${label} must be a single folder or file name`);
  }
  return trimmed;
}

export function resolveUnderRoot(root: string, relativePath: string): string {
  const rootResolved = path.resolve(root);
  const resolved = path.resolve(rootResolved, relativePath);
  if (resolved !== rootResolved && !resolved.startsWith(`${rootResolved}${path.sep}`)) {
    throw new Error("Path is outside the jobs root");
  }
  return resolved;
}

export function plotFileName(projectName: string): string {
  return `${sanitizeFileName(projectName)}.plt`;
}
