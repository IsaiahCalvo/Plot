import { importMicrosoftLabel } from "./onedrive-modal.ts";
import { suiteAppOrigin } from "../suite/suite-config.ts";
import { isNightly } from "../document/nightly.ts";
import { crossAppDocumentUrl, crossAppImportUrl } from "./home-import.ts";
import { usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { withEdcBlockDefaults } from "../document/block-defaults.ts";
import { emptyDeviceCatalog } from "../document/device.ts";
import { isUuid } from "../document/suite-link.ts";
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { generatedColumn } from "../document/typical-drawing.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { libraryHay, libraryWords } from "../sheet/typicals-pane.ts";
import { compareTypicals, TYPICAL_KIND_INFO, typicalCode, type Typical } from "../document/typicals.ts";
import { blockFigureKey, figureSvg } from "../sheet/figures.ts";
import { currentLibrary } from "../sheet/typicals-library-client.ts";
import { icon } from "./icons.ts";

const destinations = [
  ["documents", "Documents", "file"],
  ["projects", "Projects", "folder"],
  ["templates", "Templates", "clipboard"],
  ["blocks", "Blocks", "layers"],
  ["typicals", "Typicals", "layoutGrid"],
] as const;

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

export function homeNavHtml(selection: HomeDestination, profile?: { email: string | null; online: boolean }): string {
  const button = (id: HomeDestination, label: string, glyph: Parameters<typeof icon>[0]) =>
    `<button type="button" class="p-btn is-ghost" data-home-view="${id}" ${id === selection ? 'aria-current="page"' : ""}>${icon(glyph, 16)}<span>${label}</span></button>`;
  const email = profile?.email;
  const name = email?.split("@")[0]?.replace(/[._-]+/g, " ") || "Guest";
  const nightly = isNightly();
  const switcher = `<nav class="home-switcher" aria-label="Switch app">
    <a href="${suiteAppOrigin("survey", nightly)}">Survey</a>
    <a href="${suiteAppOrigin("walkthru", nightly)}">Walkthru</a>
    <span aria-current="page">Plot</span>
  </nav>`;
  return `<aside class="home-rail">
    ${switcher}
    <nav class="landing-nav" aria-label="Plot Home">${destinations.map(([id, label, glyph]) => button(id, label, glyph)).join("")}</nav>
    <div class="home-rail-bottom">
      <div class="home-desktop-archive">${button("archive", "Archive", "clock")}</div>
      <details class="home-profile">
        <summary aria-label="Account menu"><span class="home-avatar">${esc(name.split(" ").slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase())}</span><span><strong>${esc(name)}</strong><small>${profile?.online ? "Synced" : "On this device"}</small></span></summary>
        <div class="home-profile-menu">
          <div class="home-phone-archive">${button("archive", "Archive", "clock")}</div>
          <button type="button" class="p-btn is-ghost" data-home-settings>Settings / Account</button>
          <button type="button" class="p-btn is-ghost" data-home-storage>Connected Storage</button>
          ${switcher}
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

export function homeCrossAppAssetsHtml(projectId: string, assets: readonly CrossAppAsset[], readOnly: boolean, query = ""): string {
  if (!isUuid(projectId)) return "";
  return assets.filter((asset) => libraryWords(query).every((word) => asset.name.toLowerCase().includes(word))).map((asset) => {
    const app = asset.app === "survey" ? "Survey" : "Walkthru";
    const href = (!readOnly || asset.app === "survey") && crossAppImportUrl(projectId, asset);
    const importAction = usesSurveyPdf(asset)
      ? `<button type="button" class="p-btn" data-home-survey-import="${esc(asset.id)}">Import into Plot</button>`
      : href ? `<a class="p-btn" href="${esc(href)}">Import into Plot</a>` : "";
    return `<li class="home-linked-row">
      <span class="home-linked-name">${icon("file", 16)}<span>${esc(asset.name)}</span><small>${app}</small></span>
      <div class="home-linked-actions">
        <a class="p-btn is-ghost" href="${esc(crossAppDocumentUrl(projectId, asset).href)}">Open in ${app}</a>
        ${importAction}
      </div></li>`;
  }).join("");
}

export function projectsHtml(projects: readonly HomeProject[]): string {
  return `<ul class="landing-list" aria-label="Projects">
    ${[...projects].sort((a, b) => (b.modifiedAt ?? "").localeCompare(a.modifiedAt ?? "") || a.name.localeCompare(b.name)).map((project) => `
      <li><button type="button" class="landing-row" data-home-project="${esc(project.id)}">
        <span class="landing-row-ic">${icon("folder", 16)}</span>
        <span class="landing-row-title">${esc(project.name)}</span>
        <span class="landing-row-meta"><span>${project.count} ${project.count === 1 ? "document" : "documents"}</span><span class="num">${project.modifiedAt ? esc(new Date(project.modifiedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })) : ""}</span></span>
        <span class="landing-row-go">${icon("enter", 14)}</span>
      </button></li>`).join("")}
  </ul>`;
}

function libraryHtml(name: string, categories: ReadonlyMap<string, string>, entries: string): string {
  return `<section data-home-library>
    <div class="home-library-tools">
      <label class="p-search">${icon("search", 14)}<span class="sr-only">Search ${name}</span><input type="search" data-library-search placeholder="Search ${name.toLowerCase()}" /></label>
      <div class="home-library-filters" role="group" aria-label="Filter ${name}">
        ${[["", "All"], ...categories].map(([id, label]) => `<button class="p-btn is-ghost" type="button" data-library-category="${esc(id!)}" aria-pressed="${!id}">${esc(label!)}</button>`).join("")}
      </div>
    </div>
    <ul class="home-library" aria-label="${name}">${entries}</ul>
    <p data-library-empty hidden role="status">No matching items.</p>
  </section>`;
}

export function libraryEntryMatches(entry: { category: string; search: string }, category: string, words: readonly string[]): boolean {
  return (!category || entry.category === category) && words.every((word) => entry.search.includes(word));
}

let previewObserver: IntersectionObserver | undefined;

function typicalPreview(typical: Typical): string {
  if (typical.drawing.kind === "image") {
    const { mimeType, bytesBase64 } = typical.drawing;
    return `<img src="data:${mimeType};base64,${esc(bytesBase64)}" alt="" decoding="async" />`;
  }
  const drawing = generatedColumn(typical);
  return drawing?.ok
    ? `<svg viewBox="0 0 ${drawing.column.box.w} ${drawing.column.box.h}" aria-hidden="true">${generatedColumnSvg({ x: 0, y: 0, scale: 1, column: drawing.column, typicalId: typical.id })}</svg>`
    : icon("sheet", 32);
}

function bindTypicalPreviews(section: ParentNode): void {
  const previews = section.querySelectorAll<HTMLElement>("[data-typical-preview]");
  if (!previews.length) return;
  const byId = new Map(currentLibrary().typicals.map((typical) => [typical.id, typical]));
  const draw = (node: HTMLElement): void => {
    const typical = byId.get(node.dataset.typicalPreview ?? "");
    if (typical && node.isConnected) node.innerHTML = typicalPreview(typical);
  };
  if (typeof IntersectionObserver === "undefined") {
    previews.forEach(draw);
    return;
  }
  previewObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (entry.target instanceof HTMLElement) draw(entry.target);
    }
  }, { rootMargin: "160px" });
  previews.forEach((node) => previewObserver?.observe(node));
}

export function bindHomeLibrary(root: ParentNode): void {
  previewObserver?.disconnect();
  for (const section of root.querySelectorAll<HTMLElement>("[data-home-library]")) {
    bindTypicalPreviews(section);
    const search = section.querySelector<HTMLInputElement>("[data-library-search]");
    const filters = section.querySelectorAll<HTMLButtonElement>("[data-library-category]");
    let category = "";
    const filter = () => {
      const words = libraryWords(search?.value ?? "");
      let count = 0;
      for (const entry of section.querySelectorAll<HTMLElement>("[data-library-entry]")) {
        entry.hidden = !libraryEntryMatches({
          category: entry.dataset.libraryEntry ?? "",
          search: entry.dataset.librarySearch ?? "",
        }, category, words);
        if (!entry.hidden) count++;
      }
      const empty = section.querySelector<HTMLElement>("[data-library-empty]");
      if (empty) empty.hidden = count > 0;
    };
    search?.addEventListener("input", filter);
    filters.forEach((button) => button.addEventListener("click", () => {
      category = button.dataset.libraryCategory ?? "";
      filters.forEach((entry) => entry.setAttribute("aria-pressed", String(entry === button)));
      filter();
    }));
    section.querySelectorAll<HTMLButtonElement>("[data-typical-open]").forEach((button) => {
      const dialog = button.parentElement?.querySelector("dialog");
      if (!dialog) return;
      button.addEventListener("click", () => {
        dialog.showModal();
        button.setAttribute("aria-expanded", "true");
      });
      dialog.addEventListener("close", () => {
        button.setAttribute("aria-expanded", "false");
        button.focus();
      });
    });
  }
}

export function homeBlocksHtml(): string {
  const stencil = withEdcBlockDefaults(emptyDeviceCatalog().stencil);
  const categories = new Map(stencil.categories.map((category) => [category.id, category.name]));
  const entries = [...stencil.blocks].sort((a, b) => a.name.localeCompare(b.name)).map((block) => {
    const label = categories.get(block.categoryId ?? "") ?? "";
    return `<li data-library-entry="${esc(block.categoryId ?? "")}" data-library-search="${esc(`${block.name} ${label}`.toLowerCase())}">
      <span class="home-library-icon" aria-hidden="true">${figureSvg(blockFigureKey(block))}</span>
      <span><strong>${esc(block.name)}</strong><small>${esc(label)}</small></span>
    </li>`;
  });
  return libraryHtml("Blocks", categories, entries.join(""));
}

export function homeTypicalsHtml(): string {
  const typicals = [...currentLibrary().typicals].sort(compareTypicals);
  const categories = new Map(typicals.map((typical) => [typical.kind, TYPICAL_KIND_INFO[typical.kind].label]));
  const entries = typicals.map((typical, index) => {
    const discipline = TYPICAL_KIND_INFO[typical.kind].label;
    const title = typical.subtitle || typical.title || discipline;
    const code = typicalCode(typical);
    return `<li class="home-typical" data-library-entry="${esc(typical.kind)}" data-library-search="${esc(libraryHay(typical))}">
      <button type="button" class="home-typical-open" data-typical-open aria-haspopup="dialog" aria-expanded="false" aria-controls="home-typical-${index}">
        <span><strong>${esc(title)}</strong><small class="home-typical-meta"><span>${esc(code)}</span><span class="home-typical-discipline">${esc(discipline)}</span></small></span>
        <span class="home-typical-chevron">${icon("chev", 16)}</span>
        <span class="home-typical-preview" data-typical-preview="${esc(typical.id)}">${icon("sheet", 32)}</span>
      </button>
      <dialog class="home-typical-details" id="home-typical-${index}" aria-labelledby="home-typical-title-${index}">
        <form method="dialog"><button class="p-btn" autofocus>Close</button></form>
        <h2 id="home-typical-title-${index}">${esc(title)}</h2>
        <p>${esc(code)} · ${esc(discipline)}</p>
        ${typical.title && typical.title !== title ? `<p>${esc(typical.title)}</p>` : ""}
        ${typical.parts.length ? `<ul>${typical.parts.map((part) =>
          `<li>${esc([part.maker, part.partNumber, part.description].filter(Boolean).join(" "))}</li>`).join("")}</ul>` : ""}
      </dialog>
    </li>`;
  });
  return libraryHtml("Typicals", categories, entries.join(""));
}

export function homeMicrosoftImportHtml(): string {
  return `<button type="button" class="p-btn" data-microsoft-import="home">${icon("file", 16)}${importMicrosoftLabel}</button>`;
}
