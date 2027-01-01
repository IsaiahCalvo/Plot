import { busyLabelHtml } from "./busy-label.ts";
import { appearanceChoicesHtml } from "./appearance.ts";
import { plotBuild } from "./build-id.ts";
import { accountView, type AccountView } from "./head-menus.ts";
import { type IconName } from "./icons.ts";
import { closeRailLayers, installRailMore, openRailWindow, railWindowHtml } from "./rail-more.ts";
import { placeWords } from "./desktop-words.ts";
import { homeConfirm, homeTypedConfirm } from "./home-dialog.ts";
import {
  DELETE_ACCOUNT_CONFIRM,
  DELETE_ACCOUNT_FAILED,
  DELETE_ACCOUNT_NOT_TYPED,
  DELETE_ACCOUNT_PROMPT,
  DELETE_ACCOUNT_ROW,
  deleteAccountButtonState,
  isAccountDeletionConfirmed,
} from "../suite/account-deletion.ts";
import { sendsNothing, clearCrashes, copyCrashes, crashReportsHtml, onCrashRecorded, privacyHtml, turnUsageStats } from "./settings-crash.ts";
import { annotationsHtml, pickAnnotationChoice, turnAnnotationSwitch } from "./settings-annotations.ts";
import { companyHtml, companyShown, installCompany, leaveCompanySection, openCompany } from "./settings-company.ts";
import { fillPasswords, passwordBlockHtml, passwordRulesLineHtml } from "./settings-password.ts";
import { button, esc, group, noteHtml, row, type SettingsNote } from "./settings-rows.ts";
import { EMPTY_PASSWORD, HUMAN_CHECK_FOR_LINK, HUMAN_CHECK_TO_SAVE, passwordChangeProblem, passwordTyped, resetLinkSentWords, type PasswordDraft } from "../suite/password-change.ts";
import { profileNameProblem } from "../suite/profile-name.ts";
import { bindTurnstile, siteKey, turnstileBroken, turnstileResponse } from "../suite/turnstile.ts";
import { ACCOUNT_EXPORT_FAILED, YOUR_DATA_ROW, accountExportDoneText, exportButtonLabel, type ExportProgress } from "../suite/account-export.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { accountsUrl, goToAccounts } from "../vendor/survey-feel/kalvoeAccounts.js";

/**
 * Settings (docs/suite/SUITE-RULES.md "Settings"): the same sections, in the
 * same order, as Survey's and Walkthru's. General first, laid out as Survey's
 * General (KAL-907): Profile (First name, Last name, Email, with Edit profile),
 * Display (Appearance), then Account (Your data, Sign out, Delete account); then
 * Annotations, Connected services, Company (for a person in one), Crash reports and
 * Privacy (KAL-1001). Plot has no plan of its own, so it has no Subscription
 * section: a section Plot does not need is left out, not left empty.
 *
 * It is a rail window (rail-more.ts), painted hidden with the rail, so it
 * opens with no repaint, fades like the Project window, and modal-trap.ts
 * keeps the keyboard in it. The section list on the left switches in place.
 */

export const SETTINGS_WINDOW = "settings";

export type SettingsSection = { readonly id: string; readonly label: string; readonly icon: IconName };

export type SettingsActions = {
  signIn: () => void;
  signOut: () => void;
  shortcuts: () => void;
  toolSets: () => void;
  /** Fills Connected services each time it is shown (KAL-917). */
  connected?: (pane: HTMLElement) => void;
  /** Saves the account's name in the shared Kal Voe account (Survey's Edit profile). */
  saveName?: (first: string, last: string) => Promise<{ problem: string } | { message: string }>;
  /** Saves a new password, and the name with it when that changed too. */
  savePassword?: (input: { current: string; next: string; name: { first: string; last: string } | null; captchaToken?: string }) => Promise<{ problem: string } | { message: string }>;
  /** Emails a link that sets a new password: null when it went, else why not. */
  resetLink?: (email: string, captchaToken?: string) => Promise<string | null>;
  /**
   * Deletes the Kal Voe account (Survey's delete-account), signs out here and
   * goes Home. Throws Survey's words when it could not.
   */
  deleteAccount?: () => Promise<void>;
  /**
   * Download my data (Survey's): the whole Kal Voe account and this browser's
   * jobs as ZIP files, saved on this device. Throws Survey's words when it could not.
   */
  downloadMyData?: (onProgress: (progress: ExportProgress) => void) => Promise<{ parts: number; failures: readonly string[] }>;
};

