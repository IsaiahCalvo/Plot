import "../styles/home.css";
import { crossAppDocumentUrl, crossAppImportUrl } from "./home-import.ts";
import { accountDisplayName } from "../vendor/survey-feel/accountName.js";
import { userColorFill } from "../vendor/survey-feel/userColors.js";
import { usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { isUuid } from "../document/suite-link.ts";
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import type { SuiteJob } from "../suite/suite-jobs.ts";
import { onlineRow } from "./home-online.ts";
import { libraryWords } from "../sheet/typicals-pane.ts";
import { icon, type IconName } from "./icons.ts";
import { DOCS_VIEWS, docsNavCountPlacement, type DocsCounts, type DocsView } from "./home-docs-nav.ts";
import { homeEmptyStateHtml, searchedFor } from "./home-docs.ts";

export { DOCS_NAV_OPEN_KEY, docsNavOpenNow, docsViewCounts, inDocsView, readDocsView, toggleDocsNav, type DocsCounts, type DocsView } from "./home-docs-nav.ts";
export { bindHomeLibrary, homeBlocksHtml, countHtml, homeCount, homeLibraryCountText, homeListHeadHtml, homeTypicalsHtml, libraryEntryMatches } from "./home-library.ts";

/**
 * Plot's Home rail, as all three apps have it (KAL-917): Documents, Projects
 * and Templates. Plot's Blocks and Typicals are part of what a job template
 * carries, so they sit as tabs on the Templates page, not in the rail.
 */
const destinations = [
  ["documents", "Documents", "sDoc"],
  ["projects", "Projects", "sFolder"],
  ["templates", "Templates", "sTemplate"],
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
  // Plot can't tell the two apart: an archived project and one never shared both come back as not there (Survey #2193).
  return "Plot can't open this project. It may be in Archive in Survey, or this account doesn't have access to it.";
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

export type HomeProfile = { userId?: string | null; email: string | null; online: boolean; problem?: string; name?: string | null; tier?: string | null };

// Survey's own userColors.js (src/vendor/survey-feel, KAL-966) keeps a person's chip the same colour in every app.
export function avatarFill(id: string): string {
  return userColorFill(id);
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
    ? `<div role="status" aria-label="Loading labels…">${[64, 48].map((w) => `<button type="button" tabindex="-1" class="home-nav-row home-nav-item is-label is-pending" aria-hidden="true">${icon("sTag", 11)}<span class="home-nav-item-label"><span class="home-nav-pending-bar" style="width:${w}%"></span> </span></button>`).join("")}</div>`
    : rows.length
      ? rows.map((row) => `<button type="button" class="home-nav-row home-nav-item is-label" data-home-label-pick="${esc(row.label)}" ${picked(row.label) ? 'aria-current="true"' : ""}>${icon("sTag", 11)}<span class="home-nav-item-label">${esc(row.label)}</span><span class="home-nav-count num">${row.count}</span></button>`).join("")
      : `<div class="home-nav-empty">No labels yet</div>`;
  return `<button type="button" class="home-nav-row home-nav-group" data-home-labels-fold aria-expanded="${labelsOpen}" aria-controls="home-nav-labels">${icon(labelsOpen ? "sChevDown" : "sChevRight", 12)}<span>Labels</span></button>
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
  const row = `<button type="button" class="home-nav-row" data-home-view="documents" ${onDocuments ? 'aria-current="page"' : ""}>${icon("sDoc", 14)}<span>Documents</span>${navCountHtml(docsNav.counts.all, !countHere)}</button>`;
  const toggle = `<button type="button" class="home-nav-fold-toggle" data-docs-nav-toggle aria-expanded="${open}" aria-controls="home-docs-nav" aria-label="${open ? "Hide document filters" : "Show document filters"}">${icon(open ? "sChevDown" : "sChevRight", 12)}</button>`;
  const items = DOCS_VIEWS.map(([id, label]) => {
    const picked = onDocuments && docsNav.view === id;
    return `<button type="button" class="home-nav-row home-nav-item" data-home-docs-view="${id}" ${picked && !(docsNav.pickedLabels ?? []).length ? 'aria-current="true"' : ""}><span class="home-nav-item-label">${label}</span>${navCountHtml(docsNav.counts[id])}</button>`;
  }).join("") + (docsNav.labels === undefined ? "" : labelsNavHtml(docsNav, onDocuments));
  return `<div class="home-nav-docs-row" data-docs-nav-row>${row}${toggle}</div>
      <div id="home-docs-nav" class="home-nav-docs-fold fold${open ? "" : " is-shut"}" data-docs-nav-fold><div class="fold-in"><div class="home-nav-section" role="group" aria-label="Document filters">${items}</div></div></div>`;
}

const ALL_DOCS: HomeDocsNav = { view: "all", counts: { all: null, "shared-by-me": null, "shared-with-me": null }, open: false };

/** Plot's version for the account menu's footer ("Plot 0.1.0 · Build abc1234", Survey's). */
export const PLOT_VERSION = "0.1.0";

/** Survey's plan words (HubShell.jsx TIER_LABEL). */
export function tierLabel(tier: string | null | undefined): string {
  const key = String(tier || "").toLowerCase();
  const known: Record<string, string> = { free: "Free", pro: "Pro", enterprise: "Enterprise", developer: "Developer" };
  return known[key] ?? (key ? key[0]!.toUpperCase() + key.slice(1) : "Free");
}

/**
 * The account's name, by Survey's own rule (accountName.js in
 * src/vendor/survey-feel, KAL-907 round 5): the profile name unless it is
 * empty or an email, else the email's part before the @ as typed.
 */
export function accountName(profile?: HomeProfile): string {
  return accountDisplayName({ email: profile?.email ?? "", name: profile?.name ?? "" }, "Guest");
}

/** Survey's initials rule (presenceIdentity.js presenceInitials): the first and last parts' letters, else two letters. */
export function accountInitials(name: string): string {
  const source = name.includes("@") ? name.slice(0, name.indexOf("@")) : name;
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
  return (parts[0] ?? "").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";
}

/**
 * The account menu's open state (KAL-907 round 5, P10-P17): it lives here,
 * so a repaint while it is open draws it open and still (no entry replay),
 * and the sign-out question with it.
 */
const accountMenu = { open: false, confirm: false };
export function accountMenuState(): Readonly<typeof accountMenu> {
  return accountMenu;
}
export function setAccountMenu(open: boolean, confirm = false): void {
  accountMenu.open = open;
  accountMenu.confirm = open && confirm;
}

/**
 * Whether to offer the desktop app: on a Mac or a Windows computer in a
 * browser. An iPad says it is a Mac, so touch tells them apart. The same rule
 * is in Survey and Walkthru.
 */
export function offersDesktopApp(): boolean {
  if (typeof navigator === "undefined" || "kalvoeDesktop" in globalThis) return false;
  return /Windows NT/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1));
}

/**
 * Survey's ProfileMenu (HubShell.jsx): opens above the chip inside the rail,
 * 270px; the head (34px picture, the name 13/600, the email 11px muted),
 * a line, the rows (Archive on a phone, Settings / Account, Connected
 * Storage, Get the desktop app in a computer's browser, Keyboard shortcuts,
 * Help & support, Sign out, which asks first),
 * then the footer "Plot <version>" and "Build <sha>".
 */
export function accountMenuHtml(profile: HomeProfile | undefined, build: string, steady = false): string {
  const email = profile?.email ?? "";
  const name = accountName(profile);
  const fill = avatarFill(profile?.userId || email || name);
  const avatar = `<span class="home-avatar is-large" style="background-color:${fill}" aria-hidden="true">${esc(accountInitials(name))}</span>`;
  const row = (glyph: IconName, label: string, attr: string, extra = "") =>
    `<button type="button" role="menuitem" class="home-menu-row${extra}" ${attr}>${icon(glyph, 14)}<span>${label}</span></button>`;
  const signOut = !email
    ? row("logIn", "Sign in", "data-suite-sign-in")
    : accountMenu.confirm
      ? `<div class="home-signout-confirm" role="group" aria-label="Sign out of Plot?"><div class="home-signout-copy">Sign out of Plot?</div><div class="home-signout-buttons"><button type="button" data-home-signout-cancel>Cancel</button><button type="button" class="is-danger" data-home-signout-ok>Sign out</button></div></div>`
      : row("sSignout", "Sign out", "data-home-signout", " is-danger");
  return `<div class="home-profile-menu${steady ? " is-steady" : ""}" role="menu" aria-label="Account menu" data-home-profile-menu>
          <div class="home-menu-head">${avatar}<span><strong>${esc(name)}</strong>${email ? `<small>${esc(email)}</small>` : "<small>Not signed in</small>"}</span></div>
          <div class="home-profile-actions">
            <div class="home-phone-archive">${row("sClock", "Archive", 'data-home-view="archive"')}</div>
            ${row("sSettings", "Settings / Account", "data-home-settings")}
            ${row("sCloud", "Connected Storage", "data-home-storage")}
            ${offersDesktopApp() ? `<div class="home-desktop-only">${row("sMonitorDown", "Get the desktop app", "data-home-desktop-app")}</div>` : ""}
            <div class="home-desktop-only">${row("sKeyboard", "Keyboard shortcuts", "data-home-shortcuts")}</div>
            ${row("sInfo", "Help &amp; support", "data-home-help")}
            ${signOut}
          </div>
          <div class="home-profile-foot"><span>Plot ${esc(PLOT_VERSION)}</span><span>Build ${esc(build)}</span></div>
        </div>`;
}

export function homeNavHtml(selection: HomeDestination, profile?: HomeProfile, docsNav: HomeDocsNav = ALL_DOCS, build = "dev"): string {
  const current = railDestination(selection);
  const button = (id: HomeDestination, label: string, glyph: Parameters<typeof icon>[0]) =>
    `<button type="button" class="home-nav-row" data-home-view="${id}" ${id === current ? 'aria-current="page"' : ""}>${icon(glyph, 14)}<span>${label}</span></button>`;
  const email = profile?.email;
  const name = accountName(profile);
  const fill = avatarFill(profile?.userId || email || name);
  // While the account is still being read there is no problem yet: that is not "Offline" (KAL-999).
  const reading = Boolean(email) && !profile?.online && profile?.problem === "" && globalThis.navigator?.onLine !== false;
  const meta = email ? `${profile?.online || reading ? "Synced" : "Offline"} · ${tierLabel(profile?.tier)}` : "On this device";
  const open = accountMenu.open;
  // Survey's account chip (HubShell.jsx): 24px picture, the name 12/600 on one line, the meta 11px under it; surface-3 while its menu is open.
  // rail-paint.js keeps the last look, counts included, over the rail until the account's own files are counted.
  return `<aside class="home-side"${reading ? " data-account-reading" : ""}>
    <div class="home-brand"><span class="home-brand-dot" aria-hidden="true"></span><span class="landing-product">Plot</span></div>
    <nav class="landing-nav home-nav" aria-label="Plot Home">${destinations.map(([id, label, glyph]) => id === "documents" ? documentsNavHtml(current, docsNav) : button(id, label, glyph)).join("")}</nav>
    <div class="home-side-foot">
      <div class="home-desktop-archive">${button("archive", "Archive", "sClock")}</div>
      <div class="home-profile${open ? " is-open" : ""}" data-home-profile>
        <button type="button" class="home-profile-chip" data-home-profile-chip aria-haspopup="menu" aria-expanded="${open}" aria-label="Open account menu" data-tip="${esc(email || name)}" data-tip-side="right"><span class="home-avatar" style="background-color:${fill}" aria-hidden="true">${esc(accountInitials(name))}</span><span class="home-profile-who"><strong>${esc(name)}</strong><small>${esc(meta)}</small></span></button>
        ${open ? `<div class="home-profile-scrim" data-home-profile-scrim aria-hidden="true"></div>${accountMenuHtml(profile, build, true)}` : ""}
      </div>
    </div>
  </aside>`;
}

// The phone's section menu (Survey's MobileRailNav): open or shut, kept across redraws.
let sectionMenuOpen = false;
export function sectionMenuState(): boolean {
  return sectionMenuOpen;
}
export function setSectionMenu(open: boolean): void {
  sectionMenuOpen = open;
}

/**
 * The phone's page title (Survey's hub-title-switch, decision 13): the 20px
 * menu glyph and the 22px title are one button that opens a menu of the other
 * places (Documents, Projects, Templates; Archive is in the avatar menu).
 * Hidden on a desktop, where the rail does this.
 */
export function sectionSwitchHtml(selection: HomeDestination): string {
  const current = railDestination(selection);
  const title = homeTitle(selection);
  const options = destinations.filter(([id]) => id !== current).map(([id, label, glyph]) =>
    `<button type="button" role="menuitem" tabindex="-1" data-home-view="${id}" data-home-section-item>${icon(glyph, 14)}<span>${label}</span></button>`).join("");
  return `<div class="home-section${sectionMenuOpen ? " is-open" : ""}" data-home-section>
                  <button type="button" class="home-section-btn" data-home-section-btn aria-haspopup="menu" aria-expanded="${sectionMenuOpen}" aria-controls="home-section-menu">${icon("sMenu", 20)}<span class="home-section-word">${esc(title)}</span></button>
                  <div id="home-section-menu" class="home-section-menu" role="menu" aria-label="Go to">${options}</div>
                </div>`;
}

export const LOCAL_DRAWINGS = "local-drawings";
/** Survey's words for a file kept only here (its Project cell, KAL-907 round 5 P35). */
export const ON_THIS_DEVICE = "On this device";

export function localGroupFolder(id: string | null): string | null {
  if (!id?.startsWith("local:")) return null;
  const folder = id.slice(6);
  return isUuid(folder) ? folder : null;
}

export type HomeProject = { id: string; name: string; count: number; modifiedAt?: string };

/**
 * Home's projects and every document in them. A folder is a project only when
 * `isProject` says he made one: each document gets a folder of its own to be
 * saved in, and that alone must not put a project on his list (KAL-1001, A80).
 */
export function homeProjects(
  plots: readonly LandingPlot[],
  shared: readonly { id: string; name: string }[],
  remote: readonly SuiteJob[] = [],
  isProject: (folder: string) => boolean = () => true,
): { projects: HomeProject[]; documents: (LandingPlot & { homeProjectId: string })[] } {
  const groups = new Map<string, HomeProject>(shared.map((project) => [project.id, { ...project, count: 0 }]));
  const documents: (LandingPlot & { homeProjectId: string })[] = plots.map((plot) => {
    const sharedId = plot.share?.suite?.projectId;
    const folder = plot.jobFolder ?? "";
    const homeProjectId = sharedId && groups.has(sharedId) ? sharedId : isUuid(folder) && isProject(folder) ? `local:${folder}` : LOCAL_DRAWINGS;
    const name = plot.projectName || plot.name.replace(/\.plt$/i, "");
    const group = groups.get(homeProjectId) ?? { id: homeProjectId, name: homeProjectId === LOCAL_DRAWINGS ? ON_THIS_DEVICE : name, count: 0 };
    if (!sharedId && folder && plot.share?.projectId === folder && homeProjectId !== LOCAL_DRAWINGS) group.name = name;
    group.count++;
    if ((plot.modifiedAt ?? "") > (group.modifiedAt ?? "")) group.modifiedAt = plot.modifiedAt;
    groups.set(homeProjectId, group);
    return { ...plot, homeProjectId };
  });
  for (const job of remote) {
    const group = groups.get(job.projectId);
    if (!group) continue;
    group.count++;
    const row = onlineRow(job, group.name);
    if ((row.modifiedAt ?? "") > (group.modifiedAt ?? "")) group.modifiedAt = row.modifiedAt;
    documents.push({ ...row, homeProjectId: job.projectId });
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
        <span class="home-linked-name">${icon("sDoc", 16)}<span>${esc(asset.name)}</span></span>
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
  const shown = orderedHomeProjects(matchingHomeProjects(projects, query));
  if (!shown.length && projects.length) return homeEmptyStateHtml({ glyph: "sSearch", line: "No projects match your search", description: searchedFor(query), secondary: { label: "Clear search", attr: "data-home-projects-clear-search" }, pad: 48 });
  return `<ul class="home-list" aria-label="Projects">
    ${shown.map((project) => projectRowHtml(project, project.id === selectedId, !query.trim())).join("")}
  </ul>`;
}

/**
 * One project (Survey's ProjectsFolderTree row, KAL-907 round 5 P60): the
 * 28px grip that drags it up or down the list (kept on this device), the
 * name 13/600 over its 11px line, and the ⋮ with the project's menu: Rename
 * and Delete for a project kept here, Share / Members for a Kal Voe one.
 */
function projectRowHtml(project: HomeProject, current: boolean, canReorder: boolean): string {
  const local = Boolean(localGroupFolder(project.id));
  const shared = isUuid(project.id);
  const item = (glyph: IconName, label: string, attr: string, danger = false) =>
    `<button type="button" role="menuitem" class="home-menu-item${danger ? " is-danger" : ""}" ${attr}>${icon(glyph, 14)}<span>${label}</span></button>`;
  const items = [
    local ? item("sEdit", "Rename", `data-home-project-rename="${esc(project.id)}"`) : "",
    shared ? item("sUsers", "Share / Members", `data-home-project-access="${esc(project.id)}"`) : "",
    local ? `${items_sep()}${item("sTrash", "Delete", `data-home-project-delete="${esc(project.id)}"`, true)}` : "",
  ].join("");
  const grip = canReorder
    ? `<span class="home-list-grip" role="button" tabindex="0" data-home-project-grip="${esc(project.id)}" aria-label="Drag to rearrange" data-tip="Drag to rearrange">${icon("sGrip", 11)}</span>`
    : `<span class="home-list-grip is-still" aria-hidden="true">${icon("sGrip", 11)}</span>`;
  const more = items
    ? `<button type="button" class="home-icon-btn home-row-more home-project-more" data-home-menu aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(project.name)}" data-tip="More">${icon("sMore", 14)}</button><div class="home-menu" role="menu" aria-label="${esc(project.name)}" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${items}</div>`
    : "";
  return `
      <li class="home-project-item" data-home-project-row="${esc(project.id)}">${grip}<button type="button" class="home-list-row" data-home-project="${esc(project.id)}" ${current ? 'aria-current="true"' : ""}>
        <span class="home-list-ic">${icon("sFolder", 16)}</span>
        <span class="home-list-text"><span class="home-list-name">${esc(project.name)}</span><span class="home-list-meta">${project.count} ${project.count === 1 ? "document" : "documents"}</span></span>
      </button>${more}</li>`;
}

function items_sep(): string {
  return '<div class="home-menu-sep" role="separator"></div>';
}

/** The order he dragged the projects into, kept on this device; the rest follow, newest first. */
export const PROJECT_ORDER_KEY = "plot.home.projectOrder.v1";
export function readProjectOrder(): string[] {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(PROJECT_ORDER_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
export function writeProjectOrder(ids: readonly string[]): void {
  try {
    globalThis.localStorage?.setItem(PROJECT_ORDER_KEY, JSON.stringify(ids));
  } catch {
    /* Private mode: the order lasts the visit. */
  }
}
export function orderedHomeProjects(projects: readonly HomeProject[], order: readonly string[] = readProjectOrder()): HomeProject[] {
  const at = new Map(order.map((id, index) => [id, index] as const));
  return projects.map((project, index) => ({ project, index })).sort((a, b) => {
    const x = at.get(a.project.id);
    const y = at.get(b.project.id);
    if (x !== undefined && y !== undefined) return x - y;
    if (x !== undefined) return -1;
    if (y !== undefined) return 1;
    return a.index - b.index;
  }).map(({ project }) => project);
}

/** The rows a dragged document shows under Projects in the rail (Walkthru's): the projects it can move to. */
export function projectDropListHtml(projects: readonly HomeProject[]): string {
  if (!projects.length) return "";
  return `<div class="home-rail-drop" data-home-rail-drop role="group" aria-label="Move to project">
      ${orderedHomeProjects(sortedHomeProjects(projects)).map((project) => `<div class="home-rail-drop-row" data-home-drop-project="${esc(project.id)}">${icon("sFolder", 14)}<span>${esc(project.name)}</span></div>`).join("")}
    </div>`;
}
