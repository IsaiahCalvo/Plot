import { settingsEntries, settingsSectionAsked, settingsSections as suiteSections, type SettingsEntry, type SettingsSection } from "../vendor/survey-feel/home/settingsSections.js";
import { mountSettings, settingsIcon, type SettingsFrame, type SettingsWord } from "../vendor/survey-feel/home/settingsWindow.js";
import { accountView, type AccountView } from "./head-menus.ts";
import { isPhone, pushBackLayer } from "./home-phone.ts";
import { morphInner } from "./paint-slots.ts";
import { accountActs, accountHtml, accountValue, installAccount, leaveAccount, plotHosted, signedIn, type AccountActions } from "./settings-account.ts";
import { annotationsHtml, annotationValue, installAnnotations, pickAnnotationChoice, SAVED_TOOLS_WHERE, savedToolsHere, turnAnnotationSwitch } from "./settings-annotations.ts";
import { companyHtml, companyMissing, companyValue, installCompany, openCompany } from "./settings-company.ts";
import { connectedActs, connectedHtml, forgetConnected, installConnected, openConnected, type ConnectedActions } from "./settings-connected.ts";
import { generalHtml, generalValue, pickGeneral, turnGeneral } from "./settings-general.ts";
import { helpActs, helpHtml, installHelp, versionWords } from "./settings-help.ts";
import { forgetNotify, installNotify, notifyActs, notifyHtml, notifyValue, openNotify, turnNotify, type NotifyActions } from "./settings-notify.ts";
import { clearSettingsNote, closeSettings, drawSettings, failInSettings, provideSettingsFrame, settingsNote, settingsOn, settingValue } from "./settings-page.ts";
import { forgetPlan, installPlan, openPlan, planActs, planHtml } from "./settings-plan.ts";
import { installPrivacy, privacyActs, privacyHtml, sendsNothing, turnUsageStats, usageValue, type PrivacyActions } from "./settings-privacy.ts";
import { noteHtml } from "./settings-rows.ts";
import { afterSecurityPaint, installSecurity, openSecurity, readSecurity, securityActs, securityHtml, type SecurityActions } from "./settings-security.ts";
import { installSync, lookAtSync, syncActs, syncHtml, syncState, type SyncActions } from "./settings-sync.ts";
import type { AccountPlan } from "../suite/suite-account.ts";
import { SUITE_ICONS, type SuiteIconName } from "./suite-icons.ts";

/**
 * Settings (docs/suite/SUITE-RULES.md "Settings", KAL-1088): the same window, sections, names and search as Survey's
 * and Walkthru's, from the files all three share (vendor/survey-feel/home/settings*.js and settingsWindow.css). The
 * shared window draws the list, the search and the page's title; each section's rows are drawn here, by a file of
 * its own (settings-<section>.ts).
 *
 * It lies on the page beside the app, not in the app's own markup, so a repaint behind it touches nothing in it.
 * modal-trap.ts keeps the keyboard in it, and the browser's Back takes one step back in it on a phone.
 */
export type SettingsActions = SecurityActions & AccountActions & PrivacyActions & NotifyActions & {
  signIn: () => void;
  signOut: () => void;
  shortcuts: () => void;
  toolSets: () => void;
  jobOpen?: () => boolean;
  sync?: SyncActions;
  connected?: ConnectedActions;
  readPlan?: () => Promise<AccountPlan>;
};

const PAGES: Readonly<Record<string, () => string>> = {
  account: () => accountHtml(),
  security: () => securityHtml(),
  notifications: notifyHtml,
  plan: planHtml,
  general: generalHtml,
  annotations: annotationsHtml,
  "connected-services": connectedHtml,
  sync: syncHtml,
  company: companyHtml,
  privacy: privacyHtml,
  help: helpHtml,
};

export function settingsSections(view: AccountView = accountView()): SettingsSection[] {
  return suiteSections("plot", { signedIn: signedIn(view) });
}

/** Settings that Plot draws no row for just now, so the search never leads to nothing. */
export function missingSettings(view: AccountView = accountView()): string[] {
  const inside = signedIn(view);
  return [
    // No server looks after the account on a local copy.
    ...(plotHosted() ? [] : ["delete-account", "download-data"]),
    // A local copy sends nothing, so there is nothing to turn off.
    ...(sendsNothing() ? ["usage-stats"] : []),
    ...(inside ? companyMissing() : []),
  ];
}

export function plotSettingsEntries(view: AccountView = accountView()): SettingsEntry[] {
  const missing = new Set(missingSettings(view));
  const inside = signedIn(view);
  return settingsEntries("plot", { signedIn: inside, phone: isPhone() })
    // Saved tools open over a drawing: on Home the search says where they are instead.
    .map((one) => (one.id === "saved-tools" && !savedToolsHere() ? { ...one, kind: "elsewhere" as const, section: "", where: SAVED_TOOLS_WHERE } : one))
    .filter((one) => one.kind !== "setting" || !missing.has(one.id))
    // OneDrive and the workbooks are kept in this browser, so they need no account in Plot.
    .filter((one) => !one.locked || view.available);
}

