/**
 * Settings' Connected services (KAL-917), as Survey's: the Kal Voe account,
 * Microsoft and Google, one row each, each with one state and one button.
 * Microsoft's sign-in and its OneDrive link are one row, never two, so the
 * window never says "Link" and "Unlink" for the same company at once.
 */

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
  rows.push(company("microsoft", "Microsoft", "azure", input.microsoftDrive, "OneDrive"));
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
  microsoft: '<svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true"><rect width="7.5" height="7.5" fill="#f25022"/><rect x="8.5" width="7.5" height="7.5" fill="#7fba00"/><rect y="8.5" width="7.5" height="7.5" fill="#00a4ef"/><rect x="8.5" y="8.5" width="7.5" height="7.5" fill="#ffb900"/></svg>',
  google: '<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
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
