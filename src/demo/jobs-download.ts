import { readSnapshot } from "./move-read.ts";

/** Save this browser's jobs as a file. */
export async function downloadJobs(status: HTMLElement): Promise<void> {
  try {
    const snapshot = await readSnapshot();
    const blob = new Blob([JSON.stringify(snapshot)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((value) => String(value).padStart(2, "0")).join("-");
    link.href = url;
    link.download = `plot-jobs-${date}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status.textContent = "Downloaded your jobs as a file.";
    status.dataset.tone = "good";
  } catch (error) {
    status.textContent = `Couldn't save the file: ${error instanceof Error ? error.message : String(error)}`;
    status.dataset.tone = "bad";
  }
}
