/**
 * Settings' Connected services (KAL-917), as Survey's: the Kal Voe account,
 * Microsoft and Google, one row each, each with one state and one button.
 * Microsoft's sign-in and its OneDrive link are one row, never two, so the
 * window never says "Link" and "Unlink" for the same company at once.
 */
import { icon } from "../shell/icons.ts";

export type IdentityLike = {
  readonly provider: string;
  readonly identity_id?: string;
  readonly identity_data?: Record<string, unknown> | null;
};

export type AccountAction = "sign-in" | "link" | "unlink" | "check" | null;

export type AccountRow = {
  readonly id: "kalvoe" | "microsoft" | "google";
  readonly name: string;
  readonly status: string;
  readonly linked: boolean;
  readonly action: AccountAction;
  /** Unlink is held back: this is the only way to sign in. */
  readonly blocked: boolean;
  /** The sign-in this row unlinks, if any. */
  readonly identities: readonly IdentityLike[];
  /** Unlinking also ends this company's file link (OneDrive, Google Drive). */
  readonly drive: boolean;
};

function emailOf(identity: IdentityLike | undefined): string {
  const data = identity?.identity_data ?? {};
  const value = data.email ?? data.preferred_username;
  return typeof value === "string" ? value : "";
}

export function accountRows(input: {
  email: string | null;
  identities: readonly IdentityLike[];
  microsoftDrive: boolean;
  /** The Microsoft account OneDrive is linked with. */
  microsoftEmail?: string | null;
  googleDrive: boolean;
  googleShown: boolean;
  /** The Google account Google Drive is linked with. */
  googleEmail?: string | null;
  /** The server could not say whether Google Drive is linked. */
  googleUnknown?: boolean;
}): AccountRow[] {
  const rows: AccountRow[] = [];
  rows.push(input.email
    ? { id: "kalvoe", name: "Kal Voe account", status: `Signed in as ${input.email}`, linked: true, action: null, blocked: false, identities: [], drive: false }
    : { id: "kalvoe", name: "Kal Voe account", status: "Not signed in", linked: false, action: "sign-in", blocked: false, identities: [], drive: false });
  const only = input.identities.length <= 1;
  const company = (id: "microsoft" | "google", name: string, provider: string, drive: boolean, driveName: string, driveEmail = "", unknown = false): AccountRow => {
    const signIns = input.identities.filter((entry) => entry.provider === provider);
    if (unknown) {
      // No answer is not "Not linked": saying so sends people to link again.
      return { id, name, status: `Could not check ${driveName}. Check your connection.`, linked: false, action: "check", blocked: false, identities: [], drive: false };
    }
    if (!signIns.length && !drive) {
      return { id, name, status: "Not linked", linked: false, action: input.email || id === "microsoft" ? "link" : null, blocked: false, identities: [], drive: false };
    }
    const who = driveEmail || emailOf(signIns[0]);
    const parts = [signIns.length ? "sign-in" : "", drive ? driveName : ""].filter(Boolean).join(" and ");
    const status = `${who ? `Linked as ${who}` : "Linked"} · ${parts}`;
    const blocked = signIns.length > 0 && only && !drive;
    return { id, name, status, linked: true, action: "unlink", blocked, identities: only ? [] : signIns, drive };
  };
  rows.push(company("microsoft", "Microsoft", "azure", input.microsoftDrive, "OneDrive", input.microsoftDrive ? input.microsoftEmail ?? "" : ""));
  if (input.googleShown || input.googleDrive || input.googleUnknown || input.identities.some((entry) => entry.provider === "google")) {
    rows.push(company("google", "Google", "google", input.googleDrive, "Google Drive", input.googleEmail ?? "", input.googleUnknown));
  }
  return rows;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const MARKS: Record<AccountRow["id"], string> = {
  kalvoe: '<span class="settings-account-dot" aria-hidden="true"></span>',
  microsoft: icon("microsoft", 18),
  google: icon("google", 20),
};

const WORDS: Record<Exclude<AccountAction, null>, (row: AccountRow) => string> = {
  "sign-in": () => "Sign in",
  link: (row) => `Link ${row.name}`,
  unlink: () => "Unlink",
  check: () => "Try again",
};

/** One row per account. A held-back Unlink says why in words under the status, never only in a tooltip. */
export function accountRowsHtml(rows: readonly AccountRow[]): string {
  return `<ul class="settings-accounts" aria-label="Connected services">${rows.map((row) => {
    const button = row.action
      ? `<button type="button" class="p-btn" data-account-act="${row.action}" data-account="${row.id}" ${row.blocked ? 'disabled aria-describedby="account-why-' + row.id + '"' : ""}>${WORDS[row.action](row)}</button>`
      : "";
    const why = row.blocked ? `<span class="settings-row-hint" id="account-why-${row.id}">Link another sign-in method before unlinking this one.</span>` : "";
    return `<li class="settings-account" data-account-row="${row.id}">
      <span class="settings-account-mark">${MARKS[row.id]}</span>
      <span class="settings-row-words"><span class="settings-row-name">${esc(row.name)}</span><span class="settings-row-hint">${esc(row.status)}</span>${why}</span>
      <span class="settings-row-value">${button}</span>
    </li>`;
  }).join("")}</ul>`;
}

/** Grey rows of the real rows' size while the sign-ins load (SUITE-RULES "Show the frame at once"). */
export function accountRowsLoadingHtml(): string {
  return `<ul class="settings-accounts is-loading" aria-label="Loading connected services" aria-busy="true">${[0, 1, 2].map(() =>
    '<li class="settings-account" aria-hidden="true"><span class="settings-account-mark sk-block"></span><span class="settings-row-words"><span class="sk-block settings-account-ghost"></span></span></li>').join("")}</ul>`;
}
