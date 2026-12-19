import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * The tab strip across the top, Survey's (TabBar.jsx, Isaiah Dec 7 2026: "a top rail with tabs, so
 * you can have several projects open across the top, just like you can in Survey and Walkthru"):
 *
 * - A Home tab first, as wide as the home page's left bar (168px), then one tab per open job,
 *   96 to 280px, each with its name and a close X. The job on screen has the panel's fill and a 2px
 *   accent line along its top.
 * - A job opened from Home, the Menu or a link joins the strip. Its tab takes you back to it; the X
 *   (or a middle click) closes the tab, and closing the job on screen moves to the tab beside it, or
 *   Home when it was the last.
 * - Plot keeps one job in memory at a time and saves as you go, so a tab is a quick way back, not a
 *   second copy held open: going to another tab saves this job first, as Home does.
 *
 * The open tabs are kept per browser, so they come back after a reload.
 */

export type OpenTab = {
  /** The job's file, as the jobs list and the open call name it. */
  readonly path: string;
  readonly name: string;
  /** The job's own id: a rename moves the file, and the tab follows it by this. */
  readonly id?: string;
};

const TABS_KEY = "plot.openTabs.v1";
const MAX_TABS = 20;

function readTabs(): OpenTab[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = JSON.parse(localStorage.getItem(TABS_KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((tab): tab is OpenTab => typeof tab === "object" && tab !== null && typeof (tab as OpenTab).path === "string" && typeof (tab as OpenTab).name === "string")
      .map((tab) => ({ path: tab.path, name: tab.name, ...(typeof tab.id === "string" ? { id: tab.id } : {}) }))
      .slice(0, MAX_TABS);
  } catch {
    return [];
  }
}

let tabs: OpenTab[] = readTabs();

function keep(next: OpenTab[]): void {
  tabs = next;
  try {
    localStorage.setItem(TABS_KEY, JSON.stringify(next));
  } catch {
    // Kept for this visit only.
  }
}

export function openTabs(): readonly OpenTab[] {
  return tabs;
}

/**
 * The job on screen, after every open, save and rename: it joins the strip, or its tab takes the new
 * name and file. A rename moves the file, so a tab with the same job id takes the new path in place.
 * Returns true when the strip changed.
 */
export function noteOpenJob(job: OpenTab): boolean {
  const next = withOpenJob(tabs, job);
  if (next === tabs) return false;
  keep(next);
  return true;
}

/** Pure: the strip with this job in it (same array when nothing changes). */
export function withOpenJob(list: readonly OpenTab[], job: OpenTab): OpenTab[] {
  const byPath = list.findIndex((tab) => tab.path === job.path);
  const at = byPath >= 0 ? byPath : job.id ? list.findIndex((tab) => tab.id === job.id) : -1;
  if (at < 0) return [...list, job].slice(-MAX_TABS);
  const was = list[at]!;
  if (was.path === job.path && was.name === job.name && was.id === job.id) return list as OpenTab[];
  return list.map((tab, index) => (index === at ? job : tab));
}

/** Pure: the strip without this tab, and the tab to go to when it was the one on screen. */
export function withoutTab(list: readonly OpenTab[], path: string): { tabs: OpenTab[]; next: OpenTab | null } {
  const at = list.findIndex((tab) => tab.path === path);
  if (at < 0) return { tabs: [...list], next: null };
  const rest = list.filter((_, index) => index !== at);
  // The tab to its right, as browsers do, else the one to its left.
  return { tabs: rest, next: rest[at] ?? rest[at - 1] ?? null };
}

/** Closes a tab; says which tab to show next if it was the one on screen. */
export function closeTab(path: string): OpenTab | null {
  const { tabs: rest, next } = withoutTab(tabs, path);
  keep(rest);
  return next;
}

/** A job deleted or gone from this browser leaves the strip. */
export function forgetTab(path: string): void {
  if (tabs.some((tab) => tab.path === path)) keep(tabs.filter((tab) => tab.path !== path));
}

/** For tests: start with this strip. */
export function resetOpenTabs(next: readonly OpenTab[] = []): void {
  tabs = [...next];
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * The strip. `active` is the open job's path, or null on Home. `actionsHtml` is what sits at its
 * right end while a job is open: the save state, Share, Issue and your picture.
 */
export function renderTopBarHtml(input: { active: string | null; tabs?: readonly OpenTab[]; actionsHtml?: string }): string {
  const list = input.tabs ?? tabs;
  const home = input.active === null;
  const homeTab = `<button type="button" class="app-tab is-home" data-app-tab-home aria-current="${home ? "page" : "false"}" ${tipAttrs("Home", null, "bottom")}>${icon("sHomeTab", 13)}<span class="app-tab-name">Home</span></button>`;
  const jobTabs = list.map((tab) => {
    const on = tab.path === input.active;
    return `<div class="app-tab is-job" data-app-tab="${esc(tab.path)}" data-tab-active="${on}" aria-current="${on ? "page" : "false"}">
        <button type="button" class="app-tab-open" data-app-tab-open="${esc(tab.path)}" ${tipAttrs(tab.name, null, "bottom")}><span class="app-tab-name">${esc(tab.name)}</span></button>
        <button type="button" class="app-tab-close" data-app-tab-close="${esc(tab.path)}" aria-label="Close ${esc(tab.name)}">${icon("x", 11)}</button>
      </div>`;
  }).join("");
  return `
    <header class="top-bar" data-top-bar>
      <nav class="app-tabs" aria-label="Open jobs">${homeTab}${jobTabs}</nav>
      ${input.actionsHtml ? `<div class="top-bar-end">${input.actionsHtml}</div>` : ""}
    </header>`;
}
