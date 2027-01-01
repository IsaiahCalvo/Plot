import type { JobTemplateRow } from "../document/job-template-api.ts";
import { jobFromTemplate } from "../document/job-template.ts";
import { parsePlotValue, type PlotDocument } from "../document/model.ts";
import { openSaveJobTemplate } from "./job-template-save.ts";
import { homeSelectHtml, syncHomeSelects } from "./home-select.ts";
import { icon, type IconName } from "./icons.ts";
import { homeListSkeletonHtml, skeletonBlockHtml, skeletonHtml, skeletonWidth } from "./skeleton.ts";
import { fillHomePreviews, previewSlotHtml } from "./home-preview.ts";
import { homeEmptyStateHtml } from "./home-docs.ts";
import { countHtml, filterHomeRows, homeCount, homeListHeadHtml, libraryNoneHtml } from "./home-library.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { freeCopyName } from "../vendor/survey-feel/home/projectNameRules.js";
import { checkBoxHtml } from "./home-ledger.ts";
import { showHomeToast } from "./home-toast.ts";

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
    start.failed = failureWords("Plot can't read the job templates.", error);
  }
  start.loaded = true;
  if (start.picked && !start.rows.some((row) => row.name === start.picked)) start.picked = null;
  if (start.tab === "template" && !start.picked && start.rows.length > 0) start.picked = start.rows[0]!.name;
  const list = document.querySelector<HTMLElement>("[data-job-template-list]");
  if (list) list.outerHTML = listHtml();
  repaintHomeTemplates();
  const select = document.querySelector<HTMLSelectElement>("[data-create-template]");
  if (select) {
    select.innerHTML = templateOptions();
    syncHomeSelects();
  }
  syncTabCount();
}

const templateCategory = (row: JobTemplateRow): string => row.category ?? "General";

/** The template picked on Home's Templates page; null picks the first. */
let homePicked: string | null = null;

/** Select mode in the template list (KAL-1001 A102), as the project list's. */
const choosing = { on: false, names: new Set<string>(), busy: false };

export function pickHomeTemplate(name: string | null): void {
  if (choosing.on && name) {
    if (!choosing.names.delete(name)) choosing.names.add(name);
    repaintHomeTemplates();
    document.querySelector<HTMLElement>(`[data-home-template-pick="${CSS.escape(name)}"]`)?.focus({ preventScroll: true });
    return;
  }
  homePicked = name;
  repaintHomeTemplates();
}

/** The template he picked himself (a phone then shows its Preview alone, with Back). */
export function homePickedTemplate(): string | null {
  return homePicked;
}

/** "3 templates" once the list is in; empty (the band keeps its height) while it loads or failed. */
export function homeTemplatesCountText(): string {
  if (choosing.on) return `${choosing.names.size} selected`;
  return start.loaded && !start.failed ? homeCount(start.rows.length, "template") : "";
}

/** Home's Templates page drawn again in place, with its picture and the head's search kept. */
export function repaintHomeTemplates(): void {
  const home = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-home-templates]");
  if (!home) return;
  const count = document.querySelector<HTMLElement>('[data-home-page="templates"]')?.closest(".home-main")?.querySelector<HTMLElement>(".home-count");
  if (count) count.innerHTML = countHtml(homeTemplatesCountText());
  home.outerHTML = homeTemplatesHtml();
  fillHomePreviews(document);
  const page = document.querySelector<HTMLElement>("[data-home-page]");
  if (page) filterHomeRows(page);
}

function stopChoosing(): void {
  choosing.on = false;
  choosing.names.clear();
}

/** New template, then Select with Duplicate and Delete. A template here is this person's own, so there is no Share. */
function templatesHeadHtml(): string {
  const { on, names, busy } = choosing;
  const none = names.size === 0;
  const all = !none && names.size === start.rows.length;
  const tool = (act: string, glyph: IconName, label: string, danger = false) => `<button type="button" class="home-icon-btn home-count-btn${danger ? " is-danger" : ""}" data-templates-do="${act}" aria-label="${label}" data-tip="${none ? `Select something to ${label.toLowerCase()}` : label}"${none || busy ? " disabled" : ""}>${icon(glyph, 16)}</button>`;
  const bar = on ? `<span class="home-bulk-bar" role="toolbar" aria-label="Selected templates"><button type="button" class="home-icon-btn home-count-btn is-word" data-templates-all aria-label="${all ? "Select none" : "Select all"}">${all ? "None" : "All"}</button>${tool("duplicate", "sDuplicate", "Duplicate")}${tool("delete", "sTrash", "Delete", true)}</span>` : "";
  const select = `<button type="button" class="home-icon-btn home-count-btn home-select-btn${on ? " is-active" : ""}" data-templates-select aria-pressed="${on}" aria-label="${on ? "Done" : "Select"}" data-tip="${on ? "Done" : start.rows.length ? "Select" : "Nothing to select"}"${start.rows.length ? "" : " disabled"}>${icon(on ? "sListDone" : "sListChecks", 16)}</button>`;
  return homeListHeadHtml(`<button type="button" class="p-btn is-primary" data-home-new-template aria-label="New template">${icon("plus", 16)}${on ? "New" : "New template"}</button><span class="home-count-tools">${select}${bar}</span>`);
}

