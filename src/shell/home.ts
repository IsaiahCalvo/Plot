import { withEdcBlockDefaults } from "../document/block-defaults.ts";
import { emptyDeviceCatalog } from "../document/device.ts";
import { isUuid } from "../document/suite-link.ts";
import { compareTypicals, TYPICAL_KIND_INFO, typicalCode } from "../document/typicals.ts";
import { blockFigureKey, figureSvg } from "../sheet/figures.ts";
import { currentLibrary } from "../sheet/typicals-library-client.ts";
import { icon } from "./icons.ts";

const destinations = [
  ["projects", "Projects", "folder"],
  ["documents", "Documents", "file"],
  ["templates", "Templates", "copy"],
  ["blocks", "Blocks", "layers"],
  ["typicals", "Typicals", "file"],
] as const;

export type HomeDestination = (typeof destinations)[number][0];

export function homeProjectId(search: string): string | null {
  const id = new URLSearchParams(search).get("project");
  return isUuid(id) ? id.toLowerCase() : null;
}

export function homeProjectMessage(account: { ready: boolean; email: string | null; online: boolean; problem: string }): string {
  if (!account.ready || (account.email && !account.online && !account.problem)) return "Loading shared project…";
  if (!account.email) return "Sign in to open this shared project.";
  if (!account.online) return "Plot couldn't load this shared project.";
  return "This account doesn't have access to this shared project.";
}

export function homeTitle(id: HomeDestination): string {
  return destinations.find(([key]) => key === id)?.[1] ?? "Projects";
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function homeNavHtml(selection: HomeDestination): string {
  return `<nav class="landing-nav" aria-label="Plot Home">
    ${destinations.map(([id, label, glyph]) =>
      `<button type="button" class="p-btn is-ghost" data-home-view="${id}" ${id === selection ? 'aria-current="page"' : ""}>
        ${icon(glyph, 16)}<span>${label}</span>
      </button>`).join("")}
  </nav>`;
}

export function sharedProjectsHtml(projects: readonly { id: string; name: string }[]): string {
  if (projects.length === 0) return "";
  return `<section aria-labelledby="shared-projects-heading" class="home-section">
    <h2 class="landing-subtitle" id="shared-projects-heading">Shared Projects</h2>
    <ul class="landing-list" aria-label="Shared Projects">
      ${[...projects].sort((a, b) => a.name.localeCompare(b.name)).map((project) => `
        <li><button type="button" class="landing-row" data-home-project="${esc(project.id)}">
          <span class="landing-row-ic">${icon("folder", 16)}</span>
          <span class="landing-row-title">${esc(project.name)}</span>
          <span class="landing-row-go">${icon("enter", 14)}</span>
        </button></li>`).join("")}
    </ul>
  </section>`;
}

export function homeBlocksHtml(): string {
  const stencil = withEdcBlockDefaults(emptyDeviceCatalog().stencil);
  const categories = new Map(stencil.categories.map((category) => [category.id, category.name]));
  return `<p class="landing-empty-note">These Blocks are included in new Plot projects.</p>
    <ul class="home-library" aria-label="Built-in Blocks">
      ${[...stencil.blocks].sort((a, b) => a.name.localeCompare(b.name)).map((block) => `
        <li>
          <span class="home-library-icon" aria-hidden="true">${figureSvg(blockFigureKey(block))}</span>
          <span><strong>${esc(block.name)}</strong><small>${esc(categories.get(block.categoryId ?? "") ?? "")}</small></span>
        </li>`).join("")}
    </ul>`;
}

export function homeTypicalsHtml(): string {
  return `<ul class="home-library" aria-label="Typicals library">
    ${[...currentLibrary().typicals].sort(compareTypicals).map((typical) => `
      <li><details>
        <summary><strong>${esc(typicalCode(typical))} · ${esc(typical.title || TYPICAL_KIND_INFO[typical.kind].label)}</strong></summary>
        ${typical.subtitle ? `<p>${esc(typical.subtitle)}</p>` : ""}
        ${typical.parts.length ? `<ul>${typical.parts.map((part) =>
          `<li>${esc([part.maker, part.partNumber, part.description].filter(Boolean).join(" "))}</li>`).join("")}</ul>` : ""}
      </details></li>`).join("")}
  </ul>`;
}
