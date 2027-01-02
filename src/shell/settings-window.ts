import { busyLabelHtml } from "./busy-label.ts";
import { appearanceChoicesHtml } from "./appearance.ts";
import { plotBuild } from "./build-id.ts";
import { accountView, type AccountView } from "./head-menus.ts";
import { icon, type IconName } from "./icons.ts";
import { closeRailLayers, installRailMore, openRailWindow, openWindowKey, railWindowHtml } from "./rail-more.ts";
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
import { button, esc, group, noteHtml, row, type SettingsNote } from "./settings-rows.ts";
import { afterSecurityPaint, installSecurity, leaveSecurity, readSecurity, securityActs, securityHtml, type SecurityActions } from "./settings-security.ts";
import { installSync, leaveSync, lookAtSync, syncActs, syncHtml, type SyncActions } from "./settings-sync.ts";
import { ACCOUNT_EXPORT_FAILED, YOUR_DATA_ROW, accountExportDoneText, exportButtonLabel, type ExportProgress } from "../suite/account-export.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { settingsSectionAsked, settingsSectionByKey, settingsSections as suiteSections, type SettingsSection } from "../vendor/survey-feel/settingsSections.js";

/**
 * Settings (docs/suite/SUITE-RULES.md "Settings"): the same sections, in the
 * same order, as Survey's and Walkthru's, from the one list all three share
 * (settingsSections.js, KAL-1088). General is laid out as Survey's (KAL-907):
 * Profile (First name, Last name, Email, with Edit profile), Display
 * (Appearance), then Account (Your data, Sign out, Delete account). Plot has no
 * plan of its own, so it has no Subscription section: a section Plot does not
 * need is left out, not left empty.
 *
 * It is a rail window (rail-more.ts), painted hidden with the rail, so it
 * opens with no repaint, fades like the Project window, and modal-trap.ts
 * keeps the keyboard in it. Every section shows at once down the left
 * (settingsRail.css) at every size, and switches in place.
 */

export const SETTINGS_WINDOW = "settings";

