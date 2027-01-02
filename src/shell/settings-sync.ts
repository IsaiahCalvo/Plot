import { formatBytesShort } from "../suite/company.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { settingLabel } from "../vendor/survey-feel/home/settingsSections.js";
import { KEPT_HERE, syncWords, type SyncWords } from "../vendor/survey-feel/home/settingsSync.js";
import { icon } from "./icons.ts";
import { clearSettingsNote, drawSettings, failInSettings } from "./settings-page.ts";
import { button, empty, esc, part, row, waiting as rowsToCome } from "./settings-rows.ts";

/**
 * Settings > Sync and storage (KAL-1088): whether the work on this device is online, and the jobs kept here. The
 * words are Survey's own file, which all three apps share.
 */

export type KeptJob = {
  readonly path: string;
  readonly name: string;
  readonly bytes?: number;
  /** The Project it is shared in; empty for a job that is on this device alone. */
  readonly project: string;
  /** Its newest save is not online yet, with the reason when a send failed. */
  readonly waiting: false | { readonly why: string | null };
  /** The same save is online, and it is not the job on screen, so this copy can go. */
  readonly removable: boolean;
};

export type SyncFacts = {
  readonly online: boolean;
  /** Null until this device's jobs are listed. */
  readonly jobs: readonly KeptJob[] | null;
};

export type SyncActions = {
  facts: () => SyncFacts;
  send: () => Promise<void>;
  /** Takes the copy off this device; it stays online. */
  remove: (path: string) => Promise<void>;
};

/** A device with hundreds of jobs: the rest are on Home. */
const SHOWN = 50;

let actions: SyncActions | null = null;
let sending = false;
/** Copies on their way out. */
const removing = new Set<string>();
/** What the pane last showed, so a look that finds nothing new paints nothing. */
let painted = "";

const jobs = (n: number): string => `${n} ${n === 1 ? "job" : "jobs"}`;

/** What the work on this device is doing, and how many of its jobs are on this device alone. */
function syncNow(facts: SyncFacts): { words: SyncWords; alone: number } {
  const kept = facts.jobs ?? [];
  const waiting = kept.filter((job) => job.waiting);
  // A save on its way is saving, as the dot on your picture says; once a send has failed it is not saved.
  const words = syncWords({ online: facts.online, waiting: waiting.length, sending: sending || !waiting.some((job) => job.waiting && job.waiting.why), thing: "job" });
  return { words, alone: kept.filter((job) => !job.project).length };
}

const aloneWords = (alone: number): string => `${jobs(alone)} on this device only`;

/** For the phone's list: "Up to date", and whether something is wrong. */
export function syncState(): { text: string; bad: boolean } | string {
  if (!actions) return "";
  const { words, alone } = syncNow(actions.facts());
  // "Up to date" over work that nobody else can reach would be false.
  if (words.state === "ok" && alone) return aloneWords(alone);
  return { text: words.label, bad: words.state !== "ok" && words.state !== "saving" };
}

function workHtml(facts: SyncFacts): string {
  const { words, alone } = syncNow(facts);
  // Jobs in no Project are nowhere but here, and nothing is on its way: say that, never "Up to date".
  const only = words.state === "ok" && alone > 0;
  const dot = words.state === "saving" ? '<span class="busy-ring settings-saving" aria-hidden="true"></span>' : `<span class="kvset-dot is-${only ? "warn" : words.state === "ok" ? "ok" : "bad"}" aria-hidden="true"></span>`;
  const more = alone ? `${jobs(alone)} in no Project ${alone === 1 ? "is" : "are"} on this device only. Share ${alone === 1 ? "it" : "them"} to keep a copy online.` : "";
  const line = only ? more : [words.detail, more].filter(Boolean).join(" ");
  return part(row({
    id: "sync-now",
    line,
    stateHtml: only ? `${dot} <span class="settings-warn">${esc(aloneWords(alone))}</span>` : `${dot} ${esc(words.label)}`,
    control: words.canSend ? button("Sync now", 'data-settings-act="sync-now"', { kind: "accent", doing: sending ? "Syncing…" : "" }) : "",
    attrs: `data-sync-state="${words.state}" role="status"`,
  }));
}

function keptHtml(kept: readonly KeptJob[] | null): string {
  const card = (body: string) => part(body, { title: settingLabel("kept-here", "plot"), setting: "kept-here" });
  if (!kept) return card(rowsToCome(2, "Looking for your jobs…"));
  if (!kept.length) return card(empty("Nothing yet. A job you make or open is kept here, and opens with no internet."));
  const free = kept.filter((job) => job.removable && !removing.has(job.path));
  const total = row({
    name: `${jobs(kept.length)}, ${formatBytesShort(kept.reduce((sum, job) => sum + (job.bytes ?? 0), 0))}`,
    line: kept.some((job) => job.removable) ? KEPT_HERE.hint : "These open with no internet.",
    control: free.length > 1 ? button("Remove all", 'data-settings-act="sync-remove-all"', { label: "Remove all the copies that are safe online" }) : "",
  });
  const list = kept.slice(0, SHOWN).map((job) => row({
    name: job.name,
    logo: icon("sDoc", 18),
    lineHtml: job.waiting
      ? esc(job.waiting.why ?? KEPT_HERE.waiting)
      : [job.bytes ? esc(formatBytesShort(job.bytes)) : "", job.project ? esc(job.project) : '<span class="settings-warn">On this device only</span>'].filter(Boolean).join(" · "),
    control: job.removable ? button("Remove", `data-sync-remove="${esc(job.path)}" data-settings-act="sync-remove"`, { label: removing.has(job.path) ? "" : `Remove ${job.name} from this device`, doing: removing.has(job.path) ? "Removing…" : "" }) : "",
  }));
  return card(total + list.join("") + (kept.length > SHOWN ? empty(`And ${jobs(kept.length - SHOWN)} more, in Documents on Home.`) : ""));
}

export function syncHtml(): string {
  if (!actions) return "";
  const facts = actions.facts();
  return workHtml(facts) + keptHtml(facts.jobs);
}

/** Draws the pane again when something in it changed. */
export function lookAtSync(always = false): void {
  const next = syncHtml();
  if (next === painted && !always) return;
  painted = next;
  drawSettings("sync");
}

async function sendNow(): Promise<void> {
  if (sending || !actions) return;
  sending = true;
  clearSettingsNote();
  lookAtSync();
  try {
    await actions.send();
  } catch {
    // The rows say what is still waiting, and why.
  }
  sending = false;
  lookAtSync();
}

async function remove(paths: readonly string[]): Promise<void> {
  if (!actions) return;
  const names = new Map((actions.facts().jobs ?? []).map((job) => [job.path, job.name]));
  clearSettingsNote();
  for (const path of paths) removing.add(path);
  lookAtSync();
  for (const path of paths) {
    try {
      await actions.remove(path);
    } catch (error) {
      failInSettings(failureWords(`Plot couldn't remove ${names.get(path) ?? "that job"} from this device`, error));
    }
    removing.delete(path);
    lookAtSync();
  }
}

/** What this section's buttons do, all in place; `from` is the one pressed. */
export const syncActs: Readonly<Record<string, (from: HTMLElement) => void>> = {
  "sync-now": () => void sendNow(),
  "sync-remove": (from) => void remove([from.dataset.syncRemove ?? ""]),
  "sync-remove-all": () => void remove((actions?.facts().jobs ?? []).filter((job) => job.removable).map((job) => job.path)),
};

export function installSync(next: SyncActions | undefined): void {
  actions = next ?? null;
}
