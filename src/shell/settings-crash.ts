import { setUsageStatsOn, usageStatsOn } from "../suite/usage-stats.ts";
import { clearCrashReports, crashKindLabel, formatCrashReports, onCrashRecorded, readCrashReports } from "../suite/crash-log.ts";
import { button, esc, group, switchRow } from "./settings-rows.ts";

/**
 * Settings > Crash reports and Settings > Privacy (KAL-1001 E7), Survey's two panels. The words say that a copy
 * of a crash is sent while usage statistics are on, because Plot sends one (suite/client-errors.ts).
 */

/** A Plot that never reaches the internet (the local build) sends nothing, so it has no Privacy choice to make. */
export function sendsNothing(): boolean {
  return Boolean((globalThis as { plotSuiteOff?: boolean }).plotSuiteOff);
}

const NOTE_MS = 2500;
let said = "";
let clearSaid: ReturnType<typeof setTimeout> | undefined;

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function crashReportsHtml(): string {
  const notes = readCrashReports();
  const words = `When Plot crashes on this device, a short note is kept here (the last 20). ${sendsNothing() ? "Nothing is sent anywhere." : "While Send usage statistics is on in Privacy, we get a copy with no names, emails, file names or drawings."}`;
  const buttons = notes.length ? `${button("Copy", 'data-settings-act="copy-crashes"')}${button("Clear", 'data-settings-act="clear-crashes"')}` : "";
  const list = notes.length
    ? `<ul class="settings-crash-list">${[...notes]
        .reverse()
        .map((one) => `<li><details><summary><span class="settings-crash-when">${esc(when(one.at))}</span><span class="settings-crash-when">${esc(crashKindLabel(one.kind))}${one.count > 1 ? ` x${one.count}` : ""}</span><span class="settings-crash-what">${esc(one.message)}</span></summary><pre>${esc(formatCrashReports([one]).replace(/^#1 /, ""))}</pre></details></li>`)
        .join("")}</ul>`
    : `<p class="settings-crash-none">No crashes recorded on this device.</p>`;
  // The status line stays, so "Cleared." is still read out once the buttons have gone.
  const quiet = !notes.length && !said ? " is-quiet" : "";
  return group("Crash reports", `<p class="settings-row-hint">${words}</p><div class="settings-crash-bar${quiet}">${buttons}<span role="status" class="settings-crash-said" data-crash-said>${esc(said)}</span></div>${list}`, "settings-crash-heading");
}

export function privacyHtml(): string {
  return group(
    "Usage statistics",
    switchRow("usage-stats", "Send usage statistics", usageStatsOn(), "Short notes on which tools get used and what failed, with no names, emails, file names or drawings, help us find bugs. Applies to this device."),
    "settings-usage-stats-heading",
  );
}

export function turnUsageStats(): void {
  setUsageStatsOn(!usageStatsOn());
}

/** Say how Copy or Clear went, then take the words away. The live region is filled after the paint, so it is read out. */
function say(words: string, paint: () => void): void {
  clearTimeout(clearSaid);
  said = words;
  paint();
  clearSaid = setTimeout(() => {
    said = "";
    paint();
  }, NOTE_MS);
}

export async function copyCrashes(paint: () => void): Promise<void> {
  let copied = false;
  try {
    await navigator.clipboard.writeText(formatCrashReports(readCrashReports()));
    copied = true;
  } catch {
    // Said below.
  }
  say(copied ? "Copied." : "Could not copy. Select the text below instead.", paint);
}

export function clearCrashes(paint: () => void): void {
  clearCrashReports();
  say("Cleared.", paint);
}

export { onCrashRecorded };
