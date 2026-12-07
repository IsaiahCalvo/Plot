import "../styles/home.css";
import { importMicrosoftLabel } from "./onedrive-modal.ts";
import { SURVEY_ORIGIN, WALKTHRU_ORIGIN } from "../suite/suite-config.ts";
import type { CrossAppAsset } from "../suite/suite-transfer.ts";
import { isUuid } from "../document/suite-link.ts";
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { icon, type IconName } from "./icons.ts";

export { bindHomeLibrary, homeBlocksHtml, homeTypicalsHtml, libraryEntryMatches } from "./home-library.ts";

/**
 * Plot's Home, in Survey's order (KAL-907): Documents, Projects and Templates
 * first, as all three apps have them, then Plot's own Blocks and Typicals.
 */
const destinations = [
  ["documents", "Documents", "file"],
  ["projects", "Projects", "folder"],
  ["templates", "Templates", "copy"],
  ["blocks", "Blocks", "block"],
  ["typicals", "Typicals", "typical"],
] as const satisfies readonly (readonly [string, string, IconName])[];

export type HomeDestination = (typeof destinations)[number][0];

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
  return destinations.find(([key]) => key === id)?.[1] ?? "Documents";
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Survey's side menu: one row per place, the chosen one filled. */
export function homeNavHtml(selection: HomeDestination): string {
  return `<nav class="landing-nav home-nav" aria-label="Plot Home">
    ${destinations.map(([id, label, glyph]) =>
      `<button type="button" class="home-nav-row" data-home-view="${id}" ${id === selection ? 'aria-current="page"' : ""}>
        ${icon(glyph, 14)}<span>${label}</span>
      </button>`).join("")}
  </nav>`;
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

export function homeCrossAppAssetsHtml(projectId: string, assets: readonly CrossAppAsset[], readOnly: boolean): string {
  if (!assets.length || !isUuid(projectId)) return "";
  return (["survey", "walkthru"] as const).map((app) => {
    const items = assets.filter((asset) => asset.app === app);
    if (!items.length) return "";
    const survey = app === "survey";
    const name = survey ? "Survey" : "Walkthru";
    return `<section class="home-assets"><div class="home-section-label home-pad">${name} documents</div><ul class="home-rows">${items.map((asset) => {
      const url = new URL(survey ? "/" : `/survey-projects/${projectId}/walks/${asset.id}`, survey ? SURVEY_ORIGIN : WALKTHRU_ORIGIN);
      if (survey) url.search = new URLSearchParams({ project: projectId, doc: asset.id }).toString();
      const params = new URLSearchParams({ project: projectId });
      if (asset.transferId) params.set("transfer", asset.transferId);
      else if (!survey) params.set("walk", asset.id);
      const importLink = !readOnly && (asset.transferId || !survey)
        ? `<a class="p-btn" href="?${esc(params.toString())}">Import into Plot</a>` : "";
      return `<li class="home-asset-row"><span class="landing-row-ic">${icon("file", 16)}</span><span class="landing-row-title">${esc(asset.name)}</span><a class="p-btn" href="${esc(url.href)}">Open in ${name}</a>${importLink}</li>`;
    }).join("")}</ul></section>`;
  }).join("");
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

export function homeMicrosoftImportHtml(): string {
  return `<button type="button" class="p-btn" data-microsoft-import="home">${icon("file", 16)}${importMicrosoftLabel}</button>`;
}
