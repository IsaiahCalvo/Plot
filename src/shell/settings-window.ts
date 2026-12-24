import { appearanceChoicesHtml } from "./appearance.ts";
import { plotBuild } from "./build-id.ts";
import { accountView, type AccountView } from "./head-menus.ts";
import { type IconName } from "./icons.ts";
import { closeRailLayers, installRailMore, openRailWindow, railWindowHtml } from "./rail-more.ts";
import { minimapOn, toggleMinimap } from "../sheet/minimap.ts";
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
import { ACCOUNT_EXPORT_FAILED, YOUR_DATA_ROW, accountExportDoneText, exportButtonLabel, type ExportProgress } from "../suite/account-export.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * Settings (docs/suite/SUITE-RULES.md "Settings"): the same sections, in the
 * same order, as Survey's and Walkthru's. General first, laid out as Survey's
 * General (KAL-907): Profile (First name, Last name, Email, with Edit profile),
 * Display (Appearance), then Account (Your data, Sign out, Delete account); then Plot's own
 * drawing settings in the same rows. Plot has no plan or
 * billing, so it has no Subscription section: a section Plot does not need is
 * left out, not left empty.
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
let note: { readonly kind: "error" | "message"; readonly words: string } | null = null;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The sections down the left, in the suite's order. */
export function settingsSections(): SettingsSection[] {
  return [
    { id: "general", label: "General", icon: "settings" },
    { id: "drawing", label: "Drawing", icon: "pen" },
    { id: "connected", label: "Connected services", icon: "link" },
  ];
}

function group(title: string, body: string, id = ""): string {
  return `<div class="settings-group"${id ? ` aria-labelledby="${id}"` : ""}><h3 class="settings-group-title"${id ? ` id="${id}"` : ""}>${esc(title)}</h3>${body}</div>`;
}

/**
 * One setting, Survey's row (AccountSettings .account-pref-row): its name and
 * a short hint on the left, the control on the right. `action` lines the
 * button up with the words' middle, as Survey's account rows do.
 */
function row(name: string, value: string, hint = "", options: { action?: boolean; nameId?: string; extra?: string; attrs?: string } = {}): string {
  const kind = `settings-row${options.action ? " settings-action-row" : ""}${options.extra ? ` ${options.extra}` : ""}`;
  const id = options.nameId ? ` id="${options.nameId}"` : "";
  return `<div class="${kind}"${options.attrs ? ` ${options.attrs}` : ""}><div class="settings-row-words"><span class="settings-row-name"${id}>${esc(name)}</span>${hint ? `<span class="settings-row-hint">${esc(hint)}</span>` : ""}</div>${value ? `<div class="settings-row-value">${value}</div>` : ""}</div>`;
}

/** Survey's small (28px) outlined Settings button. */
function button(words: string, attrs: string, kind = ""): string {
  return `<button type="button" class="settings-btn${kind ? ` ${kind}` : ""}" ${attrs}>${esc(words)}</button>`;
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
  const save = `<button type="submit" class="settings-btn is-primary is-form"${saving || !nameChanged(view) ? " disabled" : ""} data-settings-save-profile>${saving ? "Saving…" : "Save changes"}</button>`;
  return `<form class="settings-group settings-profile-form" aria-labelledby="settings-profile-heading" data-settings-profile-form novalidate>
      <h3 class="settings-group-title" id="settings-profile-heading">Profile</h3>
      <div class="settings-form-row">${field("settings-first-name", "first", "First name", "given-name")}${field("settings-last-name", "last", "Last name", "family-name")}</div>
      <div class="settings-form-group"><label for="settings-email">Email</label><input id="settings-email" data-kind="name" type="email" value="${esc(view.email ?? "")}" autocomplete="email" disabled><div class="settings-field-hint">You can't change your email.</div></div>
      <div class="settings-btn-group">${save}<button type="button" class="settings-btn is-form" data-settings-act="cancel-profile"${off}>Cancel</button></div>
    </form>`;
}

