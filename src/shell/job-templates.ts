import type { JobTemplateRow } from "../document/job-template-api.ts";
import { jobFromTemplate } from "../document/job-template.ts";
import { parsePlotValue, type PlotDocument } from "../document/model.ts";
import { openSaveJobTemplate } from "./job-template-save.ts";
import { icon } from "./icons.ts";
import { skeletonBlockHtml, skeletonHtml, skeletonWidth } from "./skeleton.ts";

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * Job templates on screen (Rayon's Templates tab, Sep '26;
 * document/job-template.ts has what a template keeps):
 *
 * - New Project has two tabs, Blank and Job templates. A picked template
 *   gives the new job its Pages, Template, Layers and settings.
 * - The file menu's "Save as job template…" saves the open job as one.
 *
 * The tabs and the pick live here, so a repaint of the dialog (an error under
 * a field) keeps them.
 */

type StartTab = "blank" | "template";

const start: { tab: StartTab; picked: string | null; rows: readonly JobTemplateRow[]; loaded: boolean; failed: string } = {
  tab: "blank",
  picked: null,
  rows: [],
  loaded: false,
  failed: "",
};

async function call<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const reply = (await response.json()) as T & { error?: string };
  if (!response.ok) throw Object.assign(new Error(reply.error ?? `The Plot server answered ${response.status}`), { status: response.status });
  return reply;
}

/** New Project opens on Blank with nothing picked. */
export function resetJobTemplateStart(name?: string): void {
  start.tab = name ? "template" : "blank";
  start.picked = name ?? null;
}

/** The template New Project starts from, or null for a blank job. */
export function pickedJobTemplate(): string | null {
  return start.tab === "template" ? start.picked : null;
}

/** Read the list again and paint it into the open dialog. */
export async function refreshJobTemplates(): Promise<void> {
  try {
    const reply = await call<{ templates: JobTemplateRow[] }>("/api/job-templates");
    start.rows = reply.templates;
    start.failed = "";
  } catch (error) {
    start.failed = error instanceof Error ? error.message : "Plot can't read the job templates.";
  }
  start.loaded = true;
  if (start.picked && !start.rows.some((row) => row.name === start.picked)) start.picked = null;
  if (start.tab === "template" && !start.picked && start.rows.length > 0) start.picked = start.rows[0]!.name;
  const list = document.querySelector<HTMLElement>("[data-job-template-list]");
  if (list) list.outerHTML = listHtml();
  const home = document.querySelector<HTMLElement>("[data-home-templates]");
  if (home) home.outerHTML = homeTemplatesHtml();
  const select = document.querySelector<HTMLSelectElement>("[data-create-template]");
  if (select) select.innerHTML = templateOptions();
  syncTabCount();
}

const templateCategory = (row: JobTemplateRow): string => row.category ?? "General";

export function homeTemplatesHtml(): string {
  const categories = [...new Set(start.rows.map(templateCategory))].sort((a, b) => a.localeCompare(b));
  const rows = !start.loaded ? '<p role="status">Loading Templates…</p>'
    : start.failed ? `<p role="alert">${escapeHtml(start.failed)}</p><button type="button" class="p-btn" data-home-retry-templates>Try again</button>`
      : start.rows.length === 0 ? '<p class="landing-empty-note">No templates yet. Open a project and choose Save as job template in its menu.</p>'
        : `<ul class="landing-list home-templates-list" aria-label="Job Templates">
            ${start.rows.map((row) => `<li data-home-template-name="${escapeHtml(row.name.toLowerCase())}" data-home-template-category="${escapeHtml(templateCategory(row))}">
              <span class="home-template-preview">${icon("sheet", 24)}</span><span><strong>${escapeHtml(row.name)}</strong><small>${row.pages} ${row.pages === 1 ? "page" : "pages"} · ${escapeHtml(templateCategory(row))}</small></span>
              <button type="button" class="p-btn" data-home-template="${escapeHtml(row.name)}" aria-label="Use template ${escapeHtml(row.name)}">Use template</button>
            </li>`).join("")}
          </ul>`;
  return `<div data-home-templates>
    ${start.loaded && start.rows.length ? `<div class="home-library-tools"><label class="p-search">${icon("search", 14)}<span class="sr-only">Search Templates</span><input type="search" data-home-template-search placeholder="Search templates" /></label>
      <div class="home-library-filters" role="group" aria-label="Filter Templates">${["", ...categories].map((category) => `<button type="button" class="p-btn is-ghost" data-template-filter="${escapeHtml(category)}" aria-pressed="${!category}">${escapeHtml(category || "All")}</button>`).join("")}</div></div>` : ""}
    ${rows}<p data-home-template-empty hidden role="status">No matching templates.</p>
  </div>`;
}

function syncTabCount(): void {
  const count = document.querySelector<HTMLElement>("[data-job-template-count]");
  if (count) count.textContent = start.rows.length ? String(start.rows.length) : "";
}

function rowHtml(row: JobTemplateRow): string {
  const on = row.name === start.picked;
  return `<li><label class="job-template-row">
      <input type="radio" name="job-template" value="${escapeHtml(row.name)}" ${on ? "checked" : ""} />
      <span class="job-template-name">${escapeHtml(row.name)}</span>
      <span class="job-template-facts">${row.pages} ${row.pages === 1 ? "Page" : "Pages"}</span>
    </label></li>`;
}