/** The two dialogs Delete account asks through (Survey's prompt, then its confirm); tests hand in their own. */
export type DeleteAccountDialogs = {
  prompt: typeof homeTypedConfirm;
  confirm: typeof homeConfirm;
};

let deleteDialogs: DeleteAccountDialogs = { prompt: homeTypedConfirm, confirm: homeConfirm };

export function setDeleteAccountDialogs(next: DeleteAccountDialogs): void {
  deleteDialogs = next;
}

let fillConnected: ((pane: HTMLElement) => void) | undefined;
let saveName: SettingsActions["saveName"];
let savePassword: SettingsActions["savePassword"];
let resetLink: SettingsActions["resetLink"];
let removeAccount: SettingsActions["deleteAccount"];
/** A Delete account on its way (Survey's `loading`): the button reads Deleting account… and is off. */
let deleting = false;
let exportData: SettingsActions["downloadMyData"];
/** A Download my data on its way (Survey's exportProgress): the button says how far it is and is off. */
let exporting: ExportProgress | null = null;

let shownSection = "general";

/** Edit profile (Survey's AccountSettings): the form in place of Profile, with what is typed so far. */
let editingProfile = false;
let draft = { first: "", last: "" };
/** Kept here and in the boxes only, never in the markup; gone when the form closes. */
let password: PasswordDraft = EMPTY_PASSWORD;
let rulesOpen = false;
let saving = false;
/** Survey's one note at the top of the pane: a calm alert, or the saved message. */
let note: SettingsNote | null = null;

/** The sections down the left, in the suite's order. */
export function settingsSections(): SettingsSection[] {
  return [
    { id: "general", label: "General", icon: "settings" },
    { id: "annotations", label: "Annotations", icon: "annotations" },
    { id: "connected", label: "Connected services", icon: "link" },
    ...(companyShown() ? [{ id: "company", label: "Company", icon: "users" } as const] : []),
    { id: "crash-reports", label: "Crash reports", icon: "info" },
    ...(sendsNothing() ? [] : [{ id: "privacy", label: "Privacy", icon: "lock" } as const]),
  ];
}

function profileValue(value: string): string {
  return value ? `<dd>${esc(value)}</dd>` : `<dd class="is-empty">Not set</dd>`;
}

/** Profile, read: First name, Last name and Email, label left and value right, Edit profile in the heading line. */
function profileHtml(view: AccountView): string {
  if (!view.email) {
    const signIn = view.available ? button("Sign in", 'data-settings-act="sign-in"') : "";
    return group("Profile", row("Not signed in", signIn, view.available ? "Sign in with your Kal Voe account to share Projects." : "", { action: true }));
  }
  const edit = view.available ? button("Edit profile", 'data-settings-act="edit-profile"') : "";
  const list = `<dl class="settings-profile-list">
      <div class="settings-profile-row"><dt>First name</dt>${profileValue(view.firstName ?? "")}</div>
      <div class="settings-profile-row"><dt>Last name</dt>${profileValue(view.lastName ?? "")}</div>
      <div class="settings-profile-row"><dt>Email</dt><dd><span class="settings-profile-value">${esc(view.email)}</span><span class="settings-field-hint">You can't change your email.</span></dd></div>
    </dl>`;
  // Plot can't reach Survey here, so the name is shown and not changed.
  const readOnly = view.available ? "" : `<p class="settings-field-hint settings-profile-note">Plot can't reach your Kal Voe account here, so your name can't be changed in Plot.</p>`;
  return `<div class="settings-group" aria-labelledby="settings-profile-heading"><div class="settings-section-head"><h3 class="settings-group-title" id="settings-profile-heading">Profile</h3>${edit}</div>${list}${readOnly}</div>`;
}

