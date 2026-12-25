import { readSnapshot } from "./move-read.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/** The file's name: plot-jobs-<year>-<month>-<day>.json, in this device's own date. */
export function jobsFileName(now = new Date()): string {
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((value) => String(value).padStart(2, "0")).join("-");
  return `plot-jobs-${date}.json`;
}

/** This browser's jobs as the one file "Download my jobs as a file" saves (also inside "Download my data"). */
export async function readJobsFile(now = new Date()): Promise<{ name: string; data: string }> {
  const snapshot = await readSnapshot();
  return { name: jobsFileName(now), data: JSON.stringify(snapshot) };
}

/** Save this browser's jobs as a file. */
export async function downloadJobs(status: HTMLElement): Promise<void> {
  try {
    const file = await readJobsFile();
    const blob = new Blob([file.data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status.textContent = "Downloaded your jobs as a file.";
    status.dataset.tone = "good";
  } catch (error) {
    status.textContent = failureWords("Couldn't save the file", error);
    status.dataset.tone = "bad";
  }
}
