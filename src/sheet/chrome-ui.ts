import { importMicrosoftLabel } from "../shell/onedrive-modal.ts";
import { FILE_ACCEPT } from "../shell/file-import.ts";
import type { PlotDocument, Section } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";
import { PLOT_NAME_MAX } from "../document/names.ts";
import { icon, renderIconSpriteHtml } from "../shell/icons.ts";
import type { PlotShareFacts } from "../document/plot-share.ts";
import { noteFromToastHtml } from "../shell/status-strip.ts";
import { keyText } from "../shell/keymap.ts";
import { nightlyRowHtml } from "../shell/nightly.ts";
import { landingSkeletonHtml } from "../shell/skeleton.ts";
import type { CrossAppAsset } from "../suite/suite-transfer.ts";
import { homeCrossAppAssetsHtml, homeBlocksHtml, homeNavHtml, homeTitle, homeTypicalsHtml, projectsHtml, type HomeProject, type HomeDestination } from "../shell/home.ts";
import { homeTemplatesHtml } from "../shell/job-templates.ts";

/**
 * What is left of version 1's chrome: the File menu, the two file dialogs, the
 * empty-desk copy, and the per-paint hook `main.ts` calls.
 *
 * Version 1's dark HUD pill, `More` menu, sheet picker, bottom tab row and
 * popover portal are gone. §2 gives every one of those a permanent address in
 * `src/shell/`, and the frame there is a real grid, so nothing needs measuring
 * and re-parenting after a paint any more. CH-1, CH-5, CH-6, CH-11.
 */

export type ChromeMenu = "file" | "sheets" | "layers" | "draw" | "notes" | "schedules" | "stencil" | "more";

export type ChromeOpen = {
  readonly file: boolean;
  readonly sheets: boolean;
  readonly layers: boolean;
  readonly draw: boolean;
  readonly notes: boolean;
  readonly schedules: boolean;
  readonly stencil: boolean;
  readonly more: boolean;
};

export const CHROME_CLOSED: ChromeOpen = {
  file: false,
  sheets: false,
  layers: false,
  draw: false,
  notes: false,
  schedules: false,
  stencil: false,
  more: false,
};

/** `desk.ts` still reads this to decide when a drag is thumb-sized. §2.8. */
export const TOOL_OVERFLOW_MAX_WIDTH = 720;

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function namedSectionsOf(document: PlotDocument): Section[] {
  return document.sections.filter((section) => section.title.length > 0);
}

export function sheetNeighbors(document: PlotDocument, selectedSheetId: string | null): {
  prev: string | null;
  next: string | null;
} {
  const sheets = allSheets(document);
  const index = sheets.findIndex((sheet) => sheet.id === selectedSheetId);
  if (index < 0) {
    return { prev: null, next: null };
  }
  return {
    prev: sheets[index - 1]?.id ?? null,
    next: sheets[index + 1]?.id ?? null,
  };
}

export function toggleChrome(open: ChromeOpen, menu: ChromeMenu): ChromeOpen {
  const next = { ...CHROME_CLOSED, stencil: menu === "stencil" ? !open.stencil : open.stencil };
  if (menu === "stencil") {
    return next;
  }
  next[menu] = !open[menu];
  return next;
}

export function isChromeMenu(value: string | undefined): value is ChromeMenu {
  return (
    value === "file" ||
    value === "sheets" ||
    value === "layers" ||
    value === "draw" ||
    value === "notes" ||
    value === "schedules" ||
    value === "stencil" ||
    value === "more"
  );
}

/**
 * §2.2 — the File menu: the whole-Project verbs and nothing else. Version 1's
 * File popover carried a second `Issue` button; the title bar owns that word
 * now, and one verb has one address. §3.
 */