function nameChanged(view: AccountView): boolean {
  return draft.first.trim() !== (view.firstName ?? "") || draft.last.trim() !== (view.lastName ?? "");
}

function profileChanged(view: AccountView): boolean {
  return nameChanged(view) || passwordTyped(password);
}

function owner(): { email: string; firstName: string; lastName: string } {
  return { email: accountView().email ?? "", firstName: draft.first, lastName: draft.last };
}

/** Profile, editing: Survey's form (First name and Last name side by side, Email locked), then Save changes and Cancel. */
function profileFormHtml(view: AccountView): string {
  const off = saving ? " disabled" : "";
  const field = (id: string, name: "first" | "last", label: string, auto: string) =>
    `<div class="settings-form-group"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="text" value="${esc(draft[name])}" autocomplete="${auto}" data-settings-name="${name}" data-kind="name"${off}></div>`;
  const save = `<button type="submit" class="settings-btn is-primary is-form"${saving || !profileChanged(view) ? " disabled" : ""} data-settings-save-profile>${busyLabelHtml("Save changes", "Saving…", saving)}</button>`;
  return `<form class="settings-group settings-profile-form" aria-labelledby="settings-profile-heading" data-settings-profile-form novalidate>
      <h3 class="settings-group-title" id="settings-profile-heading">Profile</h3>
      <div class="settings-form-row">${field("settings-first-name", "first", "First name", "given-name")}${field("settings-last-name", "last", "Last name", "family-name")}</div>
      <div class="settings-form-group"><label for="settings-email">Email</label><input id="settings-email" data-kind="name" type="email" value="${esc(view.email ?? "")}" autocomplete="email" disabled><div class="settings-field-hint">You can't change your email.</div></div>
      ${passwordBlockHtml({ off: saving, rulesOpen, draft: password, owner: owner(), twoStep: view.twoStep })}
      <div class="settings-btn-group">${save}<button type="button" class="settings-btn is-form" data-settings-act="cancel-profile"${off}>Cancel</button></div>
    </form>`;
}

/** Display: Appearance, one row (Light, Dark, Match system on the right), as Survey and Walkthru. */
function displayHtml(): string {
  const control = appearanceChoicesHtml(undefined, "settings-appearance");
  return group(
    "Display",
    row("Appearance", control, "Light, dark, or the same as this device. Saved on this device.", { nameId: "settings-appearance", extra: "settings-pref-appearance", attrs: 'data-pref-row="appearance"' }),
    "settings-display-heading",
  );
}

const PRIVACY_POLICY = '<a class="settings-text-link" href="https://kalvoe.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy</a>';

/** Survey's Your data row: the whole account and this browser's jobs as one ZIP file. */
function yourDataHtml(): string {
  const off = exporting !== null || deleting ? " disabled" : "";
  return row(YOUR_DATA_ROW.title, button(exportButtonLabel(exporting), `data-settings-act="download-my-data"${off}`), placeWords(YOUR_DATA_ROW.hint), { action: true, hintLink: PRIVACY_POLICY, attrs: 'data-pref-row="your-data"' });
}

/**
 * Account: Passkeys and two-step sign-in (kept on the one Kal Voe account page),
 * Your data (on the hosted Plot), Sign out, then Delete account
 * last, away from the everyday ones, as Survey's. Signed in to an account
 * Plot can reach, Your data is Survey's Download my data (the whole account,
 * and the jobs this browser keeps); signed out, or where Plot can't reach the
 * account, it stays the file of the jobs this browser keeps. Delete account is
 * on the hosted Plot only (as Your data), for a signed-in account Plot can reach.
 */