const templateWords = (count: number): string => `${count} ${count === 1 ? "template" : "templates"}`;

/** Duplicate or Delete the picked ones. Delete reads each first, so Undo can put it back. */
async function changeTemplates(act: string): Promise<void> {
  const names = start.rows.map((row) => row.name).filter((name) => choosing.names.has(name));
  if (choosing.busy || !names.length) return;
  choosing.busy = true;
  repaintHomeTemplates();
  const gone: { name: string; document: unknown }[] = [];
  let done = 0;
  let wrong: unknown = null;
  try {
    for (const name of names) {
      const { document: kept } = await call<{ document: unknown }>("/api/job-templates/open", { name });
      if (act === "delete") {
        await call("/api/job-templates/remove", { name });
        gone.push({ name, document: kept });
      } else {
        const copy = freeCopyName(name, start.rows.map((row) => row.name));
        start.rows = (await call<{ templates: JobTemplateRow[] }>("/api/job-templates/save", { name: copy, document: kept })).templates;
      }
      done += 1;
    }
  } catch (error) {
    wrong = error;
  }
  choosing.busy = false;
  if (!wrong) stopChoosing();
  await refreshJobTemplates();
  if (wrong) showHomeToast({ text: failureWords(`${done ? `${templateWords(done)} ${act === "delete" ? "deleted" : "copied"}. ` : ""}Plot couldn't ${act} the ${names.length - done === 1 ? "template" : "templates"}`, wrong), kind: "error" });
  else if (act !== "delete") showHomeToast({ text: done === 1 ? "Template copied." : `${done} templates copied.` });
  if (gone.length) showHomeToast({
    text: gone.length === 1 ? `Deleted “${gone[0]!.name}”` : `Deleted ${templateWords(gone.length)}`,
    undo: gone.length === 1 ? "one" : "many",
    action: { label: "Undo", run: () => void (async () => {
      try {
        for (const each of gone) await call("/api/job-templates/save", each);
      } catch (error) {
        showHomeToast({ text: failureWords("Plot couldn't bring the template back", error), kind: "error" });
      }
      await refreshJobTemplates();
    })() },
  });
}