export function renderFileMenuHtml(input: {
  open: boolean;
  projectName: string;
  renameName: string;
  renameError: string;
  busy: boolean;
}): string {
  return `
    <div class="tool-menu file-menu" data-file-menu>
      <div class="popover file-popover" role="menu" ${input.open ? "" : "hidden"}>
        <p class="popover-head">${escapeAttr(input.projectName)}</p>
        <form class="rename" id="rename-form">
          <label class="menu-field">Rename this Project
            <input id="rename" data-kind="file-name" maxlength="${PLOT_NAME_MAX}" value="${escapeAttr(input.renameName)}" autocomplete="off" />
            <span class="field-error">${escapeAttr(input.renameError)}</span>
          </label>
          <button type="submit" class="p-btn" id="rename-save" ${input.busy ? "disabled" : ""}>Rename</button>
        </form>
        <button type="button" class="menu-item" role="menuitem" data-rail-window="project">${icon("file")}<span>Project settings…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-save-job-template ${input.busy ? "disabled" : ""}>${icon("copy")}<span>Save as job template…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" id="save-plot" ${input.busy ? "disabled" : ""}>${icon("save")}<span>Save now</span><kbd>${keyText("save")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-add-sheet="B" ${input.busy ? "disabled" : ""}>${icon("plus")}<span>Add a Page</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-export aria-haspopup="dialog" ${input.busy ? "disabled" : ""}>${icon("fileDown")}<span>Export…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-microsoft-import="import" ${input.busy ? "disabled" : ""}>${icon("file")}<span>${importMicrosoftLabel}</span></button>
        <button type="button" class="menu-item" role="menuitem" data-import-field-changes ${input.busy ? "disabled" : ""}>${icon("file")}<span>Import field changes…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-import-walk ${input.busy ? "disabled" : ""}>${icon("file")}<span>Import job file (.kvjob)…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-purge ${input.busy ? "disabled" : ""}>${icon("eraser")}<span>Clean up unused items…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-return-home ${input.busy ? "disabled" : ""}>${icon("home")}<span>Home</span></button>
        <button type="button" class="menu-item" role="menuitem" data-empty-create ${input.busy ? "disabled" : ""}>${icon("file")}<span>New Project…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-another ${input.busy ? "disabled" : ""}>${icon("folder")}<span>Open another Project…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-open-shortcuts>${icon("keyboard")}<span>Keyboard shortcuts</span><kbd>${keyText("shortcuts")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-open-about>${icon("info")}<span>About Plot…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-rail-window="settings">${icon("settings")}<span>Settings…</span></button>
        ${nightlyRowHtml()}
      </div>
    </div>`;
}

export function renderCreateProjectDialogHtml(input: {
  title?: string;
  jobFolder: string;
  projectName: string;
  hosted?: boolean;
  site?: string;
  jobFolders: readonly string[];
  jobError: string;
  nameError: string;
  busy: boolean;
  /** Asked once here so they are not hidden in Title block mode (first-use ruling 2026-10-03). */
  systemsDescription?: string;
  jobNumber?: string;
  /** KAL-580: the "Share in" pick, when signed in to Survey. */
  shareHtml?: string;
  /** Blank or Job templates, and the list (src/shell/job-templates.ts). */
  startHtml?: string;
}): string {
  const jobOptions = input.jobFolders.map((name) => `<option value="${escapeAttr(name)}"></option>`).join("");
  return `
    <div class="dialog-backdrop" data-create-dialog>
      <div class="dialog create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-project-title">
        <h2 id="create-project-title">${escapeAttr(input.title ?? "New Project")}</h2>
        <form id="create-form">
          ${input.hosted ? "" : `<label>Job folder
            <span class="field-pick"><input id="job-folder" data-kind="file-name" list="job-folders" maxlength="${PLOT_NAME_MAX}" value="${escapeAttr(input.jobFolder)}" autocomplete="off" placeholder="Like Main Street Library" ${input.jobError ? `aria-invalid="true" aria-describedby="job-folder-error"` : ""} /><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
            ${input.jobError ? `<span class="field-error" id="job-folder-error" role="alert">${escapeAttr(input.jobError)}</span>` : ""}
          </label>
          <datalist id="job-folders">${jobOptions}</datalist>`}
          <label>Project name
            <input id="project-name" data-kind="file-name" maxlength="${PLOT_NAME_MAX}" value="${escapeAttr(input.projectName)}" placeholder="${input.hosted ? "Like Main Street Library" : "Same as the job folder"}" autocomplete="off" ${input.nameError ? `aria-invalid="true" aria-describedby="project-name-error"` : ""} />
            ${input.nameError ? `<span class="field-error" id="project-name-error" role="alert">${escapeAttr(input.nameError)}</span>` : ""}
          </label>
          ${input.hosted ? `<label>Site (optional)
            <input id="project-site" data-kind="name" value="${escapeAttr(input.site ?? "")}" autocomplete="off" />
          </label>${input.startHtml ?? ""}` : `${input.startHtml ?? ""}<label>Systems
            <input id="systems-description" data-kind="name" value="${escapeAttr(input.systemsDescription ?? "")}" placeholder="Like Access Control and Video Surveillance" autocomplete="off" />
            <span class="field-hint">Prints in every title block. You can change it later.</span>
          </label>
          <label>Job number (optional)
            <input id="job-number" data-kind="name" value="${escapeAttr(input.jobNumber ?? "")}" placeholder="Like 24-117" autocomplete="off" />
            <span class="field-hint">Prints only when you type one.</span>
          </label>`}${input.shareHtml ?? ""}
          <div class="dialog-actions">
            <button type="button" class="p-btn" data-create-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
            <button type="submit" class="p-btn is-primary" id="create" ${input.busy ? "disabled" : ""}>Create</button>
          </div>
        </form>
      </div>
    </div>`;
}

