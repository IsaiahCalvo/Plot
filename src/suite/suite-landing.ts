import { siteKey } from "./turnstile.ts";
/**
 * KAL-580: the Projects page's sign-in and sharing, in HTML.
 *
 * Signed out, the bar has Sign in. Signed in, it shows the account and Sign
 * out; each job row says which Survey Project it is shared in and has Share;
 * jobs shared by others that are not on this computer get their own list.
 */
import { icon } from "../shell/icons.ts";
import { canEdit, type ElsewhereJob, type SuiteProject } from "./suite-jobs.ts";
import { inviteStatus, type ProjectInvite, type ProjectInviteRole } from "./suite-invites.ts";
import type { SuiteState } from "./suite-account.ts";

export type SuiteDialog =
  | { kind: "sign-in"; email: string; error: string; busy: boolean }
  | { kind: "share"; path: string; name: string; choice: string; error: string; busy: boolean; invites?: InvitePart }
  /** Tester report #681: another computer sent a newer save of a shared job this computer changed too. */
  | { kind: "behind"; jobId: string; name: string; savedAt: string | null; busy: boolean };

/**
 * Share's "Invite people" part, for a job already shared in a Project. `list` is null while it loads.
 * Every field is kept here, as every paint draws the dialog afresh.
 */
export type InvitePart = {
  projectId: string;
  projectName: string;
  owner: boolean;
  list: ProjectInvite[] | null;
  email: string;
  role: ProjectInviteRole;
  note: string;
  error: string;
  busy: boolean;
};

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The bar's account part: Sign in, or who is signed in and Sign out. */
export function suiteBarHtml(suite: SuiteState): string {
  if (!suite.ready) return "";
  if (!suite.email) {
    return `<button type="button" class="p-btn is-ghost" data-suite-sign-in>${icon("user", 16)}Sign in</button>`;
  }
  return `<span class="landing-account" data-tip="Signed in to your Kal Voe account">${icon("user", 16)}<span class="landing-account-email">${esc(suite.email)}</span></span>
              <button type="button" class="p-btn is-ghost" data-suite-sign-out>Sign out</button>`;
}

/** One line under the title when the shared list could not be read. */
export function suiteNoteHtml(suite: SuiteState): string {
  return suite.problem ? `<p class="landing-note" data-kind="warn" role="status">${esc(suite.problem)}</p>` : "";
}

