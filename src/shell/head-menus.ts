import { saveMicrosoftLabel } from "./onedrive-modal.ts";
import { icon, type IconName } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * The right panel's header carries two menus, where Survey and Walkthru keep
 * them (docs/suite/SUITE-RULES.md "Where things sit"), and where Rayon keeps
 * them in this same header:
 *
 * - **Share**, left of Issue: share this job in a Survey Project, then every
 *   export below a rule, as Survey's one Share button lists them (Nightly
 *   `share-export-one`). File's Export… and the phone keep the format picker.
 * - **Your picture**, at the right end: Sign in or who is signed in, Settings,
 *   Sign out.
 *
 * Which menu is open lives here. A click shows or hides it in place, with no
 * repaint; a repaint draws it as it was, without a second pop-in.
 */

export type HeadMenu = "share" | "account";

/** Who is signed in, and whether Plot can reach Survey at all (the hosted demo can't). */
export type AccountView = {
  readonly available: boolean;
  readonly email: string | null;
  /** The account's name (Settings > General > Profile); empty or absent when not set. */
  readonly firstName?: string;
  readonly lastName?: string;
};

export type HeadItem = { readonly id: string; readonly label: string; readonly icon: IconName } | "rule";

export type HeadActions = {
  share: () => void;
  export: (format: ExportFormat) => void;
  canExportCad: () => boolean;
  signIn: () => void;
  connectedAccounts?: () => void;
  signOut: () => void;
  settings: () => void;
};

const SIGNED_OUT: AccountView = { available: false, email: null };
let source: () => AccountView = () => SIGNED_OUT;
let open: HeadMenu | null = null;
let spot = { top: 0, right: 0 };

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** main.ts names where the account comes from (suite-account.ts), so the shell needs no Survey code. */
export function setAccountSource(next: () => AccountView): void {
  source = next;
}

export function accountView(): AccountView {
  return source();
}

export function openHeadMenu(): HeadMenu | null {
  return open;
}

/** Share the open drawing in a Survey project. */
export function shareMenuItems(view: AccountView): HeadItem[] {
  const share: HeadItem[] = view.available
    ? [{ id: "share", label: view.email ? "Share in a Survey Project…" : "Sign in to share…", icon: view.email ? "users" : "logIn" }]
    : [];
  return share;
}

export function accountMenuItems(view: AccountView): HeadItem[] {
  if (view.email) return [{ id: "connected-accounts", label: "Connected Accounts…", icon: "user" }, { id: "settings", label: "Settings…", icon: "settings" }, "rule", { id: "sign-out", label: "Sign out", icon: "logOut" }];
  return [...(view.available ? [{ id: "sign-in", label: "Sign in…", icon: "logIn" } as const] : []), { id: "connected-accounts", label: "Connected Accounts…", icon: "user" }, { id: "settings", label: "Settings…", icon: "settings" }];
}

function itemsHtml(items: readonly HeadItem[]): string {
  return items
    .map((item) => (item === "rule" ? `<div class="menu-rule" role="separator"></div>` : `<button type="button" class="menu-item" role="menuitem" data-head-item="${item.id}">${icon(item.icon)}<span>${esc(item.label)}</span></button>`))
    .join("");
}

function popHtml(key: HeadMenu, label: string, inner: string): string {
  const shown = open === key;
  const place = `style="--hm-top:${spot.top}px;--hm-right:${spot.right}px"`;
  return `<div class="popover head-pop" id="head-menu-${key}" role="menu" aria-label="${esc(label)}" data-head-pop="${key}" ${place} ${shown ? "data-still" : "hidden"}>${inner}</div>`;
}

/** Share's menu: sharing first, then every export below a rule (Survey's one Share button). */
export function shareExportItems(view: AccountView): HeadItem[] {
  const share = shareMenuItems(view);
  const item = ([id, label, glyph]: (typeof exportItems)[number]): HeadItem =>
    ({ id: `export-${id}`, label: EXPORT_WORDS[id] ?? label, icon: glyph });
  return [...share, ...(share.length ? ["rule" as const] : []), ...sendItems.map(item), "rule", ...fileExportItems.map(item)];
}

/** The Share button and its menu: an icon-only 28px chrome button, Export inside it. */
export function headShareHtml(view: AccountView = accountView(), busy = false): string {
  const shown = open === "share";
  const items = itemsHtml(shareExportItems(view)).replaceAll('data-head-item="export-', `${busy ? "disabled " : ""}data-head-item="export-`);
  return `<div class="head-menu">
        <button type="button" class="icon-btn head-share" data-head-menu="share" aria-haspopup="menu" aria-expanded="${shown}" aria-controls="head-menu-share" aria-label="Share or export" ${tipAttrs("Share or export", null, "bottom")}>${icon("share")}</button>
        ${popHtml("share", "Share or export", items)}
      </div>`;
}