export type SettingsActions = SecurityActions & {
  signIn: () => void;
  signOut: () => void;
  shortcuts: () => void;
  toolSets: () => void;
  /** Fills Connected services each time it is shown (KAL-917). */
  connected?: (pane: HTMLElement) => void;
  /** Saves the account's name in the shared Kal Voe account (Survey's Edit profile). */
  saveName?: (first: string, last: string) => Promise<{ problem: string } | { message: string }>;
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
  /** What Sync shows and does (main.ts has the jobs). */
  sync?: SyncActions;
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
let saving = false;
/** Survey's one note at the top of the pane: a calm alert, or the saved message. */
let note: SettingsNote | null = null;

/** The sections down the left. Sign-in and security, Sync and Company need an account Plot can reach. */
export function settingsSections(view: AccountView = accountView()): SettingsSection[] {
  return suiteSections("plot", { signedIn: Boolean(view.email && view.available), company: companyShown() });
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

/** Profile, editing: Survey's form (First name and Last name side by side, Email locked), then Save changes and Cancel. */
function profileFormHtml(view: AccountView): string {
  const off = saving ? " disabled" : "";
  const field = (id: string, name: "first" | "last", label: string, auto: string) =>
    `<div class="settings-form-group"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="text" value="${esc(draft[name])}" autocomplete="${auto}" data-settings-name="${name}" data-kind="name"${off}></div>`;
  const save = `<button type="submit" class="settings-btn is-primary is-form"${saving || !nameChanged(view) ? " disabled" : ""} data-settings-save-profile>${busyLabelHtml("Save changes", "Saving…", saving)}</button>`;
  return `<form class="settings-group settings-profile-form" aria-labelledby="settings-profile-heading" data-settings-profile-form novalidate>
      <h3 class="settings-group-title" id="settings-profile-heading">Profile</h3>
      <div class="settings-form-row">${field("settings-first-name", "first", "First name", "given-name")}${field("settings-last-name", "last", "Last name", "family-name")}</div>
      <div class="settings-form-group"><label for="settings-email">Email</label><input id="settings-email" data-kind="name" type="email" value="${esc(view.email ?? "")}" autocomplete="email" disabled><div class="settings-field-hint">You can't change your email.</div></div>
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
 * Account: Your data (on the hosted Plot), Sign out, then Delete account
 * last, away from the everyday ones, as Survey's. Signed in to an account
 * Plot can reach, Your data is Survey's Download my data (the whole account,
 * and the jobs this browser keeps); signed out, or where Plot can't reach the
 * account, it stays the file of the jobs this browser keeps. Delete account is
 * on the hosted Plot only (as Your data), for a signed-in account Plot can reach.
 */
function accountHtml(view: AccountView): string {
  const hosted = typeof document !== "undefined" && document.documentElement?.dataset.plotHosted !== undefined;
  const rows: string[] = [];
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

/** Privacy, with Crash reports under it (KAL-1088). A Plot that sends nothing has only the crash notes it keeps here. */
const privacyPaneHtml = (): string => (sendsNothing() ? "" : privacyHtml()) + crashReportsHtml();

/** True while `id` is on screen. */
const showing = (id: string): boolean => shownSection === id && openWindowKey() === SETTINGS_WINDOW;

const PANES: Readonly<Record<string, () => string>> = {
  general: () => generalHtml(),
  // These two are drawn only while they are looked at: one holds the way back from the accounts page, the other every job here.
  security: () => (showing("security") ? securityHtml() : ""),
  annotations: annotationsHtml,
  "connected-services": connectedHtml,
  sync: () => (showing("sync") ? syncHtml() : ""),
  company: companyHtml,
  privacy: privacyPaneHtml,
};

function tabsHtml(): string {
  return settingsSections()
    .map((one) => {
      const on = one.id === shownSection;
      return `<button type="button" class="settings-rail__item" role="tab" id="settings-tab-${one.id}" aria-controls="settings-pane-${one.id}" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-settings-tab="${one.id}">${icon(one.icon as IconName)}<span>${esc(one.label)}</span></button>`;
    })
    .join("");
}

/** Painted with the rail, hidden until opened, so it shows who is signed in now. */
export function settingsWindowHtml(): string {
  shownSection = settingsSectionAsked(shownSection, settingsSections());
  // Every pane is painted, so Company can come and go with its row in the list alone.
  const panes = Object.entries(PANES)
    .map(([id, html]) => `<section class="settings-pane" role="tabpanel" id="settings-pane-${id}" aria-labelledby="settings-tab-${id}" data-settings-pane="${id}" ${id === shownSection ? "" : "hidden"}>${html()}</section>`)
    .join("");
  // The build now stands in the account menu's footer, as Survey's (P4); kept here only for scripts, out of sight.
  const build = `<code class="settings-build" data-plot-build-id hidden>${esc(plotBuild())}</code>`;
  const body = `<div class="settings-win" data-settings-window><div class="settings-rail" role="tablist" aria-orientation="vertical" aria-label="Settings sections">${tabsHtml()}</div><div class="settings-panes">${panes}</div>${build}</div>`;
  return railWindowHtml(SETTINGS_WINDOW, "Settings", body, { suite: true });
}

export function openSettings(section?: string): void {
  const asked = settingsSectionAsked(section ?? shownSection, settingsSections());
  shownSection = asked;
  // Survey opens Settings fresh each time: not editing, no note left from before.
  if ((editingProfile || note) && !deleting) {
    closeProfileForm();
    note = null;
    refreshGeneral();
  }
  leaveCompanySection();
  leaveSecurity();
  leaveSync();
  installRailMore();
  openRailWindow(SETTINGS_WINDOW);
  show(asked, false);
}

/** The profile form shuts. */
function closeProfileForm(): void {
  editingProfile = false;
  saving = false;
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

/** After any paint: the passwords go back in their boxes, and Connected services, filled once shown, fills again. */
export function restoreSettingsForm(): void {
  afterSecurityPaint();
  if (showing("connected-services") && !document.querySelector("[data-connected-rows] > *")) fillShownConnected();
}

/** The company was read or changed: its row in the list comes or goes, and its pane is drawn again. */
function refreshCompany(): void {
  if (typeof document === "undefined") return;
  if (shownSection === "company" && !companyShown()) show("general", false);
  document.querySelectorAll<HTMLElement>("[data-settings-window] .settings-rail").forEach((nav) => {
    const listed = [...nav.children].map((tab) => (tab as HTMLElement).dataset.settingsTab).join();
    if (listed !== settingsSections().map((one) => one.id).join()) nav.innerHTML = tabsHtml();
  });
  refreshPane("company");
}

function fillShownConnected(): void {
  const pane = typeof document === "undefined" ? null : document.querySelector<HTMLElement>('[data-settings-pane="connected-services"]');
  if (pane && fillConnected) fillConnected(pane);
}

/** Paint General again in place (Edit profile, Cancel, a save). */
function refreshGeneral(focus?: string): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll<HTMLElement>('[data-settings-pane="general"]').forEach((pane) => {
    pane.innerHTML = generalHtml();
  });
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
  return !saving && nameChanged(accountView());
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

/** Save changes: the shared account keeps the name; the note says how it went. */
export async function saveEditProfile(): Promise<void> {
  if (saving || !saveName || !nameChanged(accountView())) return;
  saving = true;
  note = null;
  refreshGeneral();
  let answer: { problem: string } | { message: string };
  try {
    answer = await saveName(draft.first, draft.last);
  } catch (error) {
    answer = { problem: failureWords("Plot couldn’t save your name. Try again.", error) };
  }
  saving = false;
  if ("problem" in answer) return refuse(answer.problem, "#settings-first-name");
  closeProfileForm();
  note = { kind: "message", words: answer.message };
  refreshGeneral('[data-settings-act="edit-profile"]');
  scrollToNote();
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

const SYNC_LOOK_MS = 3000;
let syncTimer: ReturnType<typeof setInterval> | undefined;

/** Sync on screen looks again every few seconds: a save goes up, or a job comes in, behind this window. */
function watchSync(): void {
  clearInterval(syncTimer);
  lookAtSync(true);
  syncTimer = setInterval(() => (showing("sync") ? lookAtSync() : clearInterval(syncTimer)), SYNC_LOOK_MS);
}

/** Show one section, in place. */
function show(asked: string, focus: boolean): void {
  const id = settingsSectionAsked(asked, settingsSections());
  const left = shownSection;
  shownSection = id;
  if (left === "company" && id !== "company") {
    leaveCompanySection();
    refreshCompany();
  }
  // Snapping, the minimap and the crash list change outside this window: read them again as they come on screen.
  if (id === "annotations" || id === "privacy") refreshPane(id);
  document.querySelectorAll<HTMLElement>("[data-settings-tab]").forEach((tab) => {
    const on = tab.dataset.settingsTab === id;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  });
  document.querySelectorAll<HTMLElement>("[data-settings-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.settingsPane !== id;
  });
  if (id === "security") {
    refreshPane(id);
    afterSecurityPaint();
    void readSecurity();
  }
  if (id === "connected-services") fillShownConnected();
  if (id === "sync") watchSync();
  if (id === "company") openCompany();
}

/** Once: the section list (click, Up, Down, Home, End), the switches and choices, Edit profile and the buttons. */
export function installSettingsWindow(actions: SettingsActions): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotSettingsWindow) return;
  marks.__plotSettingsWindow = true;
  fillConnected = actions.connected;
  saveName = actions.saveName;
  removeAccount = actions.deleteAccount;
  exportData = actions.downloadMyData;
  const run: Record<string, () => void> = { "sign-in": actions.signIn, "sign-out": actions.signOut, shortcuts: actions.shortcuts, "tool-sets": actions.toolSets };
  // These stay in the window: the form opens, closes or saves in place.
  const inPlace: Record<string, () => void> = { "edit-profile": () => startEditProfile(), "cancel-profile": () => cancelEditProfile(), "delete-account": () => void deleteAccountFlow(), "download-my-data": () => void downloadMyDataFlow(),
    ...securityActs,
    "security-companies": () => show("connected-services", true),
    "copy-crashes": () => void copyCrashes(() => refreshPane("privacy")),
    "clear-crashes": () => clearCrashes(() => refreshPane("privacy")),
  };
  installCompany(refreshCompany);
  installSecurity(actions, () => refreshPane("security"));
  installSync(actions.sync, () => refreshPane("sync"));
  // Back from the accounts page, which the desktop app opens beside it.
  globalThis.window?.addEventListener("focus", () => { if (showing("security")) void readSecurity(); });
  onCrashRecorded(() => refreshPane("privacy"));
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
    if (syncActs[act]) return syncActs[act](from);
    if (inPlace[act]) return inPlace[act]();
    // Each of these opens something else: the window gets out of its way first.
    closeRailLayers();
    run[act]?.();
  });
  // Typing keeps the draft (a repaint draws it again) and wakes Save changes once the name differs.
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLInputElement && event.target.closest("[data-settings-profile-form]") ? event.target : null;
    if (!field) return;
    const { settingsName } = field.dataset;
    if (!settingsName) return;
    const ready = typeProfileName(settingsName as "first" | "last", field.value);
    const save = field.form?.querySelector<HTMLButtonElement>("[data-settings-save-profile]");
    if (save) save.disabled = !ready;
  });
  document.addEventListener("submit", (event) => {
    if (!(event.target instanceof HTMLFormElement) || !event.target.matches("[data-settings-profile-form]")) return;
    event.preventDefault();
    void saveEditProfile();
  });
  document.addEventListener("keydown", (event) => {
    const tab = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-settings-tab]") : null;
    if (!tab) return;
    const to = settingsSectionByKey(event.key, tab.dataset.settingsTab ?? "", settingsSections());
    if (!to) return;
    event.preventDefault();
    event.stopPropagation();
    show(to, true);
  });
}