function listHtml(): string {
  if (!start.loaded) {
    // Rows the size of the real ones while the list loads, in Survey's skeleton look (skeleton.ts):
    // still grey blocks for the radio, the name and the Page count, shown after a short wait.
    return skeletonHtml({
      tag: "ul",
      label: "Loading job templates…",
      className: "job-template-list is-loading",
      inner: [0, 1]
        .map((i) => `<li class="job-template-ghost" aria-hidden="true">${skeletonBlockHtml({ w: 14, h: 14, round: true })}${skeletonBlockHtml({ w: skeletonWidth(i, 0.7), h: 11 })}${skeletonBlockHtml({ w: 44, h: 9, className: "sk-end" })}</li>`)
        .join(""),
    }).replace("<ul ", "<ul data-job-template-list ");
  }
  if (start.failed) return `<p class="empty-note job-template-list" data-job-template-list role="alert">${escapeHtml(start.failed)}</p>`;
  if (start.rows.length === 0) {
    return `<p class="empty-note job-template-list" data-job-template-list>No job templates yet. To make one, open a Project you like and choose <strong>Save as job template</strong> in the file menu.</p>`;
  }
  return `<ul class="job-template-list" data-job-template-list role="radiogroup" aria-label="Job templates">${start.rows.map(rowHtml).join("")}</ul>`;
}

/** The two tabs at the top of New Project, and the list under Job templates. */
function templateOptions(): string {
  return '<option value="">Blank</option>' + start.rows.map((row) =>
    `<option value="${escapeHtml(row.name)}"${pickedJobTemplate() === row.name ? " selected" : ""}>${escapeHtml(row.name)}</option>`,
  ).join("");
}

export function jobTemplateStartHtml(hosted = false): string {
  if (hosted) return `<label>Template (optional)<select data-create-template>${templateOptions()}</select></label>`;
  const tab = (id: StartTab, label: string, extra = ""): string =>
    `<button type="button" class="stencil-tab" role="tab" id="start-tab-${id}" data-start-tab="${id}" aria-selected="${start.tab === id}" ${id === "template" ? `aria-controls="start-panel-template"` : ""}>${label}${extra}</button>`;
  return `
    <div class="stencil-tabs start-tabs" role="tablist" aria-label="Start from">
      ${tab("blank", "Blank")}${tab("template", "Job templates", ` <span class="tab-count" data-job-template-count>${start.rows.length || ""}</span>`)}
    </div>
    <div class="start-panel" id="start-panel-template" role="tabpanel" aria-labelledby="start-tab-template" data-start-panel="template" ${start.tab === "template" ? "" : "hidden"}>
      ${listHtml()}
      <span class="field-hint">The new Project gets the template's Pages, title block, Template, Layers and settings. Nothing is placed on the plans yet.</span>
    </div>`;
}

/** The new job from the picked template, with its own name, Systems and job number. */
export async function jobFromPickedTemplate(template: string, input: { name: string; systemsDescription?: string; jobNumber?: string }): Promise<PlotDocument> {
  const reply = await call<{ document: unknown }>("/api/job-templates/open", { name: template });
  return jobFromTemplate(parsePlotValue(reply.document), input);
}

function showTab(tab: StartTab): void {
  start.tab = tab;
  for (const button of document.querySelectorAll<HTMLElement>("[data-start-tab]")) button.setAttribute("aria-selected", String(button.dataset.startTab === tab));
  const panel = document.querySelector<HTMLElement>("[data-start-panel='template']");
  if (panel) panel.hidden = tab !== "template";
  if (tab === "template" && !start.loaded) void refreshJobTemplates();
}

let bound = false;

/** Once: the tabs, the pick, and the file menu's "Save as job template…". */
export function bindJobTemplates(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const tab = target?.closest<HTMLElement>("[data-start-tab]");
    if (tab) {
      showTab(tab.dataset.startTab === "template" ? "template" : "blank");
      return;
    }
    const category = target?.closest<HTMLButtonElement>("[data-template-filter]");
    if (category) {
      const home = category.closest("[data-home-templates]");
      home?.querySelectorAll("[data-template-filter]").forEach((button) => button.setAttribute("aria-pressed", String(button === category)));
      filterHomeTemplates(home);
      return;
    }
    if (target?.closest("[data-save-job-template]")) openSaveJobTemplate(() => (start.loaded = false));
  });
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches("[data-home-template-search]")) return;
    filterHomeTemplates(input.closest("[data-home-templates]"));
  });
  document.addEventListener("change", (event) => {
    if (event.target instanceof HTMLSelectElement && event.target.matches("[data-create-template]")) {
      resetJobTemplateStart(event.target.value || undefined);
      return;
    }
    const input = event.target instanceof HTMLInputElement ? event.target : null;
    if (input?.name === "job-template" && input.checked) start.picked = input.value;
  });
}

function filterHomeTemplates(home: Element | null): void {
  const query = home?.querySelector<HTMLInputElement>("[data-home-template-search]")?.value ?? "";
  const category = home?.querySelector<HTMLElement>('[data-template-filter][aria-pressed="true"]')?.dataset.templateFilter;
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let found = false;
  home?.querySelectorAll<HTMLElement>("[data-home-template-name]").forEach((row) => {
    row.hidden = Boolean(category && row.dataset.homeTemplateCategory !== category)
      || !words.every((word) => row.dataset.homeTemplateName?.includes(word));
    found ||= !row.hidden;
  });
  const empty = home?.querySelector<HTMLElement>("[data-home-template-empty]");
  if (empty) empty.hidden = found;
}