function accountHtml(view: AccountView): string {
  const hosted = typeof document !== "undefined" && document.documentElement?.dataset.plotHosted !== undefined;
  const rows: string[] = [];
  if (view.email && view.available) rows.push(row("Passkeys and two-step sign-in", button("Manage", 'data-settings-act="sign-in-security"'), "Sign in with your face or finger, and ask for a code after your password.", { action: true, attrs: 'data-pref-row="sign-in-security"' }));
  if (hosted && view.email && view.available) {
    rows.push(yourDataHtml());
  } else if (hosted) {
    rows.push(`<div class="settings-row settings-action-row"><div class="settings-row-words"><span class="settings-row-name">Your data</span><span class="settings-row-hint">${placeWords("One file with the jobs saved in this browser.")}</span><span class="settings-row-hint settings-row-status" role="status" data-download-browser-jobs-status></span></div><div class="settings-row-value">${button("Download my jobs as a file", "data-download-browser-jobs")}</div></div>`);
  }
  if (view.email) rows.push(row("Sign out", button("Sign out", 'data-settings-act="sign-out"'), "Sign out of Plot on this device.", { action: true }));
  if (hosted && view.email && view.available) {
    const state = deleteAccountButtonState({ loading: deleting });
    rows.push(row(DELETE_ACCOUNT_ROW.title, button(state.label, `data-settings-act="delete-account"${state.disabled ? " disabled" : ""}`, "is-danger"), DELETE_ACCOUNT_ROW.hint, { action: true, extra: "settings-danger-zone", attrs: 'data-pref-row="delete-account"' }));
  }
  return rows.length ? group("Account", rows.join(""), "settings-account-heading") : "";
}

/** General: Profile, Display (Appearance), then Account, Survey's sections, words and rows. */
export function generalHtml(view: AccountView = accountView()): string {
  if (!view.email && editingProfile) editingProfile = false;
  if (editingProfile) return noteHtml(note) + profileFormHtml(view);
  return [noteHtml(note), profileHtml(view), displayHtml(), accountHtml(view)].join("");
}

/** Connected services: the accounts linked to your Kal Voe account, filled once shown. */
export function connectedHtml(): string {
  return group("Connected services", `<p class="settings-row-hint">The accounts linked to your Kal Voe account.</p><p class="settings-account-error" role="status" data-connected-status></p><div data-connected-rows></div>`);
}

const PANES: Readonly<Record<string, () => string>> = {
  general: () => generalHtml(),
  annotations: annotationsHtml,
  connected: connectedHtml,
  company: companyHtml,
  "crash-reports": crashReportsHtml,
  privacy: privacyHtml,
};

function tabsHtml(): string {
  return settingsSections()
    .map((one) => {
      const on = one.id === shownSection;
      // Survey's tab list: words only, no icons (KAL-907 round 5, P6).
      return `<button type="button" class="settings-tab" role="tab" id="settings-tab-${one.id}" aria-controls="settings-pane-${one.id}" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-settings-tab="${one.id}"><span>${esc(one.label)}</span></button>`;
    })
    .join("");
}

/** Painted with the rail, hidden until opened, so it shows who is signed in now. */
export function settingsWindowHtml(): string {
  const sections = settingsSections();
  if (!sections.some((one) => one.id === shownSection)) shownSection = "general";
  // Every pane is painted, so Company can come and go with its row in the list alone.
  const panes = Object.entries(PANES)
    .map(([id, html]) => `<section class="settings-pane" role="tabpanel" id="settings-pane-${id}" aria-labelledby="settings-tab-${id}" data-settings-pane="${id}" ${id === shownSection ? "" : "hidden"}>${html()}</section>`)
    .join("");
  // The build now stands in the account menu's footer, as Survey's (P4); kept here only for scripts, out of sight.
  const build = `<code class="settings-build" data-plot-build-id hidden>${esc(plotBuild())}</code>`;
  const body = `<div class="settings-win" data-settings-window><div class="settings-side"><div class="settings-nav" role="tablist" aria-orientation="vertical" aria-label="Settings sections">${tabsHtml()}</div>${build}</div><div class="settings-panes">${panes}</div></div>`;
  return railWindowHtml(SETTINGS_WINDOW, "Settings", body, { suite: true });
}