function noteHtml(): string {
  if (!note) return "";
  return `<div class="settings-note is-${note.kind}" role="${note.kind === "error" ? "alert" : "status"}">${esc(note.words)}</div>`;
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

/** Survey's Your data row: the whole account and this browser's jobs as one ZIP file. */
function yourDataHtml(): string {
  const off = exporting !== null || deleting ? " disabled" : "";
  return row(YOUR_DATA_ROW.title, button(exportButtonLabel(exporting), `data-settings-act="download-my-data"${off}`), placeWords(YOUR_DATA_ROW.hint), { action: true, attrs: 'data-pref-row="your-data"' });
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
  if (editingProfile) return noteHtml() + profileFormHtml(view);
  return [noteHtml(), profileHtml(view), displayHtml(), accountHtml(view)].join("");
}

function minimapHtml(): string {
  const on = minimapOn();
  const choice = (value: "on" | "off", label: string) => `<button type="button" class="p-seg-btn" data-settings-minimap="${value}" aria-pressed="${(value === "on") === on}">${label}</button>`;
  return `<div class="p-seg settings-seg" role="group" aria-label="Minimap">${choice("on", "Show")}${choice("off", "Hide")}</div>`;
}

/** Drawing: Plot's own tool settings, in Survey's rows (the Annotations tab's pattern). */
export function drawingHtml(): string {
  return group(
    "Tools",
    [
      row("Minimap", minimapHtml(), "A small map of the whole Page."),
      row("Tool sets", button("Open", 'data-settings-act="tool-sets"'), "Your saved colors and line weights for each tool.", { action: true }),
      row("Keyboard shortcuts", button("Open", 'data-settings-act="shortcuts"'), "Every key Plot knows.", { action: true }),
    ].join(""),
  );
}

/** Connected services: the accounts linked to your Kal Voe account, filled once shown. */
export function connectedHtml(): string {
  return group("Connected services", `<p class="settings-row-hint">The accounts linked to your Kal Voe account.</p><p class="settings-account-error" role="status" data-connected-status></p><div data-connected-rows></div>`);
}

function paneHtml(id: string): string {
  return id === "general" ? generalHtml() : id === "connected" ? connectedHtml() : drawingHtml();
}

/** Painted with the rail, hidden until opened, so it shows who is signed in now. */
export function settingsWindowHtml(): string {
  const sections = settingsSections();
  if (!sections.some((one) => one.id === shownSection)) shownSection = "general";
  const tabs = sections
    .map((one) => {
      const on = one.id === shownSection;
      // Survey's tab list: words only, no icons (KAL-907 round 5, P6).
      return `<button type="button" class="settings-tab" role="tab" id="settings-tab-${one.id}" aria-controls="settings-pane-${one.id}" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-settings-tab="${one.id}"><span>${esc(one.label)}</span></button>`;
    })
    .join("");
  const panes = sections
    .map((one) => `<section class="settings-pane" role="tabpanel" id="settings-pane-${one.id}" aria-labelledby="settings-tab-${one.id}" data-settings-pane="${one.id}" ${one.id === shownSection ? "" : "hidden"}>${paneHtml(one.id)}</section>`)
    .join("");
  // The build now stands in the account menu's footer, as Survey's (P4); kept here only for scripts, out of sight.
  const build = `<code class="settings-build" data-plot-build-id hidden>${esc(plotBuild())}</code>`;
  const body = `<div class="settings-win" data-settings-window><div class="settings-side"><div class="settings-nav" role="tablist" aria-orientation="vertical" aria-label="Settings sections">${tabs}</div>${build}</div><div class="settings-panes">${panes}</div></div>`;
  return railWindowHtml(SETTINGS_WINDOW, "Settings", body, { suite: true });
}

export function openSettings(section?: string): void {
  if (section) shownSection = section;
  // Survey opens Settings fresh each time: not editing, no note left from before.
  if ((editingProfile || note) && !deleting) {
    editingProfile = false;
    saving = false;
    note = null;
    refreshGeneral();
  }
  installRailMore();
  openRailWindow(SETTINGS_WINDOW);
  if (section) show(section, false);
  else if (shownSection === "connected") fillShownConnected();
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
  });
  if (focus) document.querySelector<HTMLElement>(`[data-settings-pane="general"] ${focus}`)?.focus();
}

/** Edit profile: the form, filled with the saved name. */
export function startEditProfile(view: AccountView = accountView()): void {
  draft = { first: view.firstName ?? "", last: view.lastName ?? "" };
  editingProfile = Boolean(view.email);
  saving = false;
  note = null;
  refreshGeneral("#settings-first-name");
}

/** Cancel: back to the saved name, nothing kept. */
export function cancelEditProfile(): void {
  editingProfile = false;
  saving = false;
  note = null;
  refreshGeneral('[data-settings-act="edit-profile"]');
}

/** What is typed in First name or Last name; true once Save changes can be pressed (the name differs). */
export function typeProfileName(which: "first" | "last", value: string): boolean {
  draft = { ...draft, [which]: value };
  return !saving && nameChanged(accountView());
}

/** Save changes: the shared account keeps the name; the note says how it went. */
export async function saveEditProfile(): Promise<void> {
  if (saving || !saveName) return;
  const view = accountView();
  if (!nameChanged(view)) return;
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
  if ("problem" in answer) {
    note = { kind: "error", words: answer.problem };
    refreshGeneral("#settings-first-name");
    return;
  }
  editingProfile = false;
  note = { kind: "message", words: answer.message };
  refreshGeneral('[data-settings-act="edit-profile"]');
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
  shownSection = id;
  document.querySelectorAll<HTMLElement>("[data-settings-tab]").forEach((tab) => {
    const on = tab.dataset.settingsTab === id;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  });
  document.querySelectorAll<HTMLElement>("[data-settings-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.settingsPane !== id;
  });
  if (id === "connected") fillShownConnected();
}

/** Once: the section list (click, Up, Down, Home, End), the minimap choice, Edit profile and the buttons. */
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
  const inPlace: Record<string, () => void> = { "edit-profile": () => startEditProfile(), "cancel-profile": () => cancelEditProfile(), "delete-account": () => void deleteAccountFlow(), "download-my-data": () => void downloadMyDataFlow() };
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-window] :is([data-settings-tab], [data-settings-minimap], [data-settings-act])") : null;
    if (!from) return;
    if (from.dataset.settingsTab) return show(from.dataset.settingsTab, false);
    if (from.dataset.settingsMinimap) {
      if ((from.dataset.settingsMinimap === "on") !== minimapOn()) toggleMinimap();
      document.querySelectorAll<HTMLElement>("[data-settings-minimap]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.settingsMinimap === "on") === minimapOn())));
      return;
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
    const which = field?.dataset.settingsName;
    if (!field || (which !== "first" && which !== "last")) return;
    const ready = typeProfileName(which, field.value);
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
    const ids = settingsSections().map((one) => one.id);
    const at = ids.indexOf(tab.dataset.settingsTab ?? "");
    const to = event.key === "ArrowDown" ? (at + 1) % ids.length : event.key === "ArrowUp" ? (at - 1 + ids.length) % ids.length : event.key === "Home" ? 0 : event.key === "End" ? ids.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    event.stopPropagation();
    show(ids[to]!, true);
  });
}
