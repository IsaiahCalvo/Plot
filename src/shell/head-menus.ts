import { watchLightMenu } from "./menu-away.ts";
import { saveMicrosoftLabel } from "./file-window.ts";
import { icon, type IconName } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * The Share menu at the right end of the tab strip, where Survey
 * and Walkthru keep it (docs/suite/SUITE-RULES.md "Where things sit"): the three
 * apps' one list in one order (KAL-1001 E45): the invite and link row, the sends, Issue, the exports, the
 * drives, then the job file, with a thin line between the groups. File's Export…
 * and the phone keep the format picker.
 * Your picture and its menu sit at the foot of the left rail (rail-foot.ts).
 *
 * Which menu is open lives here. A click shows or hides it in place, with no
 * repaint; a repaint draws it as it was, without a second pop-in.
 */

export type HeadMenu = "share";

/** Who is signed in, and whether Plot can reach Survey at all (the hosted demo can't). */
export type AccountView = {
  readonly available: boolean;
  readonly email: string | null;
  /** The account's name (Settings > General > Profile); empty or absent when not set. */
  readonly firstName?: string;
  readonly lastName?: string;
  /** For your picture at the rail's foot, the same as Home's: its colour comes from the id. */
  readonly userId?: string | null;
  readonly name?: string | null;
  /** Two-step sign-in is on: a new password needs the code too (KAL-1086). */
  readonly twoStep?: boolean;
  /** The open job is shared with this person as a Viewer. */
  readonly viewOnly?: boolean;
};

export type HeadItem = { readonly id: string; readonly label: string; readonly icon: IconName } | "rule";

export type HeadActions = {
  share: () => void;
  issue: () => void;
  export: (format: ExportFormat) => void;
  canExportCad: () => boolean;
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

/** Share the open job. Signed out it asks for a sign-in first, so the row keeps its name. */
export function shareMenuItems(view: AccountView): HeadItem[] {
  return view.available && !view.viewOnly ? [{ id: "share", label: "Invite people or copy link…", icon: "share" }] : [];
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

/** Share's menu: the suite's one order, a rule between the groups. */
export function shareExportItems(view: AccountView): HeadItem[] {
  const groups: HeadItem[][] = [shareMenuItems(view), ...groupsFor(view.viewOnly).map((group) => group.map(([id, label, glyph]): HeadItem => ({ id: `export-${id}`, label, icon: glyph })))];
  return groups.filter((group) => group.length > 0).flatMap((group, index) => (index ? ["rule" as const, ...group] : group));
}

/** The Share button and its menu: an icon-only 28px chrome button, Export inside it. Issue's row stands over Export PDF. */
export function headShareHtml(view: AccountView = accountView(), busy = false, issueRow = ""): string {
  const shown = open === "share";
  const rows = shareExportItems(view);
  const pdf = rows.findIndex((item) => item !== "rule" && item.id === "export-pdf");
  const items = `${itemsHtml(rows.slice(0, pdf))}${issueRow}${itemsHtml(rows.slice(pdf))}`.replaceAll('data-head-item="export-', `${busy ? "disabled " : ""}data-head-item="export-`);
  return `<div class="head-menu">
        <button type="button" class="icon-btn head-share" data-head-menu="share" aria-haspopup="menu" aria-expanded="${shown}" aria-controls="head-menu-share" aria-label="Share or export" ${tipAttrs("Share or export", null, "bottom")}>${icon("share")}</button>
        ${popHtml("share", "Share or export", items)}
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
    if (off) cad.dataset.tip = CAD_OFF;
    else cad.removeAttribute("data-tip");
  }
  sync();
}

/** Once: the buttons, the items, a click elsewhere, and Esc. */
export function installHeadMenus(actions: HeadActions): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotHeadMenus) return;
  marks.__plotHeadMenus = true;
  canCad = actions.canExportCad;
  watchLightMenu({ isOpen: () => open !== null, holds: (target) => Boolean(target.closest("[data-head-pop], [data-head-menu]")), close: () => void closeHeadMenu() });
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
      else if (id === "share") actions.share();
      else if (id === "issue") actions.issue();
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

/** Every export, in the order the three apps share (KAL-1001 E45); one icon for one thing (E48), so both Excel rows wear Excel's logo (KAL-1072). */
const exportGroups = [
  [
    ["survey", "Send to Survey", "surveyApp"],
    ["walkthru", "Send to Walkthru", "walkthruApp"],
  ],
  [
    ["pdf", "Export PDF…", "filePdf"],
    ["print", "Print…", "print"],
    ["pptx", "Export PowerPoint (.pptx)", "powerPoint"],
    ["xlsx", "Export Excel (.xlsx)", "excel"],
    ["vsdx", "Export Visio (.vsdx)", "visio"],
    ["dxf", "Export CAD (.dxf)", "fileCad"],
  ],
  [
    ["microsoft", `${saveMicrosoftLabel}…`, "oneDrive"],
    ["google", "Save to Google Drive…", "googleDrive"],
    ["excel-sync", "Sync Excel workbook", "excel"],
  ],
  [
    ["backup", "Save a copy of this job", "package"],
  ],
] as const satisfies readonly (readonly (readonly [string, string, IconName])[])[];

export type ExportFormat = (typeof exportGroups)[number][number][0];

/** Share, Send, Excel sync and the job file stay with the people who can edit (SUITE-RULES, "The Share menu"). */
const EDITORS_ONLY: ReadonlySet<ExportFormat> = new Set(["survey", "walkthru", "excel-sync", "backup"]);

function groupsFor(viewOnly = false): (readonly (readonly [ExportFormat, string, IconName])[])[] {
  return viewOnly ? exportGroups.map((group) => group.filter(([id]) => !EDITORS_ONLY.has(id))).filter((group) => group.length > 0) : [...exportGroups];
}

const CAD_OFF = "Open a drawing to export CAD";

/**
 * File's Export… and the phone's Export: a Plot dialog like Settings, on the grey backdrop, so it fades and
 * grows in over --motion-dialog and fades out over --motion-dialog-exit (dialog-fade.ts) (#834). Its rows are
 * menu rows, as in Share's menu: no row is a blue button, so a send never looks like the main action (#752).
 * It sits on <body>, as Plot's other dialogs do, because a full repaint replaces everything inside #app.
 */
export function exportMenuHtml(canExportCad: boolean, viewOnly = false): string {
  const rows = groupsFor(viewOnly).map((group) => group.map(([id, label, glyph]) => `
      <button type="button" class="menu-item" data-export-format="${id}" ${id === "dxf" && !canExportCad ? `disabled data-tip="${CAD_OFF}"` : ""}>${icon(glyph, 16)}<span>${label}</span></button>`).join("")).join('<div class="menu-rule" role="separator"></div>');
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
  template.innerHTML = exportMenuHtml(actions.canExportCad(), accountView().viewOnly).trim();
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
