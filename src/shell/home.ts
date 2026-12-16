import "../styles/home.css";
import { crossAppDocumentUrl, crossAppImportUrl } from "./home-import.ts";
import { usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { isUuid } from "../document/suite-link.ts";
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { libraryWords } from "../sheet/typicals-pane.ts";
import { icon, type IconName } from "./icons.ts";
import { DOCS_VIEWS, docsNavCountPlacement, type DocsCounts, type DocsView } from "./home-docs-nav.ts";

export { DOCS_NAV_OPEN_KEY, docsNavOpenNow, docsViewCounts, inDocsView, readDocsView, toggleDocsNav, type DocsCounts, type DocsView } from "./home-docs-nav.ts";
export { bindHomeLibrary, homeBlocksHtml, homeCount, homeLibraryCountText, homeListHeadHtml, homeTypicalsHtml, libraryEntryMatches } from "./home-library.ts";

/**
 * Plot's Home rail, as all three apps have it (KAL-917): Documents, Projects
 * and Templates. Plot's Blocks and Typicals are part of what a job template
 * carries, so they sit as tabs on the Templates page, not in the rail.
 */
const destinations = [
  ["documents", "Documents", "file"],
  ["projects", "Projects", "folder"],
  ["templates", "Templates", "clipboard"],
] as const satisfies readonly (readonly [string, string, IconName])[];

/** The Templates page's tabs: job templates, then Plot's own Blocks and Typicals. */
export const templateTabs = [
  ["templates", "Job templates"],
  ["blocks", "Blocks"],
  ["typicals", "Typicals"],
] as const;

export type HomeDestination = (typeof destinations)[number][0] | "blocks" | "typicals" | "archive";

/** Blocks and Typicals show under the rail's Templates. */
export function railDestination(id: HomeDestination): HomeDestination {
  return id === "blocks" || id === "typicals" ? "templates" : id;
}

export function homeProjectId(search: string): string | null {
  const id = new URLSearchParams(search).get("project");
  return isUuid(id) ? id.toLowerCase() : id === LOCAL_DRAWINGS || localGroupFolder(id) ? id : null;
}

export function homeProjectMessage(account: { ready: boolean; email: string | null; online: boolean; problem: string }): string {
  if (!account.ready || (account.email && !account.online && !account.problem)) return "Loading shared project…";
  if (!account.email) return "Sign in to open this shared project.";
  if (!account.online) return "Plot couldn't load this shared project.";
  return "This account doesn't have access to this shared project.";
}

export function homeTitle(id: HomeDestination): string {
  return destinations.find(([key]) => key === railDestination(id))?.[1] ?? "Archive";
}

/**
 * The Templates page's switcher: a 28px segmented control in the page head,
 * before the search, so the cards start at the same height as on Documents
 * and Projects and nothing jumps between tabs (KAL-907).
 */
export function templateTabsHtml(selection: HomeDestination): string {
  return `<div class="home-tabs" role="tablist" aria-label="Templates">${templateTabs.map(([id, label]) =>
    `<button type="button" role="tab" class="home-tab" data-home-view="${id}" aria-selected="${id === selection}">${label}</button>`).join("")}</div>`;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type HomeProfile = { userId?: string | null; email: string | null; online: boolean };

// Survey's userColors.js colors and hash keep a person's chip the same in both apps.
const avatarFills = ["#ebb3ba", "#e8b99f", "#b6cda1", "#9dd2ba", "#91d1d5", "#9ecaea", "#b7c2ef", "#d4b8e2"] as const;

function avatarFill(id: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return avatarFills[((hash ^ (hash >>> 16)) >>> 0) % avatarFills.length]!;
}

/**
 * The rail's Documents fold: which view is picked, each view's count, whether
 * it is open, and (round 4) the Labels group: each label with its count
 * (null while the list loads) and the labels picked in the Filter.
 */
export type HomeDocsNav = {
  readonly view: DocsView;
  readonly counts: DocsCounts;
  readonly open: boolean;
  readonly labels?: readonly { label: string; count: number }[] | null;
  readonly pickedLabels?: readonly string[];
};

// The Labels group's own fold, open by default, kept for the visit (Survey's tagsOpen).
let labelsOpen = true;

export function homeLabelsOpen(): boolean {
  return labelsOpen;
}

export function toggleHomeLabels(): boolean {
  labelsOpen = !labelsOpen;
  return labelsOpen;
}

/**
 * The Labels group under the views (Survey's HomeNavSection): a 12px chevron
 * and "Labels" (11/600, muted), then a row per label with its tag glyph and
 * count, or "No labels yet"; two grey rows while the list loads.
 */
function labelsNavHtml(docsNav: HomeDocsNav, onDocuments: boolean): string {
  const rows = docsNav.labels;
  const picked = (label: string) => onDocuments && (docsNav.pickedLabels ?? []).some((each) => each.toLowerCase() === label.toLowerCase());
  const body = rows === null || rows === undefined
    ? `<div role="status" aria-label="Loading labels…">${[64, 48].map((w) => `<button type="button" tabindex="-1" class="home-nav-row home-nav-item is-label is-pending" aria-hidden="true">${icon("tag", 11)}<span class="home-nav-item-label"><span class="home-nav-pending-bar" style="width:${w}%"></span> </span></button>`).join("")}</div>`
    : rows.length
      ? rows.map((row) => `<button type="button" class="home-nav-row home-nav-item is-label" data-home-label-pick="${esc(row.label)}" ${picked(row.label) ? 'aria-current="true"' : ""}>${icon("tag", 11)}<span class="home-nav-item-label">${esc(row.label)}</span><span class="home-nav-count num">${row.count}</span></button>`).join("")
      : `<div class="home-nav-empty">No labels yet</div>`;
  return `<button type="button" class="home-nav-row home-nav-group" data-home-labels-fold aria-expanded="${labelsOpen}" aria-controls="home-nav-labels">${icon(labelsOpen ? "chev" : "chevRight", 12)}<span>Labels</span></button>
        <div id="home-nav-labels" class="home-nav-labels fold${labelsOpen ? "" : " is-shut"}"><div class="fold-in"><div class="home-nav-labels-in" role="group" aria-label="Labels">${body}</div></div></div>`;
}

/** A count at a row's right end: 11px, even digits; a grey bar while it loads (Survey's NavCount). */
function navCountHtml(value: number | null, hidden = false): string {
  const hide = hidden ? " hidden" : "";
  return value === null
    ? `<span class="home-nav-count is-pending" aria-hidden="true" data-count-pending${hide}></span>`
    : `<span class="home-nav-count num" data-docs-nav-count${hide}>${value}</span>`;
}

/**
 * Documents with its fold (KAL-907 round 3): the row, with the All files
 * count at its right end while folded, and a 24px chevron laid over the row's
 * right end (a sibling, as a button cannot hold a button); then the fold with
 * All files, Shared by me and Shared with me, which glides open and shut
 * (fold.css). The fold is always drawn, so aria-controls always names it.
 */
function documentsNavHtml(current: HomeDestination, docsNav: HomeDocsNav): string {
  const open = docsNav.open;
  const onDocuments = current === "documents";
  const countHere = docsNavCountPlacement(open) === "documents";
  const row = `<button type="button" class="home-nav-row" data-home-view="documents" ${onDocuments ? 'aria-current="page"' : ""}>${icon("file", 14)}<span>Documents</span>${navCountHtml(docsNav.counts.all, !countHere)}</button>`;
  const toggle = `<button type="button" class="home-nav-fold-toggle" data-docs-nav-toggle aria-expanded="${open}" aria-controls="home-docs-nav" aria-label="${open ? "Hide document filters" : "Show document filters"}">${icon(open ? "chev" : "chevRight", 12)}</button>`;
  const items = DOCS_VIEWS.map(([id, label]) => {
    const picked = onDocuments && docsNav.view === id;
    return `<button type="button" class="home-nav-row home-nav-item" data-home-docs-view="${id}" ${picked && !(docsNav.pickedLabels ?? []).length ? 'aria-current="true"' : ""}><span class="home-nav-item-label">${label}</span>${navCountHtml(docsNav.counts[id])}</button>`;
  }).join("") + (docsNav.labels === undefined ? "" : labelsNavHtml(docsNav, onDocuments));
  return `<div class="home-nav-docs-row" data-docs-nav-row>${row}${toggle}</div>
      <div id="home-docs-nav" class="home-nav-docs-fold fold${open ? "" : " is-shut"}" data-docs-nav-fold><div class="fold-in"><div class="home-nav-section" role="group" aria-label="Document filters">${items}</div></div></div>`;
}

const ALL_DOCS: HomeDocsNav = { view: "all", counts: { all: null, "shared-by-me": null, "shared-with-me": null }, open: false };

export function homeNavHtml(selection: HomeDestination, profile?: HomeProfile, docsNav: HomeDocsNav = ALL_DOCS): string {
  const current = railDestination(selection);
  const button = (id: HomeDestination, label: string, glyph: Parameters<typeof icon>[0]) =>
    `<button type="button" class="home-nav-row" data-home-view="${id}" ${id === current ? 'aria-current="page"' : ""}>${icon(glyph, 14)}<span>${label}</span></button>`;
  const email = profile?.email;
  const name = email?.split("@")[0]?.replace(/[._-]+/g, " ") || "Guest";
  const initials = name.split(" ").slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  const fill = avatarFill(profile?.userId || email || name);
  const avatar = (size: "small" | "large") => `<span class="home-avatar${size === "large" ? " is-large" : ""}" style="background-color:${fill}" aria-hidden="true">${esc(initials)}</span>`;
  const row = (glyph: IconName, label: string, attr: string, danger = false) =>
    `<button type="button" role="menuitem" class="home-menu-row${danger ? " is-danger" : ""}" ${attr}>${icon(glyph, 15)}<span>${label}</span></button>`;
  // Survey's account menu (KAL-917): no app tabs; your picture, name and
  // email on top, then one row per place, each with its icon.
  return `<aside class="home-side">
    <div class="home-brand"><span class="home-brand-dot" aria-hidden="true"></span><span class="landing-product">Plot</span></div>
    <nav class="landing-nav home-nav" aria-label="Plot Home">${destinations.map(([id, label, glyph]) => id === "documents" ? documentsNavHtml(current, docsNav) : button(id, label, glyph)).join("")}</nav>
    <div class="home-side-foot">
      <div class="home-desktop-archive">${button("archive", "Archive", "clock")}</div>
      <details class="home-profile">
        <summary aria-label="Account menu" aria-haspopup="menu">${avatar("small")}<span><strong>${esc(name)}</strong><small>${profile?.online ? "Synced" : "On this device"}</small></span></summary>
        <div class="home-profile-menu" role="menu" aria-label="Account">
          <div class="home-menu-head">${avatar("large")}<span><strong>${esc(name)}</strong>${email ? `<small>${esc(email)}</small>` : "<small>Not signed in</small>"}</span></div>
          <div class="home-phone-archive">${row("clock", "Archive", 'data-home-view="archive"')}</div>
          ${row("settings", "Settings / Account", "data-home-settings")}
          ${row("cloudUpload", "Connected Storage", "data-home-storage")}
          ${email ? row("logOut", "Sign out", "data-suite-sign-out", true) : row("logIn", "Sign in", "data-suite-sign-in")}
        </div>
      </details>
    </div>
  </aside>`;
}

export const LOCAL_DRAWINGS = "local-drawings";

export function localGroupFolder(id: string | null): string | null {
  if (!id?.startsWith("local:")) return null;
  const folder = id.slice(6);
  return isUuid(folder) ? folder : null;
}

export type HomeProject = { id: string; name: string; count: number; modifiedAt?: string };

export function homeProjects(
  plots: readonly LandingPlot[],
  shared: readonly { id: string; name: string }[],
  remote: readonly { id: string; name: string; projectId: string; savedAt: string | null; updatedAt: string; fileKey?: string | null }[] = [],
): { projects: HomeProject[]; documents: (LandingPlot & { homeProjectId: string })[] } {
  const groups = new Map<string, HomeProject>(shared.map((project) => [project.id, { ...project, count: 0 }]));
  const documents: (LandingPlot & { homeProjectId: string })[] = plots.map((plot) => {
    const sharedId = plot.share?.suite?.projectId;
    const folder = plot.jobFolder ?? "";
    const homeProjectId = sharedId && groups.has(sharedId) ? sharedId : isUuid(folder) ? `local:${folder}` : LOCAL_DRAWINGS;
    const name = plot.projectName || plot.name.replace(/\.plt$/i, "");
    const group = groups.get(homeProjectId) ?? { id: homeProjectId, name: homeProjectId === LOCAL_DRAWINGS ? "Local drawings" : name, count: 0 };
    if (!sharedId && folder && plot.share?.projectId === folder) group.name = name;
    group.count++;
    if ((plot.modifiedAt ?? "") > (group.modifiedAt ?? "")) group.modifiedAt = plot.modifiedAt;
    groups.set(homeProjectId, group);
    return { ...plot, homeProjectId };
  });
  for (const job of remote) {
    const group = groups.get(job.projectId);
    if (!group) continue;
    group.count++;
    const modifiedAt = job.savedAt ?? job.updatedAt;
    if (modifiedAt > (group.modifiedAt ?? "")) group.modifiedAt = modifiedAt;
    documents.push({
      name: job.name,
      path: "",
      projectName: job.name,
      homeProjectId: job.projectId,
      modifiedAt,
      remote: { id: job.id, available: Boolean(job.fileKey) },
    });
  }
  return { projects: [...groups.values()], documents: documents.map((plot) => ({ ...plot, projectLabel: groups.get(plot.homeProjectId)?.name })) };
}

/** Projects newest first, as the list shows them; the first one is picked when none is. */
export function sortedHomeProjects(projects: readonly HomeProject[]): HomeProject[] {
  return [...projects].sort((a, b) => (b.modifiedAt ?? "").localeCompare(a.modifiedAt ?? "") || a.name.localeCompare(b.name));
}

export function homeCrossAppAssetsHtml(projectId: string, assets: readonly CrossAppAsset[], readOnly: boolean, query = ""): string {
  if (!isUuid(projectId)) return "";
  const words = libraryWords(query);
  const shown = assets.filter((asset) => words.every((word) => asset.name.toLowerCase().includes(word)));
  if (!shown.length) return "";
  const groups = ([["survey", "Survey"], ["walkthru", "Walkthru"]] as const).map(([source, app]) => {
    const rows = shown.filter((asset) => asset.app === source).map((asset) => {
      const href = (!readOnly || source === "survey") && crossAppImportUrl(projectId, asset);
      const importAction = usesSurveyPdf(asset)
        ? `<button type="button" class="p-btn" data-home-survey-import="${esc(asset.id)}">Import into Plot</button>`
        : href ? `<a class="p-btn" href="${esc(href)}">Import into Plot</a>` : "";
      return `<li class="home-linked-row">
        <span class="home-linked-name">${icon("file", 16)}<span>${esc(asset.name)}</span></span>
        <div class="home-linked-actions">
          <a class="p-btn is-ghost" href="${esc(crossAppDocumentUrl(projectId, asset).href)}">Open in ${app}</a>
          ${importAction}
        </div></li>`;
    }).join("");
    return rows ? `<section class="home-linked-app" aria-labelledby="home-linked-${source}">
      <h3 id="home-linked-${source}">${app}</h3>
      <ul class="home-rows">${rows}</ul>
    </section>` : "";
  }).join("");
  return `<section class="home-linked-assets" aria-labelledby="home-linked-heading">
    <h2 id="home-linked-heading">From your Kal Voe account</h2>${groups}
  </section>`;
}

/** Projects whose name has every word of the search, as Survey's "Search projects". */
export function matchingHomeProjects(projects: readonly HomeProject[], query = ""): HomeProject[] {
  const words = libraryWords(query);
  return sortedHomeProjects(projects).filter((project) => words.every((word) => project.name.toLowerCase().includes(word)));
}

/**
 * The Projects list: Survey's full-width 50px rows (ProjectsFolderTree.jsx),
 * the name 13/600 on one line and the count under it. The page head's search
 * narrows it by name.
 */
export function projectsHtml(projects: readonly HomeProject[], selectedId: string | null = null, query = ""): string {
  const shown = matchingHomeProjects(projects, query);
  if (!shown.length && projects.length) return `<p class="landing-empty-note home-pad" role="status">No projects match your search.</p>`;
  return `<ul class="home-list" aria-label="Projects">
    ${shown.map((project) => `
      <li><button type="button" class="home-list-row" data-home-project="${esc(project.id)}" ${project.id === selectedId ? 'aria-current="true"' : ""}>
        <span class="home-list-ic">${icon("folder", 16)}</span>
        <span class="home-list-text"><span class="home-list-name">${esc(project.name)}</span><span class="home-list-meta">${project.count} ${project.count === 1 ? "document" : "documents"}</span></span>
      </button></li>`).join("")}
  </ul>`;
}