export function renderOpenPlotsDialogHtml(input: {
  plots: readonly LandingPlot[];
  /** The job list has not come back yet: skeleton rows, as Survey shows (skeleton.ts). */
  loading?: boolean;
  openPath: string | null;
  busy: boolean;
  sort?: LandingSort;
  canDelete?: boolean;
}): string {
  // The same rows as the Projects page, in its order: name, job folder, when it
  // was saved, and a damaged file marked before he picks it (critique 6, leftover a).
  const rows = sortedPlots(input.plots, input.sort).map((plot) => landingRowHtml(plot, plot.path === input.openPath, undefined, input.canDelete)).join("");
  return `
    <div class="dialog-backdrop" data-open-dialog>
      <div class="dialog open-dialog" role="dialog" aria-modal="true" aria-labelledby="open-plots-title">
        <h2 id="open-plots-title">Open a Project</h2>
        ${input.loading && !rows ? landingSkeletonHtml(4) : rows ? `<ul class="landing-list plots${input.canDelete ? " has-delete" : ""}" aria-label="Projects">${rows}</ul>` : `<p class="empty-note">No Projects yet. New Project makes one.</p>`}
        <div class="dialog-actions">
          <button type="button" class="p-btn" data-open-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
          ${rows || input.loading ? "" : `<button type="button" class="p-btn is-primary" data-open-create ${input.busy ? "disabled" : ""}>${icon("plus", 16)}New Project</button>`}
        </div>
      </div>
    </div>`;
}

/** An open Project with no Sheets yet. The landing has its own page below. */
export function renderEmptyDeskActionsHtml(_kind: "project"): string {
  return `
          <div class="desk-empty" data-empty-desk>
            <p class="desk-empty-note">This Project has no Pages yet.</p>
            <div class="desk-empty-actions">
              <button type="button" class="p-btn is-primary" data-add-sheet="B">Add Page</button>
            </div>
          </div>`;
}

/** §10 — the line inside an empty Viewport. */
export const EMPTY_VIEWPORT_COPY =
  "Drop a floor plan or data file here, or pick one.";

export function renderViewportEmptyHtml(): string {
  return `
    <div class="viewport-empty" data-viewport-empty>
      <div class="viewport-empty-card">
        <p>${EMPTY_VIEWPORT_COPY}</p>
        <label class="p-btn is-primary viewport-file-btn">Import plan or data
          <input type="file" class="sr-file" data-underlay-file accept="${FILE_ACCEPT}" />
        </label>
        <button type="button" class="p-btn" data-microsoft-import="import">${importMicrosoftLabel}</button>
      </div>
    </div>`;
}


export type LandingPlot = {
  name: string;
  path: string;
  jobFolder?: string;
  modifiedAt?: string;
  /** Why the file will not open; absent or null when it opens. */
  damage?: string | null;
  projectName?: string | null;
  projectLabel?: string;
  remote?: { id: string; available: boolean };
  /** Its id, where it is shared and its size, for Survey's job list (KAL-580). */
  share?: PlotShareFacts;
};

