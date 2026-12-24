/**
 * KAL-580: the Projects page's sign-in and sharing, in HTML.
 *
 * Signed out, the bar has Sign in. Signed in, it shows the account and Sign
 * out; each job row says which Survey Project it is shared in and has Share;
 * jobs shared by others that are not on this computer get their own list.
 */
import { icon } from "../shell/icons.ts";
import { canEdit, type ElsewhereJob, type SuiteProject } from "./suite-jobs.ts";
import { inviteRoleWords, inviteStatusDetail, inviteStatusWord, type ProjectInvite, type ProjectInviteRole } from "./suite-invites.ts";
import type { SuiteState } from "./suite-account.ts";
import { authDialogHtml, type AuthDialog } from "./auth-form.ts";

export type SuiteDialog =
  | AuthDialog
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
  /** The inviter's own note for the email, as typed (Survey's Message box). */
  message?: string;
};

/** The longest note an invite email carries, as in Survey (INVITE_MESSAGE_MAX). */
export const INVITE_MESSAGE_MAX = 500;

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
  return dialog.kind === "sign-in" ? authDialogHtml(dialog) : shareHtml(dialog, projects);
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
            <li class="suite-invite" data-invite-row="${esc(invite.id)}" data-glide-key="row:${esc(invite.id)}">
              <span class="suite-invite-text"><span class="suite-invite-email">${esc(invite.email)}</span><span class="field-hint">${esc(inviteRoleWords(invite))} · <span class="${invite.state === "invited" ? "is-pending" : invite.state === "joined" ? "is-active" : ""}">${esc(inviteStatusWord(invite))}</span>${inviteStatusDetail(invite) ? ` · ${esc(inviteStatusDetail(invite))}` : ""}</span></span>
              ${invite.state === "joined" ? `<button type="button" class="p-btn is-ghost" data-invite-remove="${esc(invite.id)}" ${off}>Remove access</button>` : `<button type="button" class="p-btn is-ghost" data-invite-resend="${esc(invite.id)}" ${off}>Resend invite</button>
              <button type="button" class="p-btn is-ghost" data-invite-cancel="${esc(invite.id)}" ${off}>Revoke invite</button>`}
            </li>`,
            )
            .join("");
  return `
        <section class="suite-invites" aria-labelledby="suite-invites-title">
          ${head}
          <form id="suite-invite-form" class="suite-invite-form" novalidate>
            <div class="suite-invite-permission">
              <label for="suite-invite-role">Permission</label>
              <select id="suite-invite-role" ${off}>
                <option value="viewer" ${part.role === "viewer" ? "selected" : ""}>Viewer</option>
                <option value="editor" ${part.role === "editor" ? "selected" : ""}>Editor</option>
              </select>
            </div>
            <div class="suite-invite-field">
              <label for="suite-invite-email">Invite by email</label>
              <input id="suite-invite-email" type="email" data-kind="text" aria-label="Email address" placeholder="name@example.com" autocomplete="off" value="${esc(part.email)}" ${off} />
              <p class="field-hint">They get an email with a link to join as ${part.role === "editor" ? "Editor" : "Viewer"}. Once they accept with that email and sign in to Plot, this job shows on their Projects page, with every other job shared in the Project.</p>
            </div>
            <div class="suite-invite-field">
              <div class="suite-invite-label-row"><label for="suite-invite-message">Message (optional)</label><span class="field-hint" data-invite-count>${(part.message ?? "").length}/${INVITE_MESSAGE_MAX}</span></div>
              <textarea id="suite-invite-message" data-kind="text" aria-label="Message" rows="2" maxlength="${INVITE_MESSAGE_MAX}" placeholder="Add a note to the invite email" ${off}>${esc(part.message ?? "")}</textarea>
              <p class="field-hint">Shows in the email as a note from you. Shift+Enter sends.</p>
            </div>
            <div class="suite-invite-send" data-glide-key="send"><button type="submit" class="p-btn is-primary" ${off}>${part.busy ? "Sending invite…" : `Send ${part.role} invite`}</button></div>
          </form>
          <div aria-live="polite">${part.note ? `<p class="field-hint" data-glide-key="note">${esc(part.note)}</p>` : ""}${part.error ? `<p class="field-error" data-glide-key="error" role="alert">${esc(part.error)}</p>` : ""}</div>
          <h4 class="suite-invite-list-title" data-glide-key="list-title">People invited${part.list ? ` (${part.list.length})` : ""}</h4>
          <ul class="suite-invite-list" aria-label="People invited">${rows}</ul>
        </section>`;
}
