import "../styles/home.css";
import { suiteAppOrigin } from "../suite/suite-config.ts";
import { isNightly } from "../document/nightly.ts";
import { crossAppDocumentUrl, crossAppImportUrl } from "./home-import.ts";
import { usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { isUuid } from "../document/suite-link.ts";
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { libraryWords } from "../sheet/typicals-pane.ts";
import { icon, type IconName } from "./icons.ts";

export { bindHomeLibrary, homeBlocksHtml, homeTypicalsHtml, libraryEntryMatches } from "./home-library.ts";

/**
 * Plot's Home, in Survey's order (KAL-907): Documents, Projects and Templates
 * first, as all three apps have them, then Plot's own Blocks and Typicals.
 */
const destinations = [
  ["documents", "Documents", "file"],
  ["projects", "Projects", "folder"],
  ["templates", "Templates", "clipboard"],
  ["blocks", "Blocks", "layers"],
  ["typicals", "Typicals", "layoutGrid"],
] as const satisfies readonly (readonly [string, string, IconName])[];

export type HomeDestination = (typeof destinations)[number][0] | "archive";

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
  return destinations.find(([key]) => key === id)?.[1] ?? "Archive";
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

export function homeNavHtml(selection: HomeDestination, profile?: HomeProfile, hosted = false): string {
  const button = (id: HomeDestination, label: string, glyph: Parameters<typeof icon>[0]) =>
    `<button type="button" class="home-nav-row" data-home-view="${id}" ${id === selection ? 'aria-current="page"' : ""}>${icon(glyph, 14)}<span>${label}</span></button>`;
  const email = profile?.email;
  const name = email?.split("@")[0]?.replace(/[._-]+/g, " ") || "Guest";
  const initials = name.split(" ").slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  const fill = avatarFill(profile?.userId || email || name);
  const nightly = isNightly();
  const switcher = `<nav class="home-switcher" aria-label="Switch app">
    <a href="${suiteAppOrigin("survey", nightly)}">Survey</a>
    <a href="${suiteAppOrigin("walkthru", nightly)}">Walkthru</a>
    <span aria-current="page">Plot</span>
  </nav>`;
  return `<aside class="home-side">
    ${switcher}
    <nav class="landing-nav home-nav" aria-label="Plot Home">${destinations.map(([id, label, glyph]) => button(id, label, glyph)).join("")}</nav>
    <div class="home-side-foot">
      <div class="home-desktop-archive">${button("archive", "Archive", "clock")}</div>
      <details class="home-profile">
        <summary aria-label="Account menu"><span class="home-avatar" style="background-color:${fill}" aria-hidden="true">${esc(initials)}</span><span><strong>${esc(name)}</strong><small>${profile?.online ? "Synced" : "On this device"}</small></span></summary>
        <div class="home-profile-menu">
          <button type="button" class="p-btn is-ghost" data-home-settings>Settings / Account</button>
          <button type="button" class="p-btn is-ghost" data-home-storage>Connected Storage</button>
          <div class="home-phone-archive">${button("archive", "Archive", "clock")}</div>
          ${hosted ? `<button type="button" class="p-btn is-ghost" data-download-browser-jobs>${icon("fileDown", 14)}Download my jobs as a file</button><span role="status" data-download-browser-jobs-status></span>` : ""}
          ${email ? '<button type="button" class="p-btn is-ghost" data-suite-sign-out>Sign out</button>' : '<button type="button" class="p-btn is-ghost" data-suite-sign-in>Sign in</button>'}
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

/** The Projects list pane: Survey's left card, the picked project filled. */
export function projectsHtml(projects: readonly HomeProject[], selectedId: string | null = null): string {
  return `<ul class="home-list" aria-label="Projects">
    ${sortedHomeProjects(projects).map((project) => `
      <li><button type="button" class="home-list-row" data-home-project="${esc(project.id)}" ${project.id === selectedId ? 'aria-current="true"' : ""}>
        <span class="home-list-ic">${icon("folder", 16)}</span>
        <span class="home-list-text"><span class="home-list-name">${esc(project.name)}</span><span class="home-list-meta">${project.count} ${project.count === 1 ? "document" : "documents"}</span></span>
      </button></li>`).join("")}
  </ul>`;
}