export function openSettings(section?: string): void {
  if (section) shownSection = section;
  // Survey opens Settings fresh each time: not editing, no note left from before.
  if ((editingProfile || note) && !deleting) {
    closeProfileForm();
    note = null;
    refreshGeneral();
  }
  leaveCompanySection();
  installRailMore();
  openRailWindow(SETTINGS_WINDOW);
  show(section ?? shownSection, false);
}

/** The profile form shuts, and what was typed as a password goes with it. */
function closeProfileForm(): void {
  editingProfile = false;
  saving = false;
  password = EMPTY_PASSWORD;
  rulesOpen = false;
}

/** Paint one section again in place, with the keys and the caret where they were. */
function refreshPane(id: string): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLElement>(`[data-settings-pane="${id}"]`).forEach((pane) => {
    const at = pane.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const hook = at && [...at.attributes].find((one) => one.name.startsWith("data-") && one.name !== "data-kind");
    const key = at?.id ? `#${at.id}` : hook ? `[${hook.name}="${CSS.escape(hook.value)}"]${at!.dataset.value ? `[data-value="${CSS.escape(at!.dataset.value)}"]` : ""}` : "";
    const caret = at instanceof HTMLInputElement && at.type === "text" ? at.selectionStart : null;
    pane.innerHTML = PANES[id]!();
    const again = key ? pane.querySelector<HTMLElement>(key) : null;
    again?.focus({ preventScroll: true });
    if (caret !== null && again instanceof HTMLInputElement) again.setSelectionRange(caret, caret);
  });
}

/** After any paint: the passwords go back in their boxes and the security check in its place. */
export function restoreSettingsForm(root: ParentNode = document): void {
  if (editingProfile) fillPasswords(root, password);
}

/** The company was read or changed: its row in the list comes or goes, and its pane is drawn again. */
function refreshCompany(): void {
  if (typeof document === "undefined") return;
  if (shownSection === "company" && !companyShown()) show("general", false);
  document.querySelectorAll<HTMLElement>("[data-settings-window] .settings-nav").forEach((nav) => {
    const listed = [...nav.children].map((tab) => (tab as HTMLElement).dataset.settingsTab).join();
    if (listed !== settingsSections().map((one) => one.id).join()) nav.innerHTML = tabsHtml();
  });
  refreshPane("company");
}

function fillShownConnected(): void {
  const pane = typeof document === "undefined" ? null : document.querySelector<HTMLElement>('[data-settings-pane="connected"]');
  if (pane && fillConnected) fillConnected(pane);
}

/** Paint General again in place (Edit profile, Cancel, a save). */
function refreshGeneral(focus?: string): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLElement>('[data-settings-pane="general"]').forEach((pane) => {
    pane.innerHTML = generalHtml();
    restoreSettingsForm(pane);
  });
  // A security check works once, so each paint asks for a new one.
  if (siteKey && editingProfile) void bindTurnstile(document.querySelector<HTMLElement>('[data-settings-pane="general"] [data-suite-captcha]'));
  if (focus) document.querySelector<HTMLElement>(`[data-settings-pane="general"] ${focus}`)?.focus();
}

/** Edit profile: the form, filled with the saved name. */
export function startEditProfile(view: AccountView = accountView()): void {
  draft = { first: view.firstName ?? "", last: view.lastName ?? "" };
  closeProfileForm();
  editingProfile = Boolean(view.email);
  note = null;
  refreshGeneral("#settings-first-name");
}

/** Cancel: back to the saved name, nothing kept. */
export function cancelEditProfile(): void {
  closeProfileForm();
  note = null;
  refreshGeneral('[data-settings-act="edit-profile"]');
}

/** What is typed in First name or Last name; true once Save changes can be pressed (the name differs). */
export function typeProfileName(which: "first" | "last", value: string): boolean {
  draft = { ...draft, [which]: value };
  return !saving && profileChanged(accountView());
}

/** What is typed in one of the password boxes; true once Save changes can be pressed. */
export function typePassword(which: keyof PasswordDraft, value: string): boolean {
  password = { ...password, [which]: value };
  return !saving && profileChanged(accountView());
}