/** The jobs shared with you that live on another computer. */
export function elsewhereHtml(jobs: readonly ElsewhereJob[]): string {
  if (jobs.length === 0) return "";
  const rows = jobs
    .map(
      (job) => `
          <li class="landing-elsewhere-row" data-elsewhere-job="${esc(job.id)}" data-tip="Saved on the computer that shared it. Copy it here to open it.">
            <span class="landing-row-ic">${icon("file", 16)}</span>
            <span class="landing-row-name"><span class="landing-row-title">${esc(job.name)}</span><span class="ip-badge is-shared">${icon("users", 12)}${esc(job.projectName)}</span></span>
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

/** The sign-in or Share dialog, or nothing. */
export function suiteDialogHtml(dialog: SuiteDialog | null, projects: readonly SuiteProject[]): string {
  if (!dialog) return "";
  if (dialog.kind === "behind") return behindHtml(dialog);
  return dialog.kind === "sign-in" ? signInHtml(dialog) : shareHtml(dialog, projects);
}

function behindHtml(dialog: Extract<SuiteDialog, { kind: "behind" }>): string {
  const off = dialog.busy ? "disabled" : "";
  const at = dialog.savedAt ? shortWhen(dialog.savedAt) : "";
  const when = at ? ` (saved ${esc(at)})` : "";
  return `
    <div class="dialog-backdrop" data-suite-dialog>
      <div class="dialog suite-dialog" role="dialog" aria-modal="true" aria-labelledby="suite-behind-title">
        <h2 id="suite-behind-title">${esc(dialog.name)} changed on another computer</h2>
        <p class="dialog-sub">Someone sent a newer save${when} since this computer last had it, and you changed it here too. Plot didn't send your save over theirs. Your changes stay in your file on this computer.</p>
        <div class="dialog-actions">
          <button type="button" class="p-btn" data-suite-cancel ${off}>Not now</button>
          <button type="button" class="p-btn" data-suite-send-mine ${off}>Send mine over theirs</button>
          <button type="button" class="p-btn is-primary" data-suite-copy-theirs ${off}>Copy theirs here</button>
        </div>
      </div>
    </div>`;
}

function signInHtml(dialog: Extract<SuiteDialog, { kind: "sign-in" }>): string {
  const off = dialog.busy ? "disabled" : "";
  return `
    <div class="dialog-backdrop" data-suite-dialog>
      <div class="dialog suite-dialog" role="dialog" aria-modal="true" aria-labelledby="suite-sign-in-title">
        <h2 id="suite-sign-in-title">Sign in</h2>
        <p class="dialog-sub">Use your Kal Voe account. Signed in, you can share jobs in your Survey Projects. Jobs on this computer open either way.</p>
        <form id="suite-sign-in-form">
          <label>Email
            <input id="suite-email" type="email" data-kind="text" autocomplete="username" value="${esc(dialog.email)}" ${off} />
          </label>
          <label>Password
            <input id="suite-password" type="password" autocomplete="current-password" ${off} ${dialog.error ? `aria-invalid="true" aria-describedby="suite-sign-in-error"` : ""} />
            ${dialog.error ? `<span class="field-error" id="suite-sign-in-error" role="alert">${esc(dialog.error)}</span>` : ""}
          </label>
          ${siteKey && !dialog.busy ? '<div data-suite-captcha></div><div data-suite-captcha-status role="status"></div>' : ""}
          <div class="dialog-foot suite-sign-in-foot">
            <div class="dialog-actions">
              <button type="button" class="p-btn" data-suite-cancel ${off}>Cancel</button>
              <button type="submit" class="p-btn is-primary" ${off}>${dialog.busy ? "Signing in…" : "Sign in"}</button>
            </div>
            <p class="field-hint"><a href="https://kalvoe.com/privacy" target="_blank" rel="noreferrer">Privacy</a> · <a href="https://kalvoe.com/terms" target="_blank" rel="noreferrer">Terms</a> · <a href="https://kalvoe.com/docs/plot" target="_blank" rel="noreferrer">Docs</a></p>
          </div>
        </form>
      </div>
    </div>`;
}

function shareHtml(dialog: Extract<SuiteDialog, { kind: "share" }>, projects: readonly SuiteProject[]): string {
  const off = dialog.busy ? "disabled" : "";
  const editable = projects.filter(canEdit);
  const option = (value: string, label: string, note: string) => `
            <label class="suite-choice">
              <input type="radio" name="suite-share" value="${esc(value)}" ${dialog.choice === value ? "checked" : ""} ${off} />
              <span class="suite-choice-text"><span>${esc(label)}</span>${note ? `<span class="field-hint">${esc(note)}</span>` : ""}</span>
            </label>`;
  const choices = [option("", "Not shared", "Only on this computer."), ...editable.map((project) => option(project.id, project.name, project.role === "owner" ? "You own this Project." : "You can edit in this Project."))].join("");
  return `
    <div class="dialog-backdrop" data-suite-dialog>
      <div class="dialog suite-dialog" role="dialog" aria-modal="true" aria-labelledby="suite-share-title">
        <h2 id="suite-share-title">Share ${esc(dialog.name)}</h2>
        <p class="dialog-sub">Pick a Survey Project. Everyone in it sees this job in their Plot.</p>
        <form id="suite-share-form">
          <fieldset class="suite-choices"><legend class="sr-only">Share in</legend>${choices}</fieldset>
          ${editable.length === 0 ? `<p class="field-hint">You can't edit in any Survey Project yet. Make one in Survey, or ask a Project's owner to make you an editor.</p>` : ""}
          ${dialog.error ? `<p class="field-error" role="alert">${esc(dialog.error)}</p>` : ""}
          <div class="dialog-actions">
            <button type="button" class="p-btn" data-suite-cancel ${off}>Cancel</button>
            <button type="submit" class="p-btn is-primary" ${off}>${dialog.busy ? "Saving…" : "Save"}</button>
          </div>
        </form>
        ${dialog.invites ? invitesHtml(dialog.invites) : ""}
      </div>
    </div>`;
}

function invitesHtml(part: InvitePart): string {
  const head = `<h3 class="suite-invites-title" id="suite-invites-title">Invite people to ${esc(part.projectName)}</h3>`;
  if (!part.owner) {
    return `<section class="suite-invites" aria-labelledby="suite-invites-title">${head}<p class="field-hint">Only the Project's owner can invite people. Ask them to add you as owner, or to invite who you need.</p></section>`;
  }
  const off = part.busy ? "disabled" : "";
  const rows =
    part.list === null
      ? [0, 1].map(() => `<li class="suite-invite is-placeholder" aria-hidden="true"><span class="suite-invite-bar"></span></li>`).join("")
      : part.list.length === 0
        ? `<li class="suite-invite-empty field-hint">No one invited yet.</li>`
        : part.list
            .map(
              (invite) => `
            <li class="suite-invite" data-invite-row="${esc(invite.id)}">
              <span class="suite-invite-text"><span class="suite-invite-email">${esc(invite.email)}</span><span class="field-hint">${esc(invite.role === "editor" ? "Can edit" : "Can view")} · <span${invite.state === "joined" ? ' class="is-ok"' : ""}>${esc(inviteStatus(invite))}</span></span></span>
              ${invite.state === "joined" ? "" : `<button type="button" class="p-btn is-ghost" data-invite-resend="${esc(invite.id)}" ${off}>Resend</button>
              <button type="button" class="p-btn is-ghost" data-invite-cancel="${esc(invite.id)}" ${off}>Cancel invite</button>`}
            </li>`,
            )
            .join("");
  return `
        <section class="suite-invites" aria-labelledby="suite-invites-title">
          ${head}
          <p class="field-hint">We email them a link. Once they accept with that email and sign in to Plot, this job shows on their Projects page, with every other job shared in the Project.</p>
          <form id="suite-invite-form" class="suite-invite-form" novalidate>
            <input id="suite-invite-email" type="email" data-kind="text" aria-label="Email address" placeholder="name@example.com" autocomplete="off" value="${esc(part.email)}" ${off} />
            <select id="suite-invite-role" aria-label="Access" ${off}>
              <option value="viewer" ${part.role === "viewer" ? "selected" : ""}>Can view</option>
              <option value="editor" ${part.role === "editor" ? "selected" : ""}>Can edit</option>
            </select>
            <button type="submit" class="p-btn is-primary" ${off}>${part.busy ? "Sending…" : "Invite"}</button>
          </form>
          <div aria-live="polite">${part.note ? `<p class="field-hint">${esc(part.note)}</p>` : ""}${part.error ? `<p class="field-error" role="alert">${esc(part.error)}</p>` : ""}</div>
          <ul class="suite-invite-list" aria-label="People invited">${rows}</ul>
        </section>`;
}
