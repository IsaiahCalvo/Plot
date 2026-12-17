import { appearanceChoicesHtml } from "./appearance.ts";
import { plotBuild } from "./build-id.ts";
import { accountView, avatarLetter, type AccountView } from "./head-menus.ts";
import { icon, type IconName } from "./icons.ts";
import { closeRailLayers, installRailMore, openRailWindow, railWindowHtml } from "./rail-more.ts";
import { minimapOn, toggleMinimap } from "../sheet/minimap.ts";

/**
 * Settings (docs/suite/SUITE-RULES.md "Settings"): the same sections, in the
 * same order, as Survey's and Walkthru's. General first (Profile, Appearance,
 * then the account), then Plot's own drawing settings. Plot has no plan or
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
};

let fillConnected: ((pane: HTMLElement) => void) | undefined;

let shownSection = "general";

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
  return `<div class="settings-group"><h3 class="settings-group-title"${id ? ` id="${id}"` : ""}>${esc(title)}</h3>${body}</div>`;
}

function row(name: string, value: string, hint = ""): string {
  return `<div class="settings-row"><div class="settings-row-words"><span class="settings-row-name">${esc(name)}</span>${hint ? `<span class="settings-row-hint">${esc(hint)}</span>` : ""}</div><div class="settings-row-value">${value}</div></div>`;
}

function profileHtml(view: AccountView): string {
  if (view.email) {
    const face = `<span class="settings-avatar" aria-hidden="true"><span class="head-avatar-letter">${esc(avatarLetter(view.email))}</span></span>`;
    return `<div class="settings-profile">${face}<div class="settings-row-words"><span class="settings-row-name settings-email">${esc(view.email)}</span><span class="settings-row-hint">Signed in with your Survey account</span></div></div>`;
  }
  const button = view.available ? `<button type="button" class="p-btn" data-settings-act="sign-in">Sign in</button>` : "";
  return row("Not signed in", button, view.available ? "Sign in with your Survey account to share Projects." : "");
}

/** General: Profile, Appearance (Light, Dark, Match system, as Survey and Walkthru), then the account itself (Sign out, when signed in). */
export function generalHtml(view: AccountView = accountView()): string {
  const account = view.email
    ? group("Account", row("Sign out of Plot", `<button type="button" class="p-btn" data-settings-act="sign-out">Sign out</button>`, "Your Project files stay on this computer."))
    : "";
  const hosted = typeof document !== "undefined" && document.documentElement?.dataset.plotHosted !== undefined;
  const downloads = hosted ? group("Browser jobs",
    `<button type="button" class="p-btn" data-download-browser-jobs>${icon("fileDown", 14)}Download my jobs as a file</button>
    <div class="settings-row-hint" role="status" data-download-browser-jobs-status></div>`) : "";
  return [
    group("Profile", profileHtml(view)),
    group("Appearance", `<p class="settings-row-hint">Saved on this device.</p>${appearanceChoicesHtml(undefined, "settings-appearance")}`, "settings-appearance"),
    account,
    downloads,
  ].join("");
}

function minimapHtml(): string {
  const on = minimapOn();
  const choice = (value: "on" | "off", label: string) => `<button type="button" class="p-seg-btn" data-settings-minimap="${value}" aria-pressed="${(value === "on") === on}">${label}</button>`;
  return `<div class="p-seg settings-seg" role="group" aria-label="Minimap">${choice("on", "Show")}${choice("off", "Hide")}</div>`;
}

/** Drawing: Plot's own tool settings. */
export function drawingHtml(): string {
  return group(
    "Tools",
    [
      row("Minimap", minimapHtml(), "A small map of the whole Page."),
      row("Tool sets", `<button type="button" class="p-btn" data-settings-act="tool-sets">Open</button>`, "Your saved colors and line weights for each tool."),
      row("Keyboard shortcuts", `<button type="button" class="p-btn" data-settings-act="shortcuts">Open</button>`, "Every key Plot knows."),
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
  installRailMore();
  openRailWindow(SETTINGS_WINDOW);
  if (section) show(section, false);
  else if (shownSection === "connected") fillShownConnected();
}

function fillShownConnected(): void {
  const pane = typeof document === "undefined" ? null : document.querySelector<HTMLElement>('[data-settings-pane="connected"]');
  if (pane && fillConnected) fillConnected(pane);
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

/** Once: the section list (click, Up, Down, Home, End), the minimap choice and the buttons. */
export function installSettingsWindow(actions: SettingsActions): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotSettingsWindow) return;
  marks.__plotSettingsWindow = true;
  fillConnected = actions.connected;
  const run: Record<string, () => void> = { "sign-in": actions.signIn, "sign-out": actions.signOut, shortcuts: actions.shortcuts, "tool-sets": actions.toolSets };
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-window] :is([data-settings-tab], [data-settings-minimap], [data-settings-act])") : null;
    if (!from) return;
    if (from.dataset.settingsTab) return show(from.dataset.settingsTab, false);
    if (from.dataset.settingsMinimap) {
      if ((from.dataset.settingsMinimap === "on") !== minimapOn()) toggleMinimap();
      document.querySelectorAll<HTMLElement>("[data-settings-minimap]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.settingsMinimap === "on") === minimapOn())));
      return;
    }
    // Each of these opens something else: the window gets out of its way first.
    closeRailLayers();
    run[from.dataset.settingsAct ?? ""]?.();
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