/** A problem stays above the form, in view, with what was typed kept. */
function refuse(words: string, focus: string): void {
  note = { kind: "error", words };
  refreshGeneral(focus);
  scrollToNote();
}

function scrollToNote(): void {
  if (typeof document !== "undefined") document.querySelector<HTMLElement>('[data-settings-pane="general"] .settings-note')?.scrollIntoView?.({ block: "nearest" });
}

/** Save changes: the shared account keeps the name, and a new password when one was typed; the note says how it went. */
export async function saveEditProfile(): Promise<void> {
  const view = accountView();
  if (saving || !profileChanged(view)) return;
  const renamed = nameChanged(view);
  const newPassword = passwordTyped(password);
  if (newPassword ? !savePassword : !saveName) return;
  let captchaToken: string | undefined;
  if (newPassword) {
    const wrongName = renamed ? profileNameProblem(draft.first, draft.last) : null;
    if (wrongName) return refuse(wrongName, "#settings-first-name");
    const problem = passwordChangeProblem(password, owner());
    if (problem) return refuse(problem, !password.current ? "#settings-password-current" : /match/.test(problem) ? "#settings-password-confirm" : "#settings-password-next");
    captchaToken = turnstileResponse();
    if (siteKey && !captchaToken && !turnstileBroken()) return refuse(HUMAN_CHECK_TO_SAVE, "[data-settings-save-profile]");
  }
  saving = true;
  note = null;
  refreshGeneral();
  let answer: { problem: string } | { message: string };
  try {
    answer = newPassword
      ? await savePassword!({ current: password.current, next: password.next, name: renamed ? { first: draft.first, last: draft.last } : null, captchaToken })
      : await saveName!(draft.first, draft.last);
  } catch (error) {
    answer = { problem: failureWords("Plot couldn’t save your name. Try again.", error) };
  }
  saving = false;
  if ("problem" in answer) return refuse(answer.problem, newPassword ? "#settings-password-current" : "#settings-first-name");
  closeProfileForm();
  note = { kind: "message", words: answer.message };
  refreshGeneral('[data-settings-act="edit-profile"]');
  scrollToNote();
}

/** "Forgot your current password? Email me a reset link" (Survey's handleSendResetLink). */
export async function sendPasswordLink(): Promise<void> {
  const email = accountView().email;
  if (saving || !resetLink || !email) return;
  const captchaToken = turnstileResponse();
  if (siteKey && !captchaToken && !turnstileBroken()) return refuse(HUMAN_CHECK_FOR_LINK, '[data-settings-act="reset-link"]');
  saving = true;
  note = null;
  refreshGeneral();
  const problem = await resetLink(email, captchaToken).catch(() => "Could not send a reset link right now. Try again.");
  saving = false;
  if (problem) return refuse(problem, '[data-settings-act="reset-link"]');
  note = { kind: "message", words: resetLinkSentWords(email) };
  refreshGeneral('[data-settings-act="reset-link"]');
  scrollToNote();
}

/** The "i" by New password: hover, focus or a tap opens the list of rules. The button itself stays, so it keeps the focus. */
function paintRules(open: boolean): void {
  rulesOpen = open;
  document.querySelectorAll<HTMLElement>("[data-settings-rules]").forEach((line) => {
    const next = document.createElement("div");
    next.innerHTML = passwordRulesLineHtml(password.next, owner(), open);
    const [words, dot, card] = [...next.children];
    const now = line.querySelector<HTMLElement>("[data-settings-rules-i]");
    if (!now || !words || !dot) return;
    line.querySelector(".settings-rules-card")?.remove();
    now.previousElementSibling?.replaceWith(words);
    now.className = dot.className;
    now.setAttribute("aria-expanded", String(open));
    if (card) now.after(card);
  });
}

/**
 * Delete account, Survey's handleDeleteAccount: type DELETE in the first
 * dialog, say so again in the second, then one call. A wrong word, or a
 * failure, is the note at the top of General in Survey's words; on success
 * the caller has signed out and gone Home.
 */