/** One section's rows, with the note on top. */
export function settingsPageHtml(section: string): string {
  return noteHtml(settingsNote()) + (PAGES[section]?.() ?? "");
}

export function valueOf(id: string): string {
  return settingValue(id) || accountValue(id) || generalValue(id) || annotationValue(id) || notifyValue(id) || companyValue(id)
    || (id === "usage-stats" ? usageValue() : id === "version" ? versionWords() : "");
}

function stateOf(section: string): SettingsWord {
  if (section === "general") return generalValue("appearance");
  if (section === "plan") return settingValue("plan-current");
  return section === "sync" ? syncState() : "";
}

let actions: SettingsActions | null = null;
let open: { readonly scrim: HTMLElement; readonly window: SettingsFrame; shut: () => void } | null = null;
let shown = "account";
let drawnFor = "";

/** The section on screen, in place: what is still there keeps its node, so the focus, the caret and a found row's light stay. */
function paint(): void {
  if (!open) return;
  const { page } = open.window;
  const found = page.querySelector<HTMLElement>(".is-found");
  // The security check is drawn by its own maker, into a box of ours.
  const check = page.querySelector<HTMLElement>("[data-suite-captcha]");
  const kept = check ? [...check.childNodes] : [];
  page.dataset.settingsPane = shown;
  morphInner(page, settingsPageHtml(shown));
  if (check?.isConnected) check.replaceChildren(...kept);
  if (found?.isConnected) {
    found.classList.add("is-found");
    found.tabIndex = -1;
  }
  if (shown === "security") afterSecurityPaint();
  // Which of Company's settings there are is known once it is read.
  if (shown === "company") open.window.update({ entries: plotSettingsEntries() });
}

const SYNC_LOOK_MS = 3000;
let syncTimer: ReturnType<typeof setInterval> | undefined;

function onSection(id: string): void {
  clearInterval(syncTimer);
  clearSettingsNote();
  const other = id !== shown;
  shown = id;
  if (other) leaveAccount();
  paint();
  if (id === "security") openSecurity();
  else if (id === "plan") void openPlan();
  else if (id === "notifications") void openNotify();
  else if (id === "connected-services") openConnected();
  else if (id === "company") openCompany(accountView().userId ?? null);
  else if (id === "sync") {
    // A save goes up, or a job comes in, behind this window.
    lookAtSync(true);
    syncTimer = setInterval(() => (settingsOn("sync") ? lookAtSync() : clearInterval(syncTimer)), SYNC_LOOK_MS);
  }
}

const SUITE: Readonly<Record<string, SuiteIconName>> = { close: "x", chevronLeft: "chevLeft", chevronRight: "chevRight" };
const draw = (name: string, size: number): SVGElement => settingsIcon(SUITE_ICONS[SUITE[name] ?? (name as SuiteIconName)], size);

/** A question, or the color card, lies over Settings and takes its own keys. */
const covered = (): boolean => document.querySelector("[data-home-dialog-scrim]:not(.is-leaving), dialog[open]") !== null;

/** Open Settings, on a section and a setting in it when asked. */
export function openSettings(section?: string, setting = ""): void {
  if (typeof document === "undefined") return;
  if (open) {
    if (section) open.window.show(settingsSectionAsked(section, settingsSections()), setting);
    return;
  }
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const sections = settingsSections();
  shown = settingsSectionAsked(section ?? shown, sections);
  clearSettingsNote();
  leaveAccount();
  const scrim = document.createElement("div");
  scrim.className = "kvset-scrim settings-scrim";
  scrim.innerHTML = '<div class="kvset-dialog settings-dialog" role="dialog" aria-modal="true" aria-label="Settings" tabindex="-1" data-settings-window><div></div></div>';
  const dialog = scrim.firstElementChild as HTMLElement;
  const app = document.querySelector<HTMLElement>("#app");
  const wasInert = app?.inert ?? false;
  const window = mountSettings(dialog.firstElementChild as HTMLElement, {
    app: "plot",
    sections,
    entries: plotSettingsEntries(),
    icon: draw,
    shown,
    asked: Boolean(section),
    onSection,
    onClose: closeSettings,
    value: valueOf,
    state: stateOf,
    signIn: () => {
      closeSettings();
      actions?.signIn();
    },
  });
  let unback = (): void => {};
  /** One step back: out of a page on a phone, out of the search, then shut. */
  const stepBack = (): boolean => {
    if (window.back() || window.escape()) return true;
    closeSettings();
    return false;
  };
  const pushBack = (): void => {
    unback = pushBackLayer(() => {
      if (stepBack()) pushBack();
    });
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented || covered()) return;
    event.preventDefault();
    event.stopPropagation();
    stepBack();
  };
  const shut = (): void => {
    open = null;
    provideSettingsFrame(null);
    clearInterval(syncTimer);
    document.removeEventListener("keydown", onKey);
    unback();
    if (app) app.inert = wasInert;
    dialog.removeAttribute("aria-modal");
    dialog.setAttribute("role", "presentation");
    scrim.inert = true;
    scrim.classList.add("is-leaving");
    let gone = false;
    const done = (): void => {
      if (gone) return;
      gone = true;
      window.destroy();
      scrim.remove();
    };
    dialog.addEventListener("animationend", (event) => { if (event.target === dialog) done(); });
    setTimeout(done, 300);
    if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
  };
  open = { scrim, window, shut };
  drawnFor = accountKey();
  provideSettingsFrame({
    section: () => (open ? shown : null),
    paint,
    go: (id, one) => window.show(settingsSectionAsked(id, settingsSections()), one),
    close: () => open?.shut(),
    refresh: () => window.refresh(),
  });
  // A press that starts and ends on the dim shuts it, not one that ends there from a drag.
  let down = false;
  scrim.addEventListener("pointerdown", (event) => { down = event.target === scrim; });
  scrim.addEventListener("click", (event) => { if (event.target === scrim && down) closeSettings(); });
  document.body.append(scrim);
  if (app) app.inert = true;
  document.addEventListener("keydown", onKey);
  pushBack();
  if (section) window.show(shown, setting);
  else onSection(shown);
  window.focus();
}

