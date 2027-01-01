/**
 * Excel's status bar choices for the Schedule grid. Sources:
 * - Microsoft, "Excel status bar options": "To customize the status bar,
 *   right-click it, and then select the options that you want." Cell Mode,
 *   End Mode, Selection Mode, Average, Count and Sum are on by default;
 *   Numerical Count ("the number of selected cells that contain numerical
 *   values"), Minimum ("the minimum numerical value in selected cells") and
 *   Maximum are off by default.
 * - Microsoft 365 Insider blog, "Copy values quickly from the status bar in
 *   Excel for Windows": "Click the value you want in the status bar" and it is
 *   saved "temporarily on your clipboard."
 * The choices are this viewer's own, kept in the browser, as Excel keeps them
 * per install. Each choice is a word on <html>, so turning one on or off shows
 * or hides words already on the line, with no repaint.
 */
import { floatBeside } from "../shell/float.ts";
import { icon } from "../shell/icons.ts";

export type StatusOption = "cellMode" | "endMode" | "selectMode" | "average" | "count" | "numCount" | "min" | "max" | "sum";

/** The rows of Excel's Customize Status Bar menu that a schedule shows, in Excel's order. */
export const STATUS_OPTIONS: readonly { readonly id: StatusOption; readonly label: string; readonly on: boolean }[] = [
  { id: "cellMode", label: "Cell Mode", on: true },
  { id: "endMode", label: "End Mode", on: true },
  { id: "selectMode", label: "Selection Mode", on: true },
  { id: "average", label: "Average", on: true },
  { id: "count", label: "Count", on: true },
  { id: "numCount", label: "Numerical Count", on: false },
  { id: "min", label: "Minimum", on: false },
  { id: "max", label: "Maximum", on: false },
  { id: "sum", label: "Sum", on: true },
];

const STORE = "plot.schedule.statusBar";

function readOff(): Set<StatusOption> {
  const off = new Set<StatusOption>(STATUS_OPTIONS.filter((option) => !option.on).map((option) => option.id));
  try {
    const saved = window.localStorage.getItem(STORE);
    if (saved) {
      const map = JSON.parse(saved) as Partial<Record<StatusOption, boolean>>;
      for (const option of STATUS_OPTIONS) {
        if (map[option.id] === true) off.delete(option.id);
        else if (map[option.id] === false) off.add(option.id);
      }
    }
  } catch {
    // No storage (private window, blocked site data): Excel's defaults.
  }
  return off;
}

let off: Set<StatusOption> | null = null;

function offSet(): Set<StatusOption> {
  off ??= readOff();
  return off;
}

export function statusOptionOn(id: StatusOption): boolean {
  return !offSet().has(id);
}

/** Put the hidden choices on <html>, where the status line's CSS reads them. */
export function applyStatusOptions(): void {
  const words = [...offSet()].join(" ");
  const root = window.document.documentElement;
  if ((root.dataset.statusOff ?? "") !== words) root.dataset.statusOff = words;
}

export function setStatusOption(id: StatusOption, on: boolean): void {
  const set = offSet();
  if (on) set.delete(id);
  else set.add(id);
  applyStatusOptions();
  try {
    window.localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(STATUS_OPTIONS.map((option) => [option.id, !set.has(option.id)]))));
  } catch {
    // The choice holds until the page reloads.
  }
}

/** Which status tag each choice shows or hides. */
const TAG_OF: Partial<Record<StatusOption, string>> = { cellMode: "sc-cell-mode", endMode: "sc-end-tag", selectMode: "sc-select-tag" };

let menu: HTMLElement | null = null;
let keysWere: HTMLElement | null = null;

function closeMenu(): void {
  if (!menu) return;
  const hadKeys = window.document.activeElement instanceof Node && menu.contains(window.document.activeElement);
  menu.remove();
  menu = null;
  window.removeEventListener("pointerdown", onOutside, true);
  if (hadKeys && keysWere?.isConnected) keysWere.focus({ preventScroll: true });
  keysWere = null;
}

function onOutside(event: PointerEvent): void {
  if (menu && event.target instanceof Node && menu.contains(event.target)) return;
  closeMenu();
}