export async function deleteAccountFlow(): Promise<void> {
  if (deleting || !removeAccount) return;
  const typed = await deleteDialogs.prompt({ ...DELETE_ACCOUNT_PROMPT, danger: true, canSubmit: isAccountDeletionConfirmed });
  if (typed === null) return;
  if (!isAccountDeletionConfirmed(typed)) {
    note = { kind: "error", words: DELETE_ACCOUNT_NOT_TYPED };
    refreshGeneral();
    return;
  }
  if (!(await deleteDialogs.confirm({ ...DELETE_ACCOUNT_CONFIRM, danger: true }))) return;
  note = null;
  deleting = true;
  refreshGeneral();
  try {
    await removeAccount();
    deleting = false;
    refreshGeneral();
  } catch (error) {
    deleting = false;
    note = { kind: "error", words: (error instanceof Error && error.message) || DELETE_ACCOUNT_FAILED };
    refreshGeneral('[data-settings-act="delete-account"]');
  }
}

/** The button's words as the export goes, without painting the pane again (focus stays put). */
function paintExportButton(): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLButtonElement>('[data-settings-pane="general"] [data-settings-act="download-my-data"]').forEach((one) => {
    one.textContent = exportButtonLabel(exporting);
    one.disabled = exporting !== null || deleting;
  });
}

/**
 * Download my data, Survey's handleDownloadMyData: one call to Survey's
 * export-account, the files fetched and zipped here, each ZIP saved. The
 * note at the top of General says how it went, in Survey's words.
 */
export async function downloadMyDataFlow(): Promise<void> {
  if (exporting !== null || deleting || !exportData) return;
  note = null;
  exporting = { done: 0, total: 0 };
  refreshGeneral('[data-settings-act="download-my-data"]');
  try {
    const result = await exportData((progress) => {
      exporting = progress;
      paintExportButton();
    });
    note = { kind: "message", words: accountExportDoneText(result) };
  } catch (error) {
    note = { kind: "error", words: (error instanceof Error && error.message) || ACCOUNT_EXPORT_FAILED };
  } finally {
    exporting = null;
    refreshGeneral('[data-settings-act="download-my-data"]');
  }
}

/** Show one section, in place. */
function show(id: string, focus: boolean): void {
  if (shownSection === "company" && id !== "company") {
    leaveCompanySection();
    shownSection = id;
    refreshCompany();
  }
  shownSection = settingsSections().some((one) => one.id === id) ? id : "general";
  // Snapping, the minimap and the crash list change outside this window: read them again as they come on screen.
  if (id === "annotations" || id === "crash-reports" || id === "privacy") refreshPane(id);
  document.querySelectorAll<HTMLElement>("[data-settings-tab]").forEach((tab) => {
    const on = tab.dataset.settingsTab === shownSection;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  });
  document.querySelectorAll<HTMLElement>("[data-settings-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.settingsPane !== shownSection;
  });
  if (id === "connected") fillShownConnected();
  if (id === "company") openCompany();
}