const accountKey = (): string => {
  const view = accountView();
  return `${view.userId ?? view.email ?? ""}:${view.available}`;
};

/** The account, or something the app holds, changed behind this window: draw what is on screen again. */
export function refreshSettings(): void {
  if (!open) return;
  const key = accountKey();
  if (key !== drawnFor) {
    // Somebody signed in, or out: nothing read before is theirs.
    drawnFor = key;
    forgetConnected();
    forgetPlan();
    forgetNotify();
    open.window.update({ sections: settingsSections(), entries: plotSettingsEntries() });
    onSection(shown);
    return;
  }
  // Sync looks by itself, and a form that is open keeps what is typed in it.
  if (shown !== "sync") drawSettings();
  open.window.refresh();
}

/** Settings at Connected services, with what went wrong on Microsoft's page on top. */
export function openConnectedServices(problem = ""): void {
  openSettings("connected-services");
  if (problem) failInSettings(problem);
}

/** Once: the switches, choices and buttons of every section. */
export function installSettingsWindow(next: SettingsActions): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotSettingsWindow) return;
  marks.__plotSettingsWindow = true;
  actions = next;
  installAccount(next);
  installSecurity(next);
  installNotify(next);
  installPlan(next.readPlan);
  installAnnotations(next.jobOpen);
  installConnected(next.connected);
  installSync(next.sync);
  installCompany();
  installPrivacy(next);
  installHelp();
  // Back from the accounts page, which the desktop app opens beside it.
  globalThis.window?.addEventListener("focus", () => { if (settingsOn("security")) void readSecurity(); });
  // These open something else: the window gets out of its way first.
  const leaves: Readonly<Record<string, () => void>> = { "sign-in": next.signIn, "sign-out": next.signOut, shortcuts: next.shortcuts, "tool-sets": next.toolSets };
  const inPlace: Readonly<Record<string, (from: HTMLElement) => void>> = { ...accountActs, ...securityActs, ...planActs, ...connectedActs, ...syncActs, ...privacyActs, ...notifyActs, ...helpActs };
  const turn = (id: string): void => {
    if (turnNotify(id)) return;
    if (id === "usage-stats") turnUsageStats();
    else if (!turnAnnotationSwitch(id)) turnGeneral(id);
    drawSettings();
    open?.window.refresh();
  };
  const choose = (id: string, value: string): void => {
    if (!pickGeneral(id, value)) pickAnnotationChoice(id, value);
    drawSettings();
    open?.window.refresh();
  };
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-open-settings]")) return openSettings();
    const from = target?.closest<HTMLButtonElement>("[data-settings-window] :is([data-settings-switch], [data-settings-choice], [data-settings-act])");
    if (!from || from.disabled) return;
    const { settingsSwitch, settingsChoice, settingsAct = "", value = "" } = from.dataset;
    if (settingsSwitch) return turn(settingsSwitch);
    if (settingsChoice) return choose(settingsChoice, value);
    if (inPlace[settingsAct]) return inPlace[settingsAct](from);
    closeSettings();
    leaves[settingsAct]?.();
  });
  // The arrows walk a row of choices, as in any radio group.
  document.addEventListener("keydown", (event) => {
    const at = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-window] .kvset-seg [role=radio]") : null;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!at || !step) return;
    event.preventDefault();
    const all = [...at.parentElement!.querySelectorAll<HTMLButtonElement>("[role=radio]")];
    const to = all[(all.indexOf(at as HTMLButtonElement) + step + all.length) % all.length]!;
    to.focus();
    to.click();
  });
}