function savedOn(iso: string): string {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? "" : at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** No template to pick: the big pane says so and how to make one, as Survey's and Walkthru's do; the list beside it stays quiet (KAL-1076). */
const noTemplatesHtml = (): string => homeEmptyStateHtml({ glyph: "sTemplate", line: "No templates yet", description: "Set up a job once, save it as a template, and start the next job from it.", action: { label: "New template", attr: "data-home-new-template" }, pad: 96 });

/** The picked template's Preview pane: its first floor plan as it prints, its facts, and Use template. */
function templatePreviewHtml(row: JobTemplateRow | undefined): string {
  if (!row) return `<aside class="home-preview" data-home-preview>${noTemplatesHtml()}</aside>`;
  const facts: [string, string][] = [["Pages", String(row.pages)], ["Group", templateCategory(row)], ["Saved", savedOn(row.savedAt)]];
  return `<aside class="home-preview" data-home-preview aria-label="${escapeHtml(row.name)}">
    <div class="home-preview-head"><button type="button" class="p-btn home-phone-only home-project-back" data-home-template-back aria-label="Back to templates">${icon("sChevRight", 12)}<span>Templates</span></button><span class="home-section-label">Preview</span></div>
    <h2 class="home-preview-title">${escapeHtml(row.name)}</h2>
    <p class="home-preview-meta">${row.pages} ${row.pages === 1 ? "page" : "pages"} · ${escapeHtml(templateCategory(row))}</p>
    ${previewSlotHtml({ kind: "template", name: row.name, savedAt: row.savedAt }, `${row.name}, first floor plan`)}
    <dl class="home-facts">${facts.filter(([, value]) => value).map(([term, value]) => `<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
    <div class="home-preview-actions"><button type="button" class="p-btn is-primary" data-home-template="${escapeHtml(row.name)}" aria-label="Use template ${escapeHtml(row.name)}">Use template</button></div>
    <p class="home-preview-hint">To make a template, press New template, or open a document and pick Save as job template… from its Menu button.</p>
  </aside>`;
}

/**
 * Home's Templates, laid out as Survey's (KAL-907): the templates on the
 * left, the picked one's Preview on the right with Use template.
 */
export function homeTemplatesHtml(picked: string | null = homePicked): string {
  const chosen = start.rows.find((row) => row.name === picked) ?? start.rows[0];
  const list = !start.loaded
    ? homeListSkeletonHtml(3, "Loading Templates…")
    : start.failed ? `<div class="home-pad"><p role="alert">${escapeHtml(start.failed)}</p><button type="button" class="p-btn" data-home-retry-templates>Try again</button></div>`
      : start.rows.length === 0 ? `<div class="home-phone-only">${noTemplatesHtml()}</div>`
        : `<ul class="home-list home-templates-list" aria-label="Job Templates">
            ${start.rows.map((row) => `<li data-library-entry="${escapeHtml(templateCategory(row))}" data-library-search="${escapeHtml(`${row.name} ${templateCategory(row)}`.toLowerCase())}" data-home-template-name="${escapeHtml(row.name.toLowerCase())}">
              <button type="button" class="home-list-row" data-home-template-pick="${escapeHtml(row.name)}" ${choosing.on ? `aria-pressed="${choosing.names.has(row.name)}" ` : ""}${(choosing.on ? choosing.names.has(row.name) : row.name === chosen?.name) ? 'aria-current="true"' : ""}>
                <span class="home-list-ic">${icon("sheet", 16)}</span>
                <span class="home-list-text"><span class="home-list-name">${escapeHtml(row.name)}</span><span class="home-list-meta">${row.pages} ${row.pages === 1 ? "page" : "pages"} · ${escapeHtml(templateCategory(row))}</span></span>
              </button>${choosing.on ? `<span class="home-project-check">${checkBoxHtml({ state: choosing.names.has(row.name) ? "true" : "false", label: `Select ${row.name}`, attr: `data-templates-check="${escapeHtml(row.name)}"` })}</span>` : ""}
            </li>`).join("")}
          </ul>${libraryNoneHtml("Templates", true)}`;
  return `<div class="home-panes${picked ? " is-drilled" : ""}" data-home-templates>
    <section class="home-card home-list-card" aria-label="Job Templates">${templatesHeadHtml()}<div class="home-list-body">${list}</div></section>
    <div class="home-card home-side-preview is-wide">${start.loaded && !start.failed && chosen ? templatePreviewHtml(chosen) : start.loaded && !start.failed ? templatePreviewHtml(undefined) : ""}</div>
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

export function jobTemplateStartHtml(hosted = false, forTemplate = false): string {
  if (hosted) {
    const label = forTemplate ? "Start from" : "Template (optional)";
    return `<div><span class="home-dialog-label" aria-hidden="true">${label}</span>${homeSelectHtml(`<select data-create-template>${templateOptions()}</select>`, label)}</div>`;
  }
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

/** A job template's own job, for Home's Preview pane (KAL-907). */
export async function jobTemplateDocument(name: string): Promise<PlotDocument> {
  const reply = await call<{ document: unknown }>("/api/job-templates/open", { name });
  return parsePlotValue(reply.document);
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
    const chose = target?.closest<HTMLElement>("[data-templates-select], [data-templates-all], [data-templates-check], [data-templates-do]");
    if (chose) {
      const { templatesCheck, templatesDo } = chose.dataset;
      if (templatesDo) {
        void changeTemplates(templatesDo);
        return;
      }
      if (templatesCheck) {
        if (!choosing.names.delete(templatesCheck)) choosing.names.add(templatesCheck);
      } else if (chose.matches("[data-templates-all]")) choosing.names = new Set(choosing.names.size === start.rows.length ? [] : start.rows.map((row) => row.name));
      else {
        const on = !choosing.on;
        stopChoosing();
        choosing.on = on;
      }
      repaintHomeTemplates();
      document.querySelector<HTMLElement>(templatesCheck ? `[data-templates-check="${CSS.escape(templatesCheck)}"]` : chose.matches("[data-templates-all]") ? "[data-templates-all]" : "[data-templates-select]")?.focus({ preventScroll: true });
      return;
    }
    // Leaving the page ends Select, as on the other lists.
    if (choosing.on && target?.closest("[data-home-view]")) {
      stopChoosing();
      repaintHomeTemplates();
    }
    const tab = target?.closest<HTMLElement>("[data-start-tab]");
    if (tab) {
      showTab(tab.dataset.startTab === "template" ? "template" : "blank");
      return;
    }
    if (target?.closest("[data-save-job-template]")) openSaveJobTemplate(() => (start.loaded = false));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !choosing.on || !document.querySelector("[data-home-templates]") || document.querySelector("[role=dialog][aria-modal=true]")) return;
    stopChoosing();
    repaintHomeTemplates();
    document.querySelector<HTMLElement>("[data-templates-select]")?.focus({ preventScroll: true });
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
