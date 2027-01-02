import { clearCrashReports, crashKindLabel, formatCrashReports, onCrashRecorded, readCrashReports } from "../suite/crash-log.ts";
import { settingLabel } from "../vendor/survey-feel/home/settingsSections.js";
import { plotBuild } from "./build-id.ts";
import { HELP_LINKS } from "./home-help.ts";
import { PLOT_VERSION } from "./home.ts";
import { drawSettings } from "./settings-page.ts";
import { sendsNothing } from "./settings-privacy.ts";
import { button, esc, link, part, row } from "./settings-rows.ts";

/** Settings > Help and about (KAL-1088), Survey's HelpPage and CrashReportsPanel: the guide, what's new, the version, and the crash notes kept here. */
const SAID_MS = 2500;
let said = "";
let clearSaid: ReturnType<typeof setTimeout> | undefined;

const href = (name: string): string => HELP_LINKS.find(([label]) => label === name)![2];

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function crashesHtml(): string {
  const notes = readCrashReports();
  const sent = sendsNothing() ? "Nothing is sent anywhere." : "We get a copy, with no names or drawings, while Send usage statistics is on.";
  const buttons = notes.length ? button("Copy", 'data-settings-act="copy-crashes"', { label: "Copy crash reports" }) + button("Clear", 'data-settings-act="clear-crashes"', { label: "Clear crash reports" }) : "";
  const list = [...notes].reverse().map((one) => `<li><details><summary><span class="settings-crash-when">${esc(when(one.at))}</span><span class="settings-crash-when">${esc(crashKindLabel(one.kind))}${one.count > 1 ? ` x${one.count}` : ""}</span><span class="settings-crash-what">${esc(one.message)}</span></summary><pre>${esc(formatCrashReports([one]).replace(/^#1 /, ""))}</pre></details></li>`).join("");
  return part(
    row({
      name: notes.length ? `${notes.length} on this device` : "None on this device",
      line: `When Plot crashes, freezes or closes by itself, a short note is kept here. ${sent}`,
      // The status line stays, so "Cleared." is still read out once the buttons have gone.
      control: `<span class="kvset-state" role="status" data-crash-said>${esc(said)}</span>${buttons}`,
    }) + (list ? `<ul class="settings-crash-list">${list}</ul>` : ""),
    { title: settingLabel("crash-reports", "plot"), setting: "crash-reports" },
  );
}

export const versionWords = (): string => `Plot ${PLOT_VERSION}, build ${plotBuild()}`;

export function helpHtml(): string {
  return part(
    row({ id: "support", line: href("Email us").replace("mailto:", ""), control: link("Guide", href("Docs")) + link("Email us", href("Email us")) })
    + row({ id: "whats-new", control: link("Open", href("What's new"), { label: "Open What’s new" }) })
    + row({ id: "version", state: versionWords() })
    + row({ name: "Terms and privacy", control: link("Terms", href("Terms")) + link("Privacy", href("Privacy")) }),
  ) + crashesHtml();
}

/** Say how Copy or Clear went, then take the words away. */
function say(words: string): void {
  clearTimeout(clearSaid);
  said = words;
  drawSettings("help");
  clearSaid = setTimeout(() => {
    said = "";
    drawSettings("help");
  }, SAID_MS);
}

async function copyCrashes(): Promise<void> {
  const copied = await navigator.clipboard.writeText(formatCrashReports(readCrashReports())).then(() => true, () => false);
  say(copied ? "Copied." : "Could not copy. Select the text below instead.");
}

export const helpActs: Readonly<Record<string, () => void>> = {
  "copy-crashes": () => void copyCrashes(),
  "clear-crashes": () => {
    clearCrashReports();
    say("Cleared.");
  },
};

export function installHelp(): void {
  onCrashRecorded(() => drawSettings("help"));
}