/** The first letter of the email, or nothing (the person glyph shows). */
export function avatarLetter(email: string | null): string {
  const first = (email ?? "").trim().charAt(0);
  return first ? first.toUpperCase() : "";
}

/** Your picture at the header's right end, and its menu. */
export function headAccountHtml(view: AccountView = accountView()): string {
  const shown = open === "account";
  const letter = avatarLetter(view.email);
  const tip = view.email ? `Signed in as ${view.email}` : "Account and Settings";
  const face = letter ? `<span class="head-avatar-letter" aria-hidden="true">${esc(letter)}</span>` : icon("person", 14);
  const head = view.email ? `<p class="popover-head head-email" title="${esc(view.email)}">${esc(view.email)}</p><div class="menu-rule" role="separator"></div>` : "";
  return `<div class="head-menu">
        <button type="button" class="head-avatar${letter ? " is-signed-in" : ""}" data-head-menu="account" aria-haspopup="menu" aria-expanded="${shown}" aria-controls="head-menu-account" aria-label="${esc(tip)}" ${tipAttrs(tip, null, "bottom")}>${face}</button>
        ${popHtml("account", "Account", head + itemsHtml(accountMenuItems(view)))}
      </div>`;
}

/** Opens under its button, its right edge on the button's, kept on screen. */
function placeUnder(button: HTMLElement): void {
  const box = button.getBoundingClientRect();
  spot = { top: Math.round(box.bottom + 5), right: Math.max(8, Math.round(window.innerWidth - box.right)) };
}

function sync(): void {
  document.querySelectorAll<HTMLElement>("[data-head-pop]").forEach((pop) => {
    const shown = pop.dataset.headPop === open;
    pop.style.setProperty("--hm-top", `${spot.top}px`);
    pop.style.setProperty("--hm-right", `${spot.right}px`);
    if (!shown) pop.removeAttribute("data-still");
    pop.hidden = !shown;
  });
  document.querySelectorAll<HTMLElement>("[data-head-menu]").forEach((button) => button.setAttribute("aria-expanded", String(button.dataset.headMenu === open)));
}

export function closeHeadMenu(): boolean {
  if (!open) return false;
  open = null;
  sync();
  return true;
}

let canCad: () => boolean = () => true;

function toggle(button: HTMLElement): void {
  const key = button.dataset.headMenu as HeadMenu;
  if (open === key) return void closeHeadMenu();
  placeUnder(button);
  open = key;
  // CAD needs an open drawing: asked as the menu opens, as the format picker asks.
  const cad = document.querySelector<HTMLButtonElement>('#head-menu-share [data-head-item="export-dxf"]');
  if (key === "share" && cad) {
    const off = !canCad();
    cad.disabled = off;
    if (off) cad.title = "Open a drawing to export CAD";
    else cad.removeAttribute("title");
  }
  sync();
}

/** Once: the buttons, the items, a click elsewhere, and Esc. */
export function installHeadMenus(actions: HeadActions): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotHeadMenus) return;
  marks.__plotHeadMenus = true;
  canCad = actions.canExportCad;
  const run: Record<string, () => void> = { share: actions.share, "sign-in": actions.signIn, "sign-out": actions.signOut, settings: actions.settings, "connected-accounts": () => actions.connectedAccounts?.() };
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    if (!from) return;
    const trigger = from.closest<HTMLElement>("[data-open-export]");
    if (trigger) {
      closeHeadMenu();
      openExportMenu(actions, trigger);
      return;
    }
    const button = from.closest<HTMLElement>("[data-head-menu]");
    if (button) return void toggle(button);
    const item = from.closest<HTMLElement>("[data-head-pop] [data-head-item]");
    if (item) {
      if (item instanceof HTMLButtonElement && item.disabled) return;
      closeHeadMenu();
      const id = item.dataset.headItem ?? "";
      if (id.startsWith("export-")) actions.export(id.slice("export-".length) as ExportFormat);
      else run[id]?.();
      return;
    }
    if (open && !from.closest("[data-head-pop]")) closeHeadMenu();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !open) return;
    const was = open;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeHeadMenu();
    document.querySelector<HTMLElement>(`[data-head-menu="${was}"]`)?.focus({ preventScroll: true });
  }, true);
}