/** "Sep 29, 4:03 AM", or the time alone for today. */
function savedWhen(iso: string | undefined, now = new Date()): string {
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return at.toDateString() === now.toDateString() ? time : `${at.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${time}`;
}

/**
 * Signed in to Survey (KAL-580): which Survey Project each job is shared in,
 * and a Share button on each row. Absent when signed out.
 */
export type LandingSuite = {
  readonly sharedIn: (plot: LandingPlot) => string;
};

/** One Project row: its name, the job folder it lives in, when it was saved; a press opens it. */
function landingRowHtml(plot: LandingPlot, current = false, suite?: LandingSuite, canDelete = false, allowSend = false): string {
  const name = plot.projectName || plot.name.replace(/\.plt$/i, "");
  if (plot.remote) {
    return `<li class="landing-elsewhere-row" data-elsewhere-job="${escapeAttr(plot.remote.id)}">
      <span class="landing-row-ic">${icon("file", 16)}</span>
      <span class="landing-row-title">${escapeAttr(name)}</span>
      <span class="landing-row-meta"><span class="landing-row-job">${escapeAttr(plot.projectLabel ?? "")}</span><span class="landing-row-when num">${escapeAttr(savedWhen(plot.modifiedAt))}</span></span>
      <span class="landing-elsewhere-go">${plot.remote.available
        ? `<button type="button" class="p-btn is-ghost landing-copy" aria-label="Copy ${escapeAttr(name)} to this device" data-suite-copy="${escapeAttr(plot.remote.id)}">${icon("fileDown", 16)}Copy to this device</button>`
        : "File pending"}</span>
    </li>`;
  }
  const where = plot.projectLabel ? `${plot.projectLabel} · ${name}` : name;
  const damaged = Boolean(plot.damage);
  // A folder named as its Project says nothing new: at phone width the Saved time takes its line.
  const sameFolder = !plot.projectLabel && (plot.jobFolder ?? "").toLowerCase() === name.toLowerCase();
  const tip = damaged ? String(plot.damage) : where;
  const sharedIn = suite && !damaged ? suite.sharedIn(plot) : "";
  const badge = damaged
    ? `<span class="ip-badge is-error">Damaged</span>`
    : current
      ? `<span class="ip-badge">Open</span>`
      : sharedIn && sharedIn !== plot.projectLabel
        ? `<span class="ip-badge is-shared" data-tip="Shared in the Survey Project ${escapeAttr(sharedIn)}">${icon("users", 12)}${escapeAttr(sharedIn)}</span>`
        : "";
  // Row actions sit next to the Open button so each has its own keyboard stop.
  const share = suite && !damaged
    ? `<button type="button" class="landing-share${sharedIn ? " is-shared" : ""}" data-suite-share="${escapeAttr(plot.path)}" aria-label="Share ${escapeAttr(name)}" data-tip="${sharedIn ? `Shared in ${escapeAttr(sharedIn)}. Change where it is shared` : "Share in a Survey Project"}">${icon("users", 16)}</button>`
    : "";
  const remove = canDelete
    ? `<button type="button" class="landing-delete" data-delete-plot="${escapeAttr(plot.path)}" data-delete-plot-name="${escapeAttr(name)}" aria-label="Archive ${escapeAttr(name)}" data-tip="Archive ${escapeAttr(name)}">${icon("trash", 14)}</button>`
    : "";
  const send = damaged || !allowSend ? "" : `<details class="home-row-actions"><summary class="p-btn is-icon is-ghost" aria-label="Actions for ${escapeAttr(name)}">${icon("more", 16)}</summary><div><button type="button" class="menu-item" data-home-send="survey" data-path="${escapeAttr(plot.path)}">${icon("share", 16)}Send to Survey</button><button type="button" class="menu-item" data-home-send="walkthru" data-path="${escapeAttr(plot.path)}">${icon("share", 16)}Send to Walkthru</button></div></details>`;
  return `
          <li class="landing-document">
            <button type="button" class="landing-row${damaged ? " is-damaged" : ""}" data-open-path="${escapeAttr(plot.path)}" aria-label="Open ${escapeAttr(where)}${damaged ? `. ${escapeAttr(tip)}` : ""}" aria-current="${current ? "true" : "false"}" data-tip="${escapeAttr(tip)}">
              <span class="landing-row-ic">${icon(damaged ? "warn" : "file", 16)}</span>
              <span class="landing-row-name"><span class="landing-row-title">${escapeAttr(name)}</span>${badge}</span>
              <span class="landing-row-meta"><span class="landing-row-job${sameFolder ? " is-same" : ""}">${escapeAttr(plot.projectLabel ?? plot.jobFolder ?? "")}</span><span class="landing-row-when num">${escapeAttr(savedWhen(plot.modifiedAt))}</span></span>
              <span class="landing-row-go">${icon("enter", 14)}</span>
            </button>
            <div class="landing-document-actions">${share}${remove}${send}</div>
          </li>`;
}

