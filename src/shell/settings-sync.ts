import { formatBytesShort } from "../suite/company.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { KEPT_HERE, syncWords } from "../vendor/survey-feel/settingsSync.js";
import { icon } from "./icons.ts";
import { button, esc, group, noteHtml, row, type SettingsNote } from "./settings-rows.ts";

/**
 * Settings > Sync (KAL-1088): whether the work on this device is online, the jobs kept here, and the Excel workbooks
 * jobs sync with. The words are Survey's own file, which all three apps share. Plot saves nothing back into a file on
 * OneDrive or Google Drive, so that list of Survey's is left out.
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
  readonly workbooks: readonly { readonly jobId: string; readonly name: string; readonly job: string | null }[];
};

export type SyncActions = {
  facts: () => SyncFacts;
  send: () => Promise<void>;
  /** Takes the copy off this device; it stays online. */
  remove: (path: string) => Promise<void>;
  unlink: (jobId: string) => void;
};

/** A device with hundreds of jobs: the rest are on Home. */
const SHOWN = 50;

let actions: SyncActions | null = null;
let repaint: () => void = () => {};
let note: SettingsNote | null = null;
let sending = false;
/** Copies on their way out. */
const removing = new Set<string>();
/** What the pane last showed, so a look that finds nothing new paints nothing. */
let painted = "";

const jobs = (n: number): string => `${n} ${n === 1 ? "job" : "jobs"}`;

function item(glyph: string, name: string, line: string, control: string, alert = false): string {
  return `<li class="settings-file"><span class="settings-file-icon" aria-hidden="true">${glyph}</span><span class="settings-row-words"><span class="settings-file-name">${esc(name)}</span><span class="settings-row-hint"${alert ? ' role="alert"' : ""}>${esc(line)}</span></span>${control}</li>`;
}

function workHtml(facts: SyncFacts): string {
  const kept = facts.jobs ?? [];
  const waiting = kept.filter((job) => job.waiting);
  // A save on its way is saving, as the dot on your picture says; once a send has failed it is not saved.
  const words = syncWords({ online: facts.online, waiting: waiting.length, sending: sending || !waiting.some((job) => job.waiting && job.waiting.why), thing: "job" });
  const dot = words.state === "ok" ? "is-saved" : words.state === "waiting" ? "is-failed" : "is-unsaved";
  const alone = kept.filter((job) => !job.project).length;
  const more = alone ? ` ${jobs(alone)} in no Project ${alone === 1 ? "is" : "are"} on this device only.` : "";
  return `<div class="settings-row settings-action-row" data-sync-state="${words.state}"><div class="settings-row-words" role="status"><span class="settings-row-name settings-sync-title"><span class="save-dot ${dot}" aria-hidden="true"></span>${esc(words.label)}</span><span class="settings-row-hint">${esc(words.detail + more)}</span></div>${words.canSend ? `<div class="settings-row-value">${button("Sync now", 'data-settings-act="sync-now"')}</div>` : ""}</div>`;
}

function keptHtml(kept: readonly KeptJob[] | null): string {
  if (!kept) return `<p class="settings-row-hint" role="status">Looking…</p>`;
  if (!kept.length) return `<p class="settings-row-hint">Nothing yet. A job you make or open is kept here.</p>`;
  const total = kept.reduce((sum, job) => sum + (job.bytes ?? 0), 0);
  const list = kept.slice(0, SHOWN).map((job) => {
    const where = job.project || "On this device only";
    const line = job.waiting ? job.waiting.why ?? KEPT_HERE.waiting : [job.bytes ? formatBytesShort(job.bytes) : "", where].filter(Boolean).join(" · ");
    const going = removing.has(job.path);
    const control = job.removable
      ? button("Remove", `data-sync-remove="${esc(job.path)}" data-settings-act="sync-remove" aria-label="Remove ${esc(job.name)} from this device"${going ? " disabled" : ""}`, "", going ? "Removing…" : "")
      : "";
    return item(icon("sDoc"), job.name, line, control);
  });
  const rest = kept.length > SHOWN ? `<p class="settings-row-hint">And ${jobs(kept.length - SHOWN)} more, in Documents on Home.</p>` : "";
  return `<p class="settings-row-hint settings-note-above">${jobs(kept.length)}, ${formatBytesShort(total)}. ${esc(kept.some((job) => job.removable) ? KEPT_HERE.hint : "These open with no internet.")}</p><ul class="settings-files">${list.join("")}</ul>${rest}`;
}

function workbooksHtml(books: SyncFacts["workbooks"]): string {
  if (!books.length) return `<p class="settings-row-hint">None yet. Open a job, press Share, then Sync Excel workbook.</p>`;
  const list = books.map((book) => item(icon("excel"), book.name, book.job ? `For ${book.job}.` : "For a job that is no longer on this device.",
    button("Unlink", `data-sync-unlink="${esc(book.jobId)}" data-settings-act="sync-unlink" aria-label="Unlink ${esc(book.name)}"`)));
  return `<p class="settings-row-hint settings-note-above">These sync when you choose Sync Excel workbook in the job’s Share menu. Unlinking one leaves the workbook as it is.</p><ul class="settings-files">${list.join("")}</ul>`;
}

export function syncHtml(): string {
  if (!actions) return "";
  const facts = actions.facts();
  const free = (facts.jobs ?? []).filter((job) => job.removable && !removing.has(job.path));
  const all = free.length > 1 ? button("Remove all", 'data-settings-act="sync-remove-all"') : "";
  return noteHtml(note)
    + group("Your work", workHtml(facts), "settings-sync-heading")
    + `<div class="settings-group" aria-labelledby="settings-kept-heading"><div class="settings-section-head"><h3 class="settings-group-title" id="settings-kept-heading">${esc(KEPT_HERE.title)}</h3>${all}</div>${keptHtml(facts.jobs)}</div>`
    + group("Excel workbooks", workbooksHtml(facts.workbooks), "settings-workbooks-heading");
}

/** Draws the pane again when something in it changed. */
export function lookAtSync(always = false): void {
  const next = syncHtml();
  if (next === painted && !always) return;
  painted = next;
  repaint();
}

export function leaveSync(): void {
  note = null;
}

async function sendNow(): Promise<void> {
  if (sending || !actions) return;
  sending = true;
  note = null;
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
  note = null;
  for (const path of paths) removing.add(path);
  lookAtSync();
  for (const path of paths) {
    try {
      await actions.remove(path);
    } catch (error) {
      note = { kind: "error", words: failureWords(`Plot couldn't remove ${names.get(path) ?? "that job"} from this device`, error) };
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
  "sync-unlink": (from) => {
    actions?.unlink(from.dataset.syncUnlink ?? "");
    lookAtSync();
  },
};

export function installSync(next: SyncActions | undefined, draw: () => void): void {
  actions = next ?? null;
  repaint = draw;
}
