/**
 * KAL-580: the Projects page's sign-in and sharing, in HTML.
 *
 * Signed out, the bar has Sign in. Signed in, it shows the account and Sign
 * out; each job row says which Survey Project it is shared in and has Share;
 * jobs shared by others that are not on this computer get their own list.
 */
import { icon } from "../shell/icons.ts";
import { canEdit, type ElsewhereJob, type SuiteProject } from "./suite-jobs.ts";
import type { SuiteState } from "./suite-account.ts";
import { authDialogHtml, type AuthDialog } from "./auth-form.ts";

export type SuiteDialog =
  | AuthDialog
  /** Tester report #681: another computer sent a newer save of a shared job this computer changed too. */
  | { kind: "behind"; jobId: string; name: string; savedAt: string | null; busy: boolean };

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The bar's account part: Sign in, or who is signed in and Sign out. */
export function suiteBarHtml(suite: SuiteState): string {
  if (!suite.ready) return "";
  if (!suite.email) {
    return `<button type="button" class="p-btn is-ghost" data-suite-sign-in>${icon("user", 16)}Sign in</button>
              <button type="button" class="p-btn is-ghost" data-suite-connected aria-haspopup="dialog">Connected Accounts</button>`;
  }
  return `<button type="button" class="p-btn is-ghost landing-account" data-suite-connected aria-haspopup="dialog">${icon("user", 16)}<span class="landing-account-email">${esc(suite.email)}</span></button>
              <button type="button" class="p-btn is-ghost" data-suite-sign-out>Sign out</button>`;
}

/** Why the shared list isn't here, in Home's own note card, with the button that asks for it again. */
export function suiteNoteHtml(suite: SuiteState): string {
  return suite.problem
    ? `<div class="home-device-note is-problem" role="status">${icon("warn", 14)}<span>${esc(suite.problem)}</span><button type="button" class="p-btn" data-suite-refresh>Try again</button></div>`
    : "";
}

/** The jobs shared with you that live on another computer. */
export function elsewhereHtml(jobs: readonly ElsewhereJob[]): string {
  if (jobs.length === 0) return "";
  const rows = jobs
    .map(
      (job) => `
          <li class="landing-elsewhere-row" data-elsewhere-job="${esc(job.id)}" data-tip="Saved on the computer that shared it. Copy it here to open it.">
            <span class="landing-row-ic">${icon("file", 16)}</span>
            <span class="landing-row-name"><span translate="no" class="landing-row-title">${esc(job.name)}</span><span class="ip-badge is-shared">${icon("users", 12)}${esc(job.projectName)}</span></span>
            <span class="landing-row-meta"><span class="landing-row-job">${job.fileKey ? "" : "File not online yet"}</span><span class="landing-row-when num">${esc(shortWhen(job.savedAt ?? job.updatedAt))}</span></span>
            <span class="landing-elsewhere-go">${job.fileKey ? `<button type="button" class="p-btn is-ghost landing-copy" data-suite-copy="${esc(job.id)}">${icon("fileDown", 16)}Copy to this computer</button>` : ""}</span>
          </li>`,
    )
    .join("");
  return `
        <section class="landing-elsewhere" aria-labelledby="landing-elsewhere-title">
          <h2 class="landing-subtitle" id="landing-elsewhere-title">Shared jobs on other computers</h2>
          <ul class="landing-list is-signed-in" aria-label="Shared jobs on other computers">${rows}
          </ul>
        </section>`;
}

function shortWhen(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  const today = new Date().toDateString() === at.toDateString();
  return today
    ? at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : at.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ", " + at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** The sign-in card, or the question about a newer save, or nothing. */
export function suiteDialogHtml(dialog: SuiteDialog | null, passkeys = false): string {
  if (!dialog) return "";
  if (dialog.kind === "behind") return behindHtml(dialog);
  return authDialogHtml(dialog, passkeys);
}

function behindHtml(dialog: Extract<SuiteDialog, { kind: "behind" }>): string {
  const off = dialog.busy ? "disabled" : "";
  const at = dialog.savedAt ? shortWhen(dialog.savedAt) : "";
  const when = at ? ` (saved ${esc(at)})` : "";
  return `
    <div class="dialog-backdrop" data-suite-dialog>
      <div class="dialog suite-dialog" role="dialog" aria-modal="true" aria-labelledby="suite-behind-title">
        <h2 id="suite-behind-title">${esc(dialog.name)} changed on another computer</h2>
        <p class="dialog-sub">Someone sent a newer save${when} since this computer last had it, and you changed it here too. Plot didn't send your save over theirs. Keep both to put theirs here and save yours as a copy.</p>
        <div class="dialog-actions">
          <button type="button" class="p-btn" data-suite-cancel ${off}>Not now</button>
          <button type="button" class="p-btn" data-suite-send-mine ${off}>Send mine over theirs</button>
          <button type="button" class="p-btn is-primary" data-suite-copy-theirs ${off}>Keep both</button>
        </div>
      </div>
    </div>`;
}