const sendItems = [
  ["survey", "Send to Survey", "sendSurvey"],
  ["walkthru", "Send to Walkthru", "sendWalkthru"],
] as const;

const fileExportItems = [
  ["pdf", "PDF", "filePdf"],
  ["pptx", "PowerPoint (.pptx)", "presentation"],
  ["xlsx", "Excel Schedules (.xlsx)", "fileSpreadsheet"],
  ["vsdx", "Visio (.vsdx)", "workflow"],
  ["excel-sync", "Sync Excel workbook", "refresh"],
  ["dxf", "CAD (.dxf)", "fileCad"],
  ["microsoft", saveMicrosoftLabel, "cloudUpload"],
  ["google", "Save to Google Drive", "driveUpload"],
  ["kvjob", "Download Survey package (.kvjob)", "package"],
  ["backup", "Save backup", "backup"],
] as const satisfies readonly (readonly [string, string, IconName])[];

const exportItems = [...sendItems, ...fileExportItems] as const;

export type ExportFormat = (typeof exportItems)[number][0];

/** In Share's menu each export says what it does, as Survey's do ("Export PDF…"); the picker keeps the bare format. */
const EXPORT_WORDS: Partial<Record<ExportFormat, string>> = {
  pdf: "Export PDF",
  pptx: "Export PowerPoint (.pptx)",
  xlsx: "Export Excel Schedules (.xlsx)",
  vsdx: "Export Visio (.vsdx)",
  dxf: "Export CAD (.dxf)",
};

/**
 * File's Export… and the phone's Export: a Plot dialog like Settings, on the grey backdrop, so it fades and
 * grows in over --motion-dialog and fades out over --motion-dialog-exit (dialog-fade.ts) (#834). Its rows are
 * menu rows, as in Share's menu: no row is a blue button, so a send never looks like the main action (#752).
 * It sits on <body>, as Plot's other dialogs do, because a full repaint replaces everything inside #app.
 */
export function exportMenuHtml(canExportCad: boolean): string {
  const rows = exportItems.map(([id, label, glyph]) => `${id === "pdf" ? '<div class="menu-rule" role="separator"></div>' : ""}
      <button type="button" class="menu-item" data-export-format="${id}" ${id === "dxf" && !canExportCad ? 'disabled title="Open a drawing to export CAD"' : ""}>${icon(glyph, 16)}<span>${label}</span></button>`).join("");
  return `<div class="dialog-backdrop" data-export-backdrop>
    <div class="dialog export-menu" role="dialog" aria-modal="true" aria-labelledby="export-menu-title">
      <div class="dialog-head"><h2 id="export-menu-title">Export</h2><button type="button" class="p-btn is-icon dialog-x" data-export-close aria-label="Close Export">${icon("x", 16)}</button></div>
      <div class="export-menu-list">${rows}
      </div>
    </div>
  </div>`;
}

function openExportMenu(actions: HeadActions, trigger: HTMLElement): void {
  if (document.querySelector("[data-export-backdrop]")) return;
  const template = document.createElement("template");
  template.innerHTML = exportMenuHtml(actions.canExportCad()).trim();
  const host = template.content.firstElementChild as HTMLElement;
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
  };
  // Taking the backdrop off the page plays its fade out (dialog-fade.ts watches for that).
  function close(refocus = true): void {
    window.removeEventListener("keydown", onKey, true);
    host.remove();
    if (!refocus) return;
    // The File menu or the phone's File sheet shuts as the picker opens, so its Export row is hidden by now:
    // go back to the button that opened that menu (the rail's Menu, or the phone bar's File).
    const shown = (el: HTMLElement | null): el is HTMLElement => Boolean(el?.isConnected && el.offsetParent !== null);
    const back = [trigger, document.querySelector<HTMLElement>("[data-rail-file]"), document.querySelector<HTMLElement>('[data-phone-stop="file"]')].find(shown);
    back?.focus({ preventScroll: true });
  }
  window.addEventListener("keydown", onKey, true);
  let downOnBackdrop = false;
  host.addEventListener("pointerdown", (event) => { downOnBackdrop = event.target === host; });
  host.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    if (!from) return;
    if (from === host) {
      if (downOnBackdrop) close();
      return;
    }
    if (from.closest("[data-export-close]")) return void close();
    const item = from.closest<HTMLButtonElement>("[data-export-format]");
    if (!item || item.disabled) return;
    close(false);
    actions.export(item.dataset.exportFormat as ExportFormat);
  });
  document.body.append(host);
  host.querySelector<HTMLButtonElement>("[data-export-format]:not(:disabled)")?.focus({ preventScroll: true });
}
