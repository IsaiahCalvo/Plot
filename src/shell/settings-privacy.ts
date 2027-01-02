import { ACCOUNT_EXPORT_FAILED, accountExportDoneText, type ExportProgress } from "../suite/account-export.ts";
import { setUsageStatsOn, usageStatsOn } from "../suite/usage-stats.ts";
import { placeWords } from "./desktop-words.ts";
import { plotHosted, signedIn } from "./settings-account.ts";
import { drawSettings, failInSettings, sayInSettings } from "./settings-page.ts";
import { HELP_LINKS } from "./home-help.ts";
import { button, esc, link, part, row, switchRow } from "./settings-rows.ts";

/**
 * Settings > Privacy and data (KAL-1088): Usage statistics, and a copy of everything. Signed in, the copy is the
 * whole Kal Voe account with the jobs this browser keeps; with no account it is those jobs alone.
 */
export type PrivacyActions = {
  /** The whole account and this browser's jobs as ZIP files, saved on this device. Throws Survey's words when it could not. */
  downloadMyData?: (onProgress: (progress: ExportProgress) => void) => Promise<{ parts: number; failures: readonly string[] }>;
};

const PRIVACY_POLICY = HELP_LINKS.find(([name]) => name === "Privacy")![2];

let actions: PrivacyActions = {};
let progress: ExportProgress | null = null;

/** A Plot that never reaches the internet (the local build) sends nothing, so it has no choice to make. */
export function sendsNothing(): boolean {
  return Boolean((globalThis as { plotSuiteOff?: boolean }).plotSuiteOff);
}

function dataHtml(): string {
  if (!plotHosted()) return "";
  if (!signedIn()) {
    const line = `${esc(placeWords("One file with the jobs saved in this browser."))} <span role="status" data-download-browser-jobs-status></span>`;
    return part(row({ name: placeWords("Jobs in this browser"), lineHtml: line, control: button("Download", "data-download-browser-jobs", { label: "Download my jobs as a file" }) }), { title: "Your data" });
  }
  const line = progress
    ? progress.total ? `Downloading files: ${progress.done} of ${progress.total}` : "Gathering your data…"
    : placeWords("Documents, jobs and walks from all three apps, with their marks, photos and audio, in one ZIP file. The jobs in this browser come too.");
  return part(row({ id: "download-data", line, control: button("Download", 'data-settings-act="download-my-data"', { doing: progress ? "Working…" : "", label: progress ? "" : "Download my data" }) }), { title: "Your data" });
}

export function privacyHtml(): string {
  const learn = sendsNothing()
    ? row({ name: "Usage statistics", line: "This copy of Plot sends nothing.", state: "Off" })
    : switchRow("usage-stats", usageStatsOn(), "What failed in Plot on this device, so we can fix it. No names, files or drawings.");
  return part(learn + row({ name: "Privacy policy", line: "What we keep, and why.", control: link("Open", PRIVACY_POLICY, { label: "Open the Privacy policy" }) }), { title: "What we learn from you" }) + dataHtml();
}

export const usageValue = (): string => (sendsNothing() || !usageStatsOn() ? "Off" : "On");
export const turnUsageStats = (): void => setUsageStatsOn(!usageStatsOn());

/** One call to the server, the files fetched and zipped here, each ZIP saved; the note over the page says how it went. */
export async function downloadMyDataFlow(): Promise<void> {
  if (progress !== null || !actions.downloadMyData) return;
  progress = { done: 0, total: 0 };
  failInSettings("");
  try {
    const result = await actions.downloadMyData((next) => {
      progress = next;
      drawSettings("privacy");
    });
    progress = null;
    sayInSettings(accountExportDoneText(result));
  } catch (error) {
    progress = null;
    failInSettings((error instanceof Error && error.message) || ACCOUNT_EXPORT_FAILED);
  }
}

export const privacyActs: Readonly<Record<string, () => void>> = { "download-my-data": () => void downloadMyDataFlow() };

export function installPrivacy(next: PrivacyActions): void {
  actions = next;
}