/** The Projects page's order, as Rayon's home: the last saved first, or by name. */
export type LandingSort = "saved" | "name";

function sortedPlots(plots: readonly LandingPlot[], sort: LandingSort = "saved"): LandingPlot[] {
  // By the name the row shows, without .plt, so "School" comes before "School Annex" (UI audit 34).
  const shown = (plot: LandingPlot) => plot.projectName || plot.name.replace(/\.plt$/i, "");
  const byName = (a: LandingPlot, b: LandingPlot) => shown(a).localeCompare(shown(b)) || (a.jobFolder ?? "").localeCompare(b.jobFolder ?? "");
  const savedAt = (plot: LandingPlot) => (plot.modifiedAt ? Date.parse(plot.modifiedAt) || 0 : 0);
  return [...plots].sort(sort === "name" ? byName : (a, b) => savedAt(b) - savedAt(a) || byName(a, b));
}

/** The Projects whose name or job folder holds every word of the search. */
function matchingPlots(plots: readonly LandingPlot[], query: string): LandingPlot[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return plots.filter((plot) => {
    const text = `${plot.projectName || plot.name.replace(/\.plt$/i, "")} ${plot.projectLabel ?? plot.jobFolder ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The table under the Projects page's head: its column names and rows, or why none show. */
export function renderLandingResultsHtml(plots: readonly LandingPlot[], view: { sort: LandingSort; query: string; listTitle?: "Projects" | "Documents"; projectId?: string; crossAppAssets?: readonly CrossAppAsset[]; projectReadOnly?: boolean }, suite?: LandingSuite, canDelete = false): string {
  const title = view.listTitle ?? "Projects";
  const shown = sortedPlots(matchingPlots(plots, view.query), view.sort);
  const linked = view.projectId ? homeCrossAppAssetsHtml(view.projectId, view.crossAppAssets ?? [], Boolean(view.projectReadOnly), view.query) : "";
  if (shown.length === 0 && !linked) {
    if (!view.query.trim()) return `<p class="landing-empty-title">No ${title} yet</p>`;
    return `
        <div class="landing-empty">
          <p class="landing-empty-title">No ${title} match “${escapeAttr(view.query.trim())}”</p>
          <p class="landing-empty-note">Search looks in the document and project names.</p>
        </div>`;
  }
  // Each row hides a folder named as its Project; when every row does, the
  // column's head goes too, so no heading stands over a blank column (KAL-798).
  const anyFolder = shown.some((plot) => plot.jobFolder && plot.jobFolder.toLowerCase() !== plot.name.replace(/\.plt$/i, "").toLowerCase());
  return `
        <div class="landing-table-head has-send${view.projectId ? " is-project-documents" : ""}${suite ? " is-signed-in" : ""}${canDelete ? " has-delete" : ""}" aria-hidden="true">
          <div class="landing-cols"><span>Name</span><span class="landing-col-project">${title === "Documents" ? "Project" : anyFolder ? "Job folder" : ""}</span><span>Saved</span></div>
          <span class="landing-document-actions"></span>
        </div>
        <ul class="landing-list has-send${view.projectId ? " is-project-documents" : ""}${suite ? " is-signed-in" : ""}${canDelete ? " has-delete" : ""}" aria-label="${title}">${shown.map((plot) => landingRowHtml(plot, false, suite, canDelete, true)).join("")}${linked}
        </ul>`;
}

function landingListHtml(plots: readonly LandingPlot[], view: { sort: LandingSort; query: string; listTitle?: "Projects" | "Documents" }, suite?: LandingSuite, canDelete = false): string {
  if (plots.length === 0) {
    return `
        <div class="landing-empty">
          <p class="landing-empty-title">No ${view.listTitle === "Documents" ? "Documents" : "Projects"} yet</p>
          <p class="landing-empty-note">Start with New Project, or open a saved project.</p>
          <p class="landing-empty-actions">
            <button type="button" class="p-btn is-primary" data-landing-start="create">${icon("plus", 16)}New Project</button>
            <button type="button" class="p-btn" data-landing-start="open">${icon("folder", 16)}Open…</button>
          </p>
        </div>`;
  }
  return `<div class="landing-results" data-landing-results>${renderLandingResultsHtml(plots, view, suite, canDelete)}</div>`;
}

/** Search and the sort pick, in the page's head as on Rayon's home. */
function landingToolsHtml(view: { sort: LandingSort; query: string; listTitle: string }): string {
  const option = (value: LandingSort, label: string) => `<option value="${value}"${view.sort === value ? " selected" : ""}>${label}</option>`;
  return `
              <span class="landing-tools">
                <label class="p-search landing-search">${icon("search", 14)}<span class="sr-only">Search ${view.listTitle}</span>
                  <input type="search" data-landing-search placeholder="Search" value="${escapeAttr(view.query)}" autocomplete="off" spellcheck="false" />
                </label>
                <span class="pp-select landing-sort">${icon("sort", 14)}<select data-landing-sort aria-label="Sort ${view.listTitle}">${option("saved", "Last saved")}${option("name", "Name")}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
              </span>`;
}

/**
 * Before a Project is open there is nothing to put chrome around (§2.1), so
 * the landing is Rayon's own home, in Plot's words: a 48px bar with the one
 * blue New Project and a secondary Open, then every .plt the jobs folder holds.
 */
export function renderLandingDeskHtml(
  input: {
    toast?: string;
    plots?: readonly LandingPlot[];
    /** The job list has not come back yet: skeleton rows in the table's place (Survey's look, skeleton.ts). */
    loading?: boolean;
    sort?: LandingSort;
    query?: string;
    destination?: HomeDestination;
    profile?: { email: string | null; online: boolean };
    projects?: readonly HomeProject[];
    selectedProject?: { id: string; name: string };
    projectMessage?: string | null;
    projectReadOnly?: boolean;
    walkToReview?: boolean;
    transferToReview?: boolean;
    crossAppAssets?: readonly CrossAppAsset[];
    loadingWalk?: boolean;
    canDelete?: boolean;
    /** KAL-580: the bar's sign-in part, a note, the jobs shared from other computers, and the rows' shared names. */
    account?: { barHtml: string; noteHtml: string; afterHtml: string; projects?: readonly { id: string; name: string }[]; rows?: LandingSuite };
  } = {},
): string {
  const note = noteFromToastHtml(input.toast);
  const plots = input.plots ?? [];
  const destination = input.destination ?? (input.selectedProject ? "projects" : "documents");
  const isList = destination === "projects" || destination === "documents";
  const listTitle = destination === "documents" || input.selectedProject ? "Documents" as const : "Projects" as const;
  const view = { sort: input.sort ?? "saved", query: input.query ?? "", listTitle };
  const rows = plots.length + (input.crossAppAssets?.length ?? 0);
  const count = `${rows} ${rows === 1 ? listTitle.slice(0, -1) : listTitle}`;
  const projectIndex = destination === "projects" && !input.selectedProject;
  const projects = input.projects ?? [];
  const groups = projectIndex && projects.length ? projectsHtml(projects) : "";
  const list = () => input.selectedProject ? `<div data-landing-results>${renderLandingResultsHtml(plots, { ...view, projectId: input.selectedProject.id, crossAppAssets: input.crossAppAssets, projectReadOnly: input.projectReadOnly }, input.account?.rows, input.canDelete)}</div>` : input.loading && plots.length === 0
    ? landingSkeletonHtml()
    : plots.length === 0 && (input.selectedProject || groups || input.account?.afterHtml)
      ? (input.selectedProject && !input.account?.afterHtml ? '<p class="landing-empty-note">No Plot documents in this project yet.</p>' : "")
      : landingListHtml(plots, view, input.account?.rows, input.canDelete);
  return `
    <div class="desk-stack is-landing">
      ${renderIconSpriteHtml()}
      <div class="desk landing" data-desk="empty" tabindex="-1">
        <div class="landing-page" data-empty-desk>
          <header class="landing-bar">
            <span class="landing-brand"><span class="landing-product">Plot</span></span>
            <span class="landing-actions">
              ${typeof document !== "undefined" && "plotHosted" in document.documentElement.dataset ? `<button type="button" class="p-btn is-ghost" data-download-browser-jobs>Download my jobs as a file</button><span role="status" data-download-browser-jobs-status></span>` : ""}
              <button type="button" class="p-btn" data-empty-open>${icon("folder", 16)}Open…</button>
            </span>
          </header>
          <div class="landing-layout">
          ${homeNavHtml(destination, input.profile)}
          <main class="landing-body">
            ${input.selectedProject || input.projectMessage ? `<div class="home-back"><button type="button" class="p-btn is-ghost" data-home-view="projects">${icon("chevLeft", 14)}Projects</button></div>` : ""}
            <div class="landing-head${input.selectedProject ? " is-project" : ""}">
              <h1 class="landing-title" tabindex="-1">${escapeAttr(input.selectedProject?.name ?? homeTitle(destination))}</h1>
              ${isList && !projectIndex && !input.projectMessage && (plots.length > 0 || input.selectedProject) ? `<span class="landing-count num">${count}</span>${landingToolsHtml(view)}` : ""}
              <div class="home-head-actions">
                ${input.selectedProject ? `<button type="button" class="p-btn" data-home-access="${escapeAttr(input.selectedProject.id)}">${icon("users", 16)}Share / Access</button>` : ""}
                ${isList && !input.projectMessage && !input.projectReadOnly ? `<button type="button" class="p-btn is-primary" data-empty-create>${icon("plus", 16)}New / Import</button>` : ""}
              </div>
            </div>
            ${note ? `<p class="landing-note" data-kind="${escapeAttr(note.kind)}" role="status">${escapeAttr(note.text)}</p>` : ""}
            ${input.account?.noteHtml ?? ""}
            ${input.projectReadOnly ? '<p class="landing-empty-note">You can view this project. Ask an editor to add documents.</p>' : ""}
            ${input.walkToReview ? `<p class="landing-note"><button type="button" class="p-btn is-primary" data-review-walk ${input.loadingWalk ? "disabled" : ""}>${input.loadingWalk ? "Loading walkthrough…" : "Review walkthrough from Walkthru"}</button></p>` : ""}
            ${input.transferToReview ? `<p class="landing-note"><button type="button" class="p-btn is-primary" data-review-suite-transfer ${input.loadingWalk ? "disabled" : ""}>${input.loadingWalk ? "Loading package…" : "Review transfer"}</button></p>` : ""}
            ${input.projectMessage ? `<p class="landing-empty-note" role="status">${escapeAttr(input.projectMessage)}</p>`
              : destination === "archive" ? `<ul class="landing-list" aria-label="Archived documents">${plots.map((plot) => `<li class="home-archive-row"><span>${escapeAttr(plot.projectName || plot.name)}</span><button class="p-btn" data-home-restore="${escapeAttr(plot.path)}">Restore</button><button class="p-btn" data-delete-plot="${escapeAttr(plot.path)}" data-delete-plot-name="${escapeAttr(plot.projectName || plot.name)}">Delete permanently</button></li>`).join("")}</ul>${plots.length ? "" : '<p class="landing-empty-title">Nothing in Archive</p>'}`
              : isList ? `${groups || list()}${projectIndex ? "" : input.account?.afterHtml ?? ""}`
              : destination === "templates" ? homeTemplatesHtml()
                : destination === "blocks" ? homeBlocksHtml() : `<div data-home-typicals>${homeTypicalsHtml()}</div>`}
          </main>
          </div>
        </div>
      </div>
    </div>`;
}

/** Version 1 parked popovers on `body`. Nothing does that now; this sweeps up. */
export function clearPortaledPopovers(): void {
  if (typeof document === "undefined") {
    return;
  }
  document.querySelectorAll("body > .popover").forEach((node) => node.remove());
}