/** Once: the section list (click, Up, Down, Home, End), the switches and choices, Edit profile and the buttons. */
export function installSettingsWindow(actions: SettingsActions): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotSettingsWindow) return;
  marks.__plotSettingsWindow = true;
  fillConnected = actions.connected;
  saveName = actions.saveName;
  savePassword = actions.savePassword;
  resetLink = actions.resetLink;
  removeAccount = actions.deleteAccount;
  exportData = actions.downloadMyData;
  const run: Record<string, () => void> = { "sign-in": actions.signIn, "sign-out": actions.signOut, shortcuts: actions.shortcuts, "tool-sets": actions.toolSets };
  // These stay in the window: the form opens, closes or saves in place.
  const inPlace: Record<string, () => void> = { "edit-profile": () => startEditProfile(), "cancel-profile": () => cancelEditProfile(), "delete-account": () => void deleteAccountFlow(), "download-my-data": () => void downloadMyDataFlow(),
    "reset-link": () => void sendPasswordLink(),
    // In a browser on kalvoe.com it goes there and comes back; anywhere else it opens beside Plot.
    "sign-in-security": () => { if (!goToAccounts("security")) window.open(accountsUrl("security"), "_blank", "noopener"); },
    "copy-crashes": () => void copyCrashes(() => refreshPane("crash-reports")),
    "clear-crashes": () => clearCrashes(() => refreshPane("crash-reports")),
  };
  installCompany(refreshCompany);
  onCrashRecorded(() => refreshPane("crash-reports"));
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-window] :is([data-settings-tab], [data-settings-switch], [data-settings-choice], [data-settings-act])") : null;
    if (!from) return;
    if (from.dataset.settingsTab) return show(from.dataset.settingsTab, false);
    const { settingsSwitch, settingsChoice } = from.dataset;
    if (settingsSwitch || settingsChoice) {
      if (settingsSwitch === "usage-stats") turnUsageStats();
      else if (settingsSwitch) turnAnnotationSwitch(settingsSwitch);
      else pickAnnotationChoice(settingsChoice!, from.dataset.value ?? "");
      return refreshPane(settingsSwitch === "usage-stats" ? "privacy" : "annotations");
    }
    const act = from.dataset.settingsAct ?? "";
    if (inPlace[act]) return inPlace[act]();
    // Each of these opens something else: the window gets out of its way first.
    closeRailLayers();
    run[act]?.();
  });
  // Typing keeps the draft (a repaint draws it again) and wakes Save changes once the name differs.
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLInputElement && event.target.closest("[data-settings-profile-form]") ? event.target : null;
    if (!field) return;
    const { settingsName, settingsPassword } = field.dataset;
    if (!settingsName && !settingsPassword) return;
    const ready = settingsName ? typeProfileName(settingsName as "first" | "last", field.value) : typePassword(settingsPassword as keyof PasswordDraft, field.value);
    if (settingsPassword === "next") paintRules(rulesOpen);
    const save = field.form?.querySelector<HTMLButtonElement>("[data-settings-save-profile]");
    if (save) save.disabled = !ready;
  });
  const rulesButton = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-rules-i]") : null);
  let touched = false;
  document.addEventListener("pointerdown", (event) => {
    touched = event.pointerType !== "mouse";
    // A tap on the "i" shuts or opens its list; a press anywhere else shuts it.
    if (rulesOpen && !rulesButton(event)) paintRules(false);
  });
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "mouse" && rulesButton(event) && !rulesOpen) paintRules(true);
  });
  document.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse" || !rulesOpen) return;
    const line = event.target instanceof Element ? event.target.closest("[data-settings-rules]") : null;
    if (line && !(event.relatedTarget instanceof Node && line.contains(event.relatedTarget))) paintRules(false);
  });
  document.addEventListener("focusin", (event) => {
    if (!touched && rulesButton(event) && !rulesOpen) paintRules(true);
  });
  document.addEventListener("focusout", (event) => {
    if (rulesButton(event) && rulesOpen) paintRules(false);
  });
  document.addEventListener("click", (event) => {
    if (!rulesButton(event)) return;
    if (touched || (event as MouseEvent).detail === 0) paintRules(!rulesOpen);
    touched = false;
  });
  document.addEventListener("submit", (event) => {
    if (!(event.target instanceof HTMLFormElement) || !event.target.matches("[data-settings-profile-form]")) return;
    event.preventDefault();
    void saveEditProfile();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && rulesOpen) {
      // Shuts this list only, not Settings.
      event.preventDefault();
      event.stopImmediatePropagation();
      return paintRules(false);
    }
    const tab = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-settings-tab]") : null;
    if (!tab) return;
    const ids = settingsSections().map((one) => one.id);
    const at = ids.indexOf(tab.dataset.settingsTab ?? "");
    const to = event.key === "ArrowDown" ? (at + 1) % ids.length : event.key === "ArrowUp" ? (at - 1 + ids.length) % ids.length : event.key === "Home" ? 0 : event.key === "End" ? ids.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    event.stopPropagation();
    show(ids[to]!, true);
  });
}