/** The words each row shows at its right: the line's own value for it now, as Excel's menu does. */
function valueOf(card: Element | null, id: StatusOption): string {
  if (!card) return "";
  const tag = TAG_OF[id];
  if (tag) return card.querySelector(`.${tag}`)?.textContent ?? "";
  return card.querySelector<HTMLElement>(`.sc-sum-tag [data-stat="${id}"]`)?.dataset.statValue ?? "";
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/**
 * Excel's Customize Status Bar menu at a client point. Each row turns its
 * words on or off and the menu stays open, as Excel's does, until a press
 * outside it or Esc.
 */
export function openStatusMenu(x: number, y: number, card: Element | null): void {
  closeMenu();
  const was = window.document.activeElement;
  keysWere = was instanceof HTMLElement && was !== window.document.body ? was : null;
  applyStatusOptions();
  const node = window.document.createElement("div");
  node.className = "canvas-menu is-wide sc-status-menu";
  node.setAttribute("role", "menu");
  node.setAttribute("aria-label", "Customize Status Bar");
  node.dataset.gridStatusMenu = "";
  node.innerHTML = `<p class="sc-status-menu-head">Customize Status Bar</p>${STATUS_OPTIONS.map((option) => {
    const value = valueOf(card, option.id);
    return `<button type="button" class="menu-item" role="menuitemcheckbox" aria-checked="${statusOptionOn(option.id)}" data-status-option="${option.id}"><span class="menu-tick-space">${icon("check", 14)}</span><span>${option.label}</span>${value ? `<kbd class="sc-status-value">${escapeHtml(value)}</kbd>` : ""}</button>`;
  }).join("")}`;
  window.document.body.append(node);
  menu = node;
  floatBeside(node, { x, y }, { placement: "bottom-start", margin: 4, fitHeight: true });
  // The grid engine drops its pick on any press outside a grid; the menu's presses stay the menu's.
  node.addEventListener("mousedown", (event) => event.stopPropagation());
  node.addEventListener("click", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-status-option]") : null;
    if (!row) return;
    const on = row.getAttribute("aria-checked") !== "true";
    row.setAttribute("aria-checked", String(on));
    setStatusOption(row.dataset.statusOption as StatusOption, on);
  });
  node.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    event.stopPropagation();
    const items = [...node.querySelectorAll<HTMLElement>(".menu-item")];
    const at = items.indexOf(window.document.activeElement as HTMLElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (at + step + items.length) % items.length;
    items[next]?.focus({ preventScroll: true });
  });
  node.classList.add("by-pointer");
  node.addEventListener("keydown", () => node.classList.remove("by-pointer"), { once: true });
  node.querySelector<HTMLElement>(".menu-item")?.focus({ preventScroll: true });
  window.addEventListener("pointerdown", onOutside, true);
}

let installed = false;

/**
 * Right-click a schedule's status line for the menu; click a sum's value to
 * copy it. One listener each covers every schedule card, however often the
 * cards repaint.
 */
export function installStatusBar(): void {
  applyStatusOptions();
  if (installed) return;
  installed = true;
  // The grid engine drops its pick on any press outside a grid. A press on the status line
  // (a right-click for the menu, a click to copy a figure) is about that pick, so it keeps it.
  window.addEventListener("mousedown", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    if (!from?.closest("[data-schedule] [data-schedule-sync]")) return;
    event.stopPropagation();
    // The keys stay on the grid, as Excel's stay on the sheet.
    if (event.button === 2 || from.closest(".sc-stat")) event.preventDefault();
  }, true);
  window.addEventListener("contextmenu", (event) => {
    const line = event.target instanceof Element ? event.target.closest("[data-schedule] [data-schedule-sync]") : null;
    if (!line) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openStatusMenu(event.clientX, event.clientY, line.closest("[data-schedule]"));
  }, true);
  window.addEventListener("click", (event) => {
    const stat = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-schedule] .sc-sum-tag [data-stat]") : null;
    if (!stat) return;
    // The line itself finds a Device on the plan when clicked; a value's click is the value's.
    event.preventDefault();
    event.stopImmediatePropagation();
    const value = stat.dataset.statValue ?? "";
    if (value) void navigator.clipboard?.writeText(value).catch(() => undefined);
  }, true);
}
