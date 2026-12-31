import { KEEPS_NOTHING_WHY, keepsNothing } from "../shell/keeps-nothing.ts";
import { busyLabelHtml } from "../shell/busy-label.ts";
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
import { placeWords } from "../shell/desktop-words.ts";
import { homeLedgerSkeletonHtml, homeListSkeletonHtml, homeMoreRowsSkeletonHtml, homePreviewSkeletonHtml, landingSkeletonHtml } from "../shell/skeleton.ts";
import type { SuiteProject } from "../suite/suite-jobs.ts";
import { isUuid } from "../document/suite-link.ts";
import { countedProjects, projectActivityHtml, projectAppFilesHtml, projectEmptyHtml, projectFilesHeadHtml, projectHeadHtml, projectListHeadHtml, projectRole, projectTab, projectTabsHtml, projectTeamHtml, projectView, projectsHtml, shownProjects } from "../shell/home-project-page.ts";
import { homeLibraryCountHtml, homeLibraryPageHtml, homeLibraryTabsHtml, homeLibraryTitle } from "../shell/home-library-page.ts";
import { DOCS_VIEWS, docsNavHasActive, docsNavOpenNow, docsViewEmpty, type DocsCounts, type DocsView } from "../shell/home-docs-nav.ts";
import { ON_THIS_DEVICE, SIGN_IN_TO_OPEN, countHtml, sectionSwitchHtml, homeCount, homeBlocksHtml, homeLibraryCountText, homeListHeadHtml, homeNavHtml, homeTitle, homeTypicalsHtml, sharedList, templateTabsHtml, type HomeProfile, type HomeProject, type HomeDestination } from "../shell/home.ts";
import { homeTemplatesCountText, homeTemplatesHtml } from "../shell/job-templates.ts";
import { searchedFor, archiveMatches, archivePageHtml as archiveLedgerHtml, archiveSortHtml, archiveToolsHtml, type ArchiveView, bulkPaneHtml, docPreviewHtml, docRowHtml, docTileHtml, homeEmptyStateHtml, phoneMetaText, shortWhen, type RowLook } from "../shell/home-docs.ts";
import { phoneShowLabel, showButtonHtml } from "../shell/home-phone.ts";
import { bulkBarHtml, checkBoxHtml, COLUMN_LABEL, EDITED_CHOICES, LIST_DENSITIES, DEFAULT_COLUMNS, densityRow, filterButtonHtml, filterPopoverHtml, headCheckState, homeLedgerColumns, matchesHomeSearch, relativeTime, selectButtonHtml, viewButtonHtml, type HomeColumn, type HomeDensity, type HomeFilter } from "../shell/home-ledger.ts";
import { docKey } from "../shell/home-marks.ts";
import type { DocFacts } from "../shell/home-online.ts";
import { settingsWindowHtml } from "../shell/settings-window.ts";
import { plotBuild } from "../shell/build-id.ts";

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
  busy: boolean;
}): string {
  return `
    <div class="tool-menu file-menu" data-file-menu>
      <div class="popover file-popover" role="menu" ${input.open ? "" : "hidden"}>
        <p class="popover-head">${escapeAttr(input.projectName)}</p>
        <button type="button" class="menu-item" role="menuitem" data-menu-rename ${input.busy ? "disabled" : ""}>${icon("pencil")}<span>Rename…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-rail-window="project">${icon("projectSettings")}<span>Project settings…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-save-job-template ${input.busy ? "disabled" : ""}>${icon("copy")}<span>Save as job template…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" id="save-plot" ${input.busy ? "disabled" : ""}>${icon("save")}<span>Save now</span><kbd>${keyText("save")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-add-sheet="B" ${input.busy ? "disabled" : ""}>${icon("plus")}<span>Add a Page</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-export aria-haspopup="dialog" ${input.busy ? "disabled" : ""}>${icon("fileDown")}<span>Export…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-microsoft-import="import" ${input.busy ? "disabled" : ""}>${icon("oneDrive")}<span>${importMicrosoftLabel}</span></button>
        <button type="button" class="menu-item" role="menuitem" data-import-field-changes ${input.busy ? "disabled" : ""}>${icon("fieldChanges")}<span>Import field changes…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-import-walk ${input.busy ? "disabled" : ""}>${icon("importIn")}<span>Import job file (.kvjob)…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-purge ${input.busy ? "disabled" : ""}>${icon("eraser")}<span>Clean up unused items…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-return-home ${input.busy ? "disabled" : ""}>${icon("home")}<span>Home</span></button>
        <button type="button" class="menu-item" role="menuitem" data-empty-create ${input.busy ? "disabled" : ""}>${icon("folderPlus")}<span>New / Import…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-another ${input.busy ? "disabled" : ""}>${icon("folder")}<span>Open another Document…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-open-shortcuts>${icon("keyboard")}<span>Keyboard shortcuts</span><kbd>${keyText("shortcuts")}</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-open-about>${icon("info")}<span>About Plot…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-rail-window="settings">${icon("settings")}<span>Settings…</span></button>
        ${nightlyRowHtml()}
      </div>
    </div>`;
}

/**
 * New document in Home's own dialog (Survey's NewDocumentDialog, KAL-1001 A75): its frame, 24px x, 11px labels
 * and shared drop-downs. Template and Share in are Plot's own; Plot draws its own Pages, so it asks no page size.
 */
function hostedCreateHtml(input: Parameters<typeof renderCreateProjectDialogHtml>[0]): string {
  const off = input.busy ? " disabled" : "";
  return `
    <div class="dialog-backdrop home-create" data-create-dialog>
      <form id="create-form" class="home-dialog create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-project-title" style="width:400px">
        <div class="home-dialog-head"><div class="home-dialog-heading"><h2 class="home-dialog-title" id="create-project-title">${escapeAttr(input.title ?? "New blank document")}</h2></div><button type="button" class="home-dialog-x" data-create-cancel aria-label="Close" data-tip="Close"${off}>${icon("sClose", 13)}</button></div>
        <div class="home-dialog-body">
          <label><span class="home-dialog-label">${input.forTemplate ? "Template name" : "Name"}</span>
            <input id="project-name" class="home-dialog-field" data-kind="file-name" maxlength="${PLOT_NAME_MAX}" value="${escapeAttr(input.projectName)}" placeholder="Like Main Street Library" autocomplete="off" ${input.nameError ? `aria-invalid="true" aria-describedby="project-name-error"` : ""} />
            ${input.nameError ? `<span class="field-error" id="project-name-error" role="alert">${escapeAttr(input.nameError)}</span>` : ""}
          </label>
          <label><span class="home-dialog-label">Site (optional)</span>
            <input id="project-site" class="home-dialog-field" data-kind="name" value="${escapeAttr(input.site ?? "")}" autocomplete="off" />
          </label>
          ${input.startHtml ?? ""}${input.shareHtml ?? ""}
        </div>
        <div class="home-dialog-foot"><button type="button" class="home-dialog-btn" data-create-cancel${off}>Cancel</button><button type="submit" class="home-dialog-btn is-primary" id="create"${off}>${busyLabelHtml("Create", "Creating…", Boolean(input.busy))}</button></div>
      </form>
    </div>`;
}

export function renderCreateProjectDialogHtml(input: {
  title?: string;
  /** Making a job template: the words say so. */
  forTemplate?: boolean;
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
  if (input.hosted) return hostedCreateHtml(input);
  const jobOptions = input.jobFolders.map((name) => `<option value="${escapeAttr(name)}"></option>`).join("");
  return `
    <div class="dialog-backdrop" data-create-dialog>
      <div class="dialog create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-project-title">
        <h2 id="create-project-title">${escapeAttr(input.title ?? "New Document")}</h2>
        <form id="create-form">
          <label>Job folder
            <span class="field-pick"><input id="job-folder" data-kind="file-name" list="job-folders" maxlength="${PLOT_NAME_MAX}" value="${escapeAttr(input.jobFolder)}" autocomplete="off" placeholder="Like Main Street Library" ${input.jobError ? `aria-invalid="true" aria-describedby="job-folder-error"` : ""} /><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
            ${input.jobError ? `<span class="field-error" id="job-folder-error" role="alert">${escapeAttr(input.jobError)}</span>` : ""}
          </label>
          <datalist id="job-folders">${jobOptions}</datalist>
          <label>${input.forTemplate ? "Template name" : "Document name"}
            <input id="project-name" data-kind="file-name" maxlength="${PLOT_NAME_MAX}" value="${escapeAttr(input.projectName)}" placeholder="Same as the job folder" autocomplete="off" ${input.nameError ? `aria-invalid="true" aria-describedby="project-name-error"` : ""} />
            ${input.nameError ? `<span class="field-error" id="project-name-error" role="alert">${escapeAttr(input.nameError)}</span>` : ""}
          </label>
          ${input.startHtml ?? ""}<label>Systems
            <input id="systems-description" data-kind="name" value="${escapeAttr(input.systemsDescription ?? "")}" placeholder="Like Access Control and Video Surveillance" autocomplete="off" />
            <span class="field-hint">Prints in every title block. You can change it later.</span>
          </label>
          <label>Job number (optional)
            <input id="job-number" data-kind="name" value="${escapeAttr(input.jobNumber ?? "")}" placeholder="Like 24-117" autocomplete="off" />
            <span class="field-hint">Prints only when you type one.</span>
          </label>${input.shareHtml ?? ""}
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
        <h2 id="open-plots-title">Open a Document</h2>
        ${input.loading && !rows ? landingSkeletonHtml(4) : rows ? `<ul class="landing-list plots${input.canDelete ? " has-delete" : ""}" aria-label="Documents">${rows}</ul>` : `<p class="empty-note">No Documents yet. New Document makes one.</p>`}
        <div class="dialog-actions">
          <button type="button" class="p-btn" data-open-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
          ${rows || input.loading ? "" : `<button type="button" class="p-btn is-primary" data-open-create ${input.busy ? "disabled" : ""}>${icon("plus", 16)}New Document</button>`}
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
  /** The file's size in bytes, for Home's Size column; absent for a job on another computer. */
  bytes?: number;
  /** When the job was made (its project's createdAt): Home's Created column (KAL-907 round 4). */
  createdAt?: string;
  /** When this person last opened it on this device: Home's Last opened column. */
  openedAt?: string;
  /** This person's labels on it (home-marks.ts). */
  labels?: readonly string[];
  /** What its row can do: rename, lock, archive, keep offline (home-online.ts). */
  facts?: DocFacts;
  /** Whose it is, for a project's Owner column (KAL-1001). */
  owner?: { readonly name: string; readonly id: string; readonly face?: string } | null;
  /** In Archive only: this row is a whole project, by its id (KAL-1001 E80). */
  archivedProject?: string;
};

/** "Sep 29, 4:03 AM", or the time alone for today. */
function savedWhen(iso: string | undefined, now = new Date()): string {
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  // A job from another year says which: "Dec 30, 5:20 PM" of last year read as yesterday.
  if (at.getFullYear() !== now.getFullYear()) return at.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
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
function landingRowHtml(plot: LandingPlot, current = false, suite?: LandingSuite, canDelete = false): string {
  const name = plot.projectName || plot.name.replace(/\.plt$/i, "");
  if (plot.remote) {
    return `<li class="landing-elsewhere-row" data-elsewhere-job="${escapeAttr(plot.remote.id)}">
      <span class="landing-row-ic home-thumb is-icon">${icon("file", 16)}</span>
      <span translate="no" class="landing-row-title">${escapeAttr(name)}</span>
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
      : sharedIn
        ? `<span class="ip-badge is-shared">${icon("users", 12)}${escapeAttr(sharedIn)}</span>`
        : "";
  // A button can't sit inside the row's button: Share and Delete are its neighbours, laid over the row's right end.
  const share = suite && !damaged
    ? `<button type="button" class="landing-share${sharedIn ? " is-shared" : ""}" data-suite-share="${escapeAttr(plot.path)}" aria-label="${sharedIn ? `Shared in ${escapeAttr(sharedIn)}. Change where ${escapeAttr(name)} is shared` : `Share ${escapeAttr(name)}`}">${icon("users", 16)}</button>`
    : "";
  const remove = canDelete
    ? `<button type="button" class="landing-delete" data-delete-plot="${escapeAttr(plot.path)}" data-delete-plot-name="${escapeAttr(name)}" aria-label="Delete ${escapeAttr(name)}">${icon("trash", 14)}</button>`
    : "";
  return `
          <li>
            <button type="button" class="landing-row${damaged ? " is-damaged" : ""}" data-open-path="${escapeAttr(plot.path)}" aria-label="Open ${escapeAttr(where)}${damaged ? `. ${escapeAttr(tip)}` : ""}" aria-current="${current ? "true" : "false"}"${damaged ? ` data-tip="${escapeAttr(tip)}"` : ""}>
              <span class="landing-row-ic">${icon(damaged ? "warn" : "file", 16)}</span>
              <span class="landing-row-name"><span translate="no" class="landing-row-title">${escapeAttr(name)}</span>${badge}</span>
              <span class="landing-row-meta"><span class="landing-row-job${sameFolder ? " is-same" : ""}">${escapeAttr(plot.projectLabel ?? plot.jobFolder ?? "")}</span><span class="landing-row-when num">${escapeAttr(savedWhen(plot.modifiedAt))}</span></span>
            </button>${share}${remove}
          </li>`;
}

/**
 * The Documents ledger's sorts, Survey's heads (homeLibrary.js HOME_SORTS):
 * File (name), Project, Last opened, Created, Last edited ("saved", the
 * file's modified time) and Size.
 */
export type LandingSort = "saved" | "name" | "project" | "size" | "opened" | "created" | "pages";
export type LandingSortDir = "asc" | "desc";

/** A head's first direction when picked, as Survey's: newest and biggest first, names A to Z. */
export function firstSortDir(sort: LandingSort): LandingSortDir {
  return sort === "name" || sort === "project" ? "asc" : "desc";
}

/** A sort key from a head's data attribute; anything else is Last edited. */
export function landingSortKey(value: string | undefined): LandingSort {
  return value === "name" || value === "project" || value === "size" || value === "opened" || value === "created" || value === "pages" ? value : "saved";
}

/** A column's sort key: Last edited sorts by the saved time, Labels do not sort. */
function columnSort(key: HomeColumn): LandingSort | null {
  return key === "edited" ? "saved" : key === "labels" || key === "owner" ? null : key;
}

function sortedPlots(plots: readonly LandingPlot[], sort: LandingSort = "saved", dir: LandingSortDir = firstSortDir(sort)): LandingPlot[] {
  // By the name the row shows, without .plt, so "School" comes before "School Annex" (UI audit 34).
  const shown = (plot: LandingPlot) => plot.projectName || plot.name.replace(/\.plt$/i, "");
  const byName = (a: LandingPlot, b: LandingPlot) => shown(a).localeCompare(shown(b)) || (a.jobFolder ?? "").localeCompare(b.jobFolder ?? "");
  const time = (iso: string | undefined) => (iso ? Date.parse(iso) || 0 : 0);
  const savedAt = (plot: LandingPlot) => time(plot.modifiedAt);
  const project = (plot: LandingPlot) => plot.projectLabel ?? plot.jobFolder ?? "";
  const sign = dir === "asc" ? 1 : -1;
  // Never opened (or no date): after every dated one in either direction, as Survey's sortHomeRows.
  const dated = (at: (plot: LandingPlot) => number) => (a: LandingPlot, b: LandingPlot) => {
    const x = at(a);
    const y = at(b);
    if (!x && !y) return byName(a, b);
    if (!x) return 1;
    if (!y) return -1;
    return sign * (x - y) || byName(a, b);
  };
  const by: (a: LandingPlot, b: LandingPlot) => number =
    sort === "name" ? (a, b) => sign * byName(a, b)
      : sort === "project" ? (a, b) => sign * project(a).localeCompare(project(b)) || byName(a, b)
        : sort === "size" ? (a, b) => sign * ((a.bytes ?? -1) - (b.bytes ?? -1)) || byName(a, b)
          : sort === "pages" ? (a, b) => sign * ((a.share?.sheets ?? -1) - (b.share?.sheets ?? -1)) || byName(a, b)
          : sort === "opened" ? dated((plot) => time(plot.openedAt))
            : sort === "created" ? dated((plot) => time(plot.createdAt))
              : (a, b) => sign * (savedAt(a) - savedAt(b)) || byName(a, b);
  return [...plots].sort(by);
}

/** The documents whose name, project or labels hold every word of the search ("Search documents and labels"). */
export function matchingPlots(plots: readonly LandingPlot[], query: string): LandingPlot[] {
  return plots.filter((plot) => matchesHomeSearch(`${plot.projectName || plot.name.replace(/\.plt$/i, "")} ${plot.projectLabel ?? plot.jobFolder ?? ""}`, plot.labels ?? [], query));
}

/** Export just the displayed fields, never local file paths or sharing metadata. */
export function documentListCsv(plots: readonly LandingPlot[], view: { query: string; sort: LandingSort; dir: LandingSortDir }): string {
  const cell = (value: string) => {
    const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const rows = sortedPlots(matchingPlots(plots, view.query), view.sort, view.dir).map((plot) => [
    plot.projectName || plot.name.replace(/\.plt$/i, ""),
    plot.projectLabel ?? plot.jobFolder?.split(/[\\/]/).filter(Boolean).pop() ?? "",
    plot.createdAt ?? "",
    plot.openedAt ?? "",
    plot.modifiedAt ?? "",
    String(plot.bytes ?? ""),
    (plot.labels ?? []).join(", "),
  ].map(cell).join(","));
  return "\uFEFFFile,Project,Created,Last opened,Last edited,Size (bytes),Labels\r\n" + rows.join("\r\n");
}

/** "Documents 2026-11-12.csv", the name all three apps give this file (Survey's registerCsvName). */
export function documentListName(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `Documents ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.csv`;
}

/** Survey's sorts in its order (homeLibrary.js HOME_SORTS, matrix 21): Pages is the drawing's sheet count. */
export const sortLabels = { name: "File", project: "Project", opened: "Last opened", created: "Created", saved: "Last edited", pages: "Pages", size: "Size" } as const;

function documentActionsHtml(view: LandingInput, empty: boolean): string {
  const sort = view.sort ?? "saved";
  const disabled = empty ? " disabled" : "";
  return `<button type="button" class="p-btn home-export-list" data-export-list aria-label="Export list" data-tip="Export the list as a CSV"${disabled}>${icon("fileCsv", 12)}<span>Export list</span></button>
    ${showButtonHtml(phoneShowLabel({
      view: view.docsView ?? "all",
      views: DOCS_VIEWS,
      pickedLabel: view.filter?.labels.length === 1 ? view.filter.labels[0]! : view.filter?.labels.length ? `${view.filter.labels.length} labels` : null,
      projects: view.filterProjects ?? [],
      pickedProjects: view.filter?.projects ?? [],
      edited: view.filter?.edited ?? "any",
      editedChoices: EDITED_CHOICES,
      sorts: Object.entries(sortLabels),
      sort,
    }), Boolean(view.loading && empty))}
    <button type="button" class="p-btn is-primary" data-empty-create aria-haspopup="dialog">${icon("sPlus", 11)}New / Import</button>`;
}

/**
 * How the Documents list is drawn (KAL-907 round 4): the columns he keeps
 * (Filter → Columns), the list's width (columns drop as it narrows), the
 * view (Tiles, Compact, Medium or Large list), and Select mode with what is
 * ticked (by row key, home-marks.ts docKey).
 */
export type LedgerExtras = {
  readonly columns: readonly HomeColumn[];
  readonly listWidth?: number;
  readonly density: HomeDensity;
  readonly selectMode: boolean;
  readonly selected: ReadonlySet<string>;
  /** A project's own files (KAL-1001): Name, Owner and Edited; the page's heading holds the view switch. */
  readonly project?: { readonly viewer: boolean };
};

export const NO_EXTRAS: LedgerExtras = { columns: DEFAULT_COLUMNS, density: "medium", selectMode: false, selected: new Set() };

/** The columns that fit and the grid's template, for the rows, their head and their skeleton alike. */
export function ledgerLayout(extras: LedgerExtras = NO_EXTRAS): { keys: HomeColumn[]; template: string } {
  return homeLedgerColumns({ width: extras.listWidth, visible: extras.columns, thumb: densityRow(extras.density).thumb, project: Boolean(extras.project) });
}

/**
 * The Documents ledger's column heads, Survey's (DocumentsLedger.jsx, round
 * 4): the select column (the select-all box in Select mode), the picture's,
 * File, then each column that is shown and fits, each sorting on a click (a
 * second click turns it round; Labels does not sort), and in the ⋯ column
 * the view switcher. The sorted one is brighter and shows ↓ or ↑ after it.
 * A project's own files are in name order under plain heads, as Survey's.
 */
export function ledgerHeadHtml(view: { sort: LandingSort; dir?: LandingSortDir }, extras: LedgerExtras = NO_EXTRAS, order: readonly string[] = []): string {
  const dir = view.dir ?? firstSortDir(view.sort);
  const head = (key: LandingSort, label: string) =>
    extras.project ? `<span class="home-col-label">${label}</span>` : `<button type="button" class="home-col-sort" data-landing-sort-key="${key}" aria-pressed="${view.sort === key}">${label}${view.sort === key ? `<span class="home-col-arrow" aria-hidden="true">${dir === "asc" ? "↑" : "↓"}</span>` : ""}</button>`;
  const { keys } = ledgerLayout(extras);
  const check = extras.selectMode && order.length
    ? checkBoxHtml({ state: headCheckState(order, extras.selected), label: headCheckState(order, extras.selected) === "true" ? "Select none" : "Select all documents", attr: "data-home-check-all" })
    : "";
  const cols = keys.map((key) => {
    const sort = columnSort(key);
    return `<span class="home-c-${key}">${sort ? head(sort, extras.project && key === "edited" ? "Edited" : COLUMN_LABEL[key]) : `<span class="home-col-label">${COLUMN_LABEL[key]}</span>`}</span>`;
  }).join("");
  return `<div class="home-cols home-doc-grid" role="presentation"><span class="home-c-check">${check}</span><span class="home-c-thumb"></span><span class="home-c-file">${head("name", extras.project ? "Name" : "File")}</span>${cols}<span class="home-c-more">${extras.project ? "" : viewButtonHtml(extras.density)}</span></div>`;
}

/** Tiles have no columns to head: the head is a row of sorts, then the view switcher (Survey's). */
function tilesHeadHtml(view: { sort: LandingSort; dir?: LandingSortDir }, extras: LedgerExtras): string {
  const dir = view.dir ?? firstSortDir(view.sort);
  const sorts = (["name", "opened", "created", "saved", "pages", "size"] as const).map((key) =>
    `<button type="button" class="home-col-sort" data-landing-sort-key="${key}" aria-pressed="${view.sort === key}">${sortLabels[key]}${view.sort === key ? `<span class="home-col-arrow" aria-hidden="true">${dir === "asc" ? "↑" : "↓"}</span>` : ""}</button>`).join("");
  return `<div class="home-cols home-tiles-head" role="presentation"><span class="home-tiles-sorts"><span class="home-tiles-sort-by">Sort by</span>${sorts}</span><span class="home-c-more">${viewButtonHtml(extras.density)}</span></div>`;
}

/** A tile's line of detail, Survey's tileMeta: the sorted date when sorting by one, else Project · Last edited. */
function tileMeta(plot: LandingPlot, sort: LandingSort): string {
  if (sort === "opened" && plot.openedAt) return `Opened ${relativeTime(plot.openedAt).toLowerCase()}`;
  if (sort === "created" && plot.createdAt) return `Created ${relativeTime(plot.createdAt).toLowerCase()}`;
  return [plot.projectLabel ?? "", relativeTime(plot.modifiedAt)].filter(Boolean).join(" · ");
}

/** The ledger's rows, or why none show. Search and sort redraw only this, so the field keeps the cursor. */
export function renderLandingResultsHtml(
  plots: readonly LandingPlot[],
  view: { sort: LandingSort; dir?: LandingSortDir; query: string; listTitle?: "Projects" | "Documents"; picked?: string | null; openPath?: string | null; extras?: LedgerExtras },
  suite?: LandingSuite,
  canDelete = false,
): string {
  const title = view.listTitle ?? "Documents";
  const extras = view.extras ?? NO_EXTRAS;
  const shown = extras.project ? sortedPlots(matchingPlots(plots, view.query), "name") : sortedPlots(matchingPlots(plots, view.query), view.sort, view.dir);
  const heads = extras.density === "tiles" && extras.project ? "" : null;
  if (shown.length === 0) {
    if (extras.project && !plots.length) return projectEmptyHtml(extras.project.viewer);
    if (!view.query.trim()) return homeEmptyStateHtml({ glyph: "sDoc", line: `No ${title.toLowerCase()} yet`, pad: 48 });
    // Survey's words and way back (DocumentsLedger.jsx emptyNotice): no capital mid-sentence, a quiet Clear search.
    // The heads stay over it, so the card does not change shape as you type (Survey's).
    const none = homeEmptyStateHtml({ glyph: "sSearch", line: `No ${extras.project ? "files" : title.toLowerCase()} match your search`, description: searchedFor(view.query), secondary: { label: "Clear search", attr: "data-home-clear-search" }, pad: 48 });
    return extras.density === "tiles"
      ? `<div class="home-ledger-grid is-tiles">${heads ?? tilesHeadHtml(view, extras)}</div>${none}`
      : `<div class="home-ledger-grid is-${extras.density}" style="--home-doc-cols: ${ledgerLayout(extras).template}">${ledgerHeadHtml(view, extras)}</div>${none}`;
  }
  const order = shown.map((plot) => docKey(plot));
  const lookOf = (plot: LandingPlot, keys: readonly HomeColumn[]): RowLook => ({
    keys,
    density: extras.density === "tiles" ? "medium" : extras.density,
    selectMode: extras.selectMode,
    checked: extras.selected.has(docKey(plot)),
    phoneMeta: phoneMetaText(plot, extras.project ? "name" : view.sort),
    project: Boolean(extras.project),
  });
  if (extras.density === "tiles") {
    const tiles = shown.map((plot) => docTileHtml(plot, { picked: !extras.selectMode && (extras.selected.size >= 2 ? extras.selected.has(docKey(plot)) : plot.path === view.picked), current: plot.path === view.openPath, suite, canDelete, look: lookOf(plot, []), meta: extras.project ? [plot.owner?.name.split(" ")[0], shortWhen(plot.modifiedAt)].filter(Boolean).join(" · ") : tileMeta(plot, view.sort) })).join("");
    return `
        <div class="home-ledger-grid is-tiles">${heads ?? tilesHeadHtml(view, extras)}
        <ul class="home-tiles" aria-label="${title}">${tiles}</ul></div>`;
  }
  const { keys, template } = ledgerLayout(extras);
  const rows = shown.map((plot) => docRowHtml(plot, { picked: !extras.selectMode && (extras.selected.size >= 2 ? extras.selected.has(docKey(plot)) : plot.path === view.picked), current: plot.path === view.openPath, suite, canDelete, look: lookOf(plot, keys) })).join("");
  return `
        <div class="home-ledger-grid is-${extras.density}${extras.selectMode ? " is-selecting" : ""}" style="--home-doc-cols: ${template}" data-cols="${keys.join(" ")}">${ledgerHeadHtml(view, extras, order)}
        <ul class="home-rows" aria-label="${title}">${rows}</ul></div>`;
}

/** Survey's first-document empty state: the document tile, the line and sentence, one New / Import button, 96px down. */
function landingEmptyHtml(listTitle: string, readOnly = false): string {
  return homeEmptyStateHtml({
    glyph: "sDoc",
    line: `No ${listTitle.toLowerCase()} yet`,
    description: readOnly ? "Nothing has been shared with you yet." : "Start a drawing, or bring in a PDF, CAD, Visio or job file. You can drag one here.",
    action: readOnly ? undefined : { label: "New / Import", attr: 'data-landing-start="create"' },
    pad: 96,
  });
}

/**
 * The search box in the page head, Survey's place for it. Drawn on every page
 * that has a list to search, also while it loads, so the head never changes
 * between pages or when the list lands; held back (disabled) where there is
 * nothing to search yet.
 */
function headSearchHtml(label: string, value: string, attr: string, disabled = false): string {
  return `<label class="p-search home-search home-head-search">${icon("sSearch", 13)}<span class="sr-only">Search ${escapeAttr(label)}</span>
                  <input type="search" ${attr} placeholder="${escapeAttr(label === "documents" || label === "Documents" ? "Search documents" : `Search ${label.toLowerCase()}`)}" value="${escapeAttr(value)}" autocomplete="off" spellcheck="false"${disabled ? " disabled" : ""} />
                  ${disabled ? "" : `<kbd class="home-search-key" aria-hidden="true">${keyText("command-line").replace("⌘ ", "⌘")}</kbd>`}
                </label>`;
}

type LandingInput = {
  toast?: string;
  plots?: readonly LandingPlot[];
  /** The job list has not come back yet: skeleton rows in the table's place (Survey's look, skeleton.ts). */
  loading?: boolean;
  sort?: LandingSort;
  dir?: LandingSortDir;
  query?: string;
  /** The Projects page's search: it narrows the project list by name, as Survey's. */
  projectQuery?: string;
  destination?: HomeDestination;
  profile?: HomeProfile;
  projects?: readonly HomeProject[];
  selectedProject?: { id: string; name: string };
  projectMessage?: string | null;
  projectReadOnly?: boolean;
  walkToReview?: boolean;
  transferToReview?: boolean;
  /** A file sent on its own is waiting, and nobody is signed in. */
  transferSignIn?: boolean;
  /** The Kal Voe projects he can see, with his role in each. */
  sharedProjects?: readonly SuiteProject[];
  /** Whose activity reads "You". */
  me?: string | null;
  loadingWalk?: boolean;
  canDelete?: boolean;
  /** The Document, Template, Block or Typical picked on this page; null picks the first. */
  picked?: string | null;
  /** He closed the Preview pane; the next pick opens it again. */
  previewClosed?: boolean;
  /** The group picked in Blocks or Typicals ("" for all). */
  category?: string;
  /** The open job's path, for its "Open" badge. */
  openPath?: string | null;
  /** KAL-580: the bar's sign-in part, a note, the jobs shared from other computers, and the rows' shared names. */
  account?: { barHtml: string; noteHtml: string; afterHtml: string; projects?: readonly { id: string; name: string }[]; rows?: LandingSuite };
  /** The rail's Documents fold (KAL-907 round 3): the picked view, each view's count, and whether it is open. */
  docsView?: DocsView;
  docsCounts?: DocsCounts;
  docsNavOpen?: boolean;
  /** KAL-907 round 4: columns, view, Select mode (LedgerExtras), the Filter and what it offers, and the rail's labels. */
  extras?: LedgerExtras;
  filter?: HomeFilter;
  filterOpen?: boolean;
  filterProjects?: readonly { key: string; name: string }[];
  labelsInUse?: readonly string[];
  /** The rail's Labels group: each label with its count; null while the list loads. */
  labelRows?: readonly { label: string; count: number }[] | null;

  /** Archive's search, sort, Select mode and when each was archived (KAL-907 round 5). */
  archive?: ArchiveView;
};

/** On a phone New project and New template stand beside the search (Survey's row 2); a wide screen has them on the list card. */
function phoneNewButtonHtml(destination: HomeDestination): string {
  if (destination !== "projects" && destination !== "templates") return "";
  const kind = destination === "projects" ? "project" : "template";
  return `<button type="button" class="p-btn is-primary home-phone-only home-phone-new" data-home-new-${kind}>${icon("plus", 16)}New ${kind}</button>`;
}

const NO_ARCHIVE: ArchiveView = { query: "", sort: "archived", selectMode: false, selected: new Set(), picked: null, archivedAt: {} };

/**
 * Survey's device-files note (DocumentsLedger.jsx, P36): inside the card, 8px
 * in, 8px corners on a 1px line, 12/1.4 words beside the 14px download
 * glyph; it says where files marked "On this device" live and how to keep
 * them, with Sign in when signed out.
 */
function deviceNoticeHtml(plots: readonly LandingPlot[], signedIn: boolean): string {
  if (keepsNothing()) return `<div class="home-device-note is-unkept" role="alert">${icon("warn", 14)}<span>${KEEPS_NOTHING_WHY}</span></div>`;
  if (!plots.some((plot) => !plot.remote && plot.projectLabel === ON_THIS_DEVICE)) return "";
  return `<div class="home-device-note" role="note">${icon("sDownload", 14)}<span>${signedIn
    ? placeWords('Files marked "On this device" are only in this browser. Share one to put it in a project, so you can use it anywhere.')
    : "These files are only on this device. Sign in to keep them safe and use them anywhere."}</span>${signedIn ? "" : '<button type="button" class="p-btn" data-suite-sign-in>Sign in</button>'}</div>`;
}

/** A file another app sent on its own, with no Project, says so over the documents (KAL-1001). */
function sentFileNoteHtml(input: { transferSignIn?: boolean; transferToReview?: boolean; loadingWalk?: boolean }): string {
  const note = (words: string, control: string) => `<div class="home-device-note is-sent" role="note">${icon("sDownload", 14)}<span>${words}</span>${control}</div>`;
  if (input.transferSignIn) return note("Sign in to open the file you sent to Plot.", '<button type="button" class="p-btn" data-suite-sign-in>Sign in</button>');
  if (!input.transferToReview) return "";
  return note("A file sent to Plot is ready to open.", `<button type="button" class="p-btn" data-review-suite-transfer ${input.loadingWalk ? "disabled" : ""}>${busyLabelHtml("Open", "Opening…", Boolean(input.loadingWalk))}</button>`);
}

/** One label picked in the rail and nothing else: Survey's "No documents with the label" words. */
function homeExtrasLabelOnly(input: LandingInput): string | null {
  const filter = input.filter;
  if (!filter || filter.labels.length !== 1 || filter.projects.length || filter.edited !== "any") return null;
  return filter.labels[0] ?? null;
}

/** The account's list didn't come: say that, never that there is nothing yet. The note over the page has Try again. */
function listFailedHtml(what: string, profile: HomeProfile | undefined): string {
  return homeEmptyStateHtml({ glyph: "sFolder", line: `${what} didn't load`, description: profile?.problem || "Plot shows them when the server answers.", pad: 48 });
}

/** Documents: Survey's ledger card, rows left and the picked one's Preview right. */
function documentsPageHtml(input: LandingInput, plots: readonly LandingPlot[]): string {
  const account = sharedList(input.profile);
  const extras = input.extras ?? NO_EXTRAS;
  const view = { sort: input.sort ?? "saved", dir: input.dir, query: input.query ?? "", listTitle: "Documents" as const, extras };
  // The loaded page's frame at once: the ledger's head and rows at their sizes, in the columns and view he keeps, and the Preview pane at its width (KAL-907).
  if ((input.loading || account === "reading") && plots.length === 0) {
    return `<section class="home-card home-ledger${input.previewClosed ? "" : " has-preview"}"><div class="home-ledger-list">${homeLedgerSkeletonHtml(8, "Loading Documents…", { ...ledgerLayout(extras), density: extras.density })}</div>${input.previewClosed ? "" : homePreviewSkeletonHtml({ share: Boolean(input.account?.rows) })}</section>`;
  }
  if (plots.length === 0 && account === "failed") return `<section class="home-card home-ledger"><div class="home-ledger-list" data-list-failed>${listFailedHtml("Your files", input.profile)}</div></section>`;
  const viewEmpty = plots.length === 0 ? docsViewEmpty(input.docsView ?? "all") : null;
  if (viewEmpty) {
    return `<section class="home-card home-ledger"><div class="home-ledger-list" data-docs-view-empty>${homeEmptyStateHtml({ glyph: input.docsView === "shared-with-me" ? "sUsers" : "sShare", line: viewEmpty.title, description: viewEmpty.note, secondary: { label: "Show all files", attr: 'data-home-docs-view="all"' }, pad: 96 })}</div></section>`;
  }
  if (plots.length === 0) return `<section class="home-card home-ledger">${input.account?.afterHtml ? "" : landingEmptyHtml("Documents")}${input.account?.afterHtml ?? ""}</section>`;
  const shown = sortedPlots(matchingPlots(plots, view.query), view.sort, view.dir);
  // A filter that leaves nothing: say so, with the way back, in the card (the head, count and Filter stay).
  if (shown.length === 0 && !view.query.trim() && plots.length > 0) {
    const one = homeExtrasLabelOnly(input);
    return `<section class="home-card home-ledger"><div class="home-ledger-list" data-home-filter-empty>${one
      ? homeEmptyStateHtml({ glyph: "sTag", line: `No documents with the label "${one}"`, secondary: { label: "Show all files", attr: "data-home-filter-clear" }, pad: 96 })
      : homeEmptyStateHtml({ glyph: "sSearch", line: "No documents match these filters", secondary: { label: "Clear filters", attr: "data-home-filter-clear" }, pad: 48 })}</div></section>`;
  }
  // Two or more picked with Ctrl or Shift (not Select mode): Survey's "N selected" pane takes the Preview's place.
  const bulk = !extras.selectMode && extras.selected.size >= 2 ? shown.filter((plot) => extras.selected.has(docKey(plot))) : [];
  const picked = input.previewClosed || bulk.length >= 2 ? undefined : plots.find((plot) => plot.path === input.picked) ?? shown[0];
  const pane = bulk.length >= 2 && !input.previewClosed
    ? bulkPaneHtml(bulk, { canDelete: Boolean(input.canDelete), canShare: Boolean(input.account?.rows) })
    : picked ? docPreviewHtml(picked, { suite: input.account?.rows, canDelete: Boolean(input.canDelete) }) : "";
  return `
          <section class="home-card home-ledger${pane ? " has-preview" : ""}">
            <div class="home-ledger-list">
              ${deviceNoticeHtml(shown, Boolean(input.profile?.email))}
              <div class="landing-results" data-landing-results>${renderLandingResultsHtml(plots, { ...view, picked: picked?.path ?? null, openPath: input.openPath }, input.account?.rows, input.canDelete)}</div>
              ${account === "reading" ? homeMoreRowsSkeletonHtml("Loading your shared files…", { ...ledgerLayout(extras), density: extras.density }) : ""}
              ${input.account?.afterHtml ?? ""}
            </div>
            ${pane}
          </section>`;
}

/** The big pane says there are none and how to make one, as Survey's and Walkthru's do; the list beside it stays quiet (KAL-1076). */
const noProjectsHtml = (): string => homeEmptyStateHtml({ glyph: "sFolder", line: "No projects yet", description: "Create a project to group related documents.", action: { label: "New project", attr: "data-home-new-project" }, pad: 96 });

/**
 * Projects: Survey's two panes (ProjectsFolderTree.jsx). The left card is the
 * project list under its head row (New project, Select); the right card is the
 * picked project's page (home-project-page.ts): its heading, tabs, files, the
 * other apps' files and its Team.
 */
function projectsPageHtml(input: LandingInput, plots: readonly LandingPlot[]): string {
  const projects = input.projects ?? [];
  const shared = input.sharedProjects ?? [];
  const selected = input.selectedProject ? projects.find((project) => project.id === input.selectedProject?.id) ?? { ...input.selectedProject, count: 0 } : undefined;
  const account = shared.length ? "known" : sharedList(input.profile);
  const waiting = Boolean((input.loading || account === "reading") && projects.length === 0);
  const head = projectListHeadHtml({ shown: shownProjects(projects, input.projectQuery ?? ""), loading: waiting, shared });
  const list = head + `<div class="home-list-body" data-home-project-list>${waiting
    ? homeListSkeletonHtml(4, "Loading Projects…")
    : projects.length === 0 && account === "failed"
      ? listFailedHtml("Your projects", input.profile)
    : projects.length === 0
      ? `<div class="home-phone-only">${noProjectsHtml()}</div>`
      : projectsHtml(projects, selected?.id ?? null, input.projectQuery ?? "", shared) + (account === "reading" ? homeListSkeletonHtml(3, "Loading Projects…") : "")}</div>`;
  const page = input.projectMessage || !selected
    ? `<div class="home-detail-head">${input.projectMessage ? `<button type="button" class="p-btn home-phone-only home-project-back" data-home-project-back aria-label="Back to projects">${icon("sChevRight", 12)}<span>Projects</span></button>` : ""}<span class="home-detail-title"></span></div><div class="home-detail-body">${input.projectMessage
      ? `<p class="landing-empty-note home-pad" role="status">${escapeAttr(input.projectMessage)}</p>${input.projectMessage === SIGN_IN_TO_OPEN ? '<p class="landing-empty-note home-pad"><button type="button" class="p-btn is-primary" data-suite-sign-in>Sign in</button></p>' : ""}`
      : waiting || account === "reading" ? "" : projects.length === 0 && account !== "failed" ? noProjectsHtml()
      : homeEmptyStateHtml({ glyph: "sFolder", line: "Pick a project to see its documents", pad: 96 })}</div>`
    : projectPageHtml(input, selected, plots);
  return `
          <div class="home-panes${selected || input.projectMessage ? " is-drilled" : ""}">
            <section class="home-card home-list-card" aria-label="Projects">${list}</section>
            <section class="home-card home-detail home-project-detail" aria-label="${escapeAttr(selected?.name ?? "Project")}">${page}</section>
          </div>`;
}

function projectPageHtml(input: LandingInput, project: HomeProject, plots: readonly LandingPlot[]): string {
  const extras = input.extras ?? NO_EXTRAS;
  const query = input.query ?? "";
  const viewer = Boolean(input.projectReadOnly);
  const head = projectHeadHtml({ project, role: projectRole(project.id, input.sharedProjects ?? []), searchHtml: headSearchHtml("Documents", query, "data-landing-search").replace("home-head-search", "home-head-search home-detail-search") }) + projectTabsHtml(project.id);
  if (projectTab(project.id) === "activity") return `${head}<div class="home-detail-body" data-project-activity data-home-place="${escapeAttr(project.id)}">${projectActivityHtml(project.id, input.me ?? null, new Set(plots.flatMap((plot) => plot.remote?.id ?? plot.share?.suite?.jobId ?? [])))}</div>`;
  // A shared project's files come with the account's list: until that is read, none here is not an answer.
  const account = isUuid(project.id) && plots.length === 0 ? sharedList(input.profile) : "known";
  const waiting = Boolean((input.loading || account === "reading") && plots.length === 0);
  const review = (attr: string, label: string, busy: string) => `<p class="landing-note"><button type="button" class="p-btn is-primary" ${attr} ${input.loadingWalk ? "disabled" : ""}>${busyLabelHtml(label, busy, Boolean(input.loadingWalk))}</button></p>`;
  const files = waiting
    ? homeLedgerSkeletonHtml(4, "Loading Documents…", { ...ledgerLayout({ ...extras, density: "medium" }), density: "medium" })
    : account === "failed" ? listFailedHtml("These files", input.profile)
    : renderLandingResultsHtml(plots, { sort: input.sort ?? "saved", dir: input.dir, query, listTitle: "Documents", picked: input.picked ?? null, openPath: input.openPath, extras }, input.account?.rows, input.canDelete);
  return `${head}<div class="home-project-body${projectTeamHtml(project.id) ? "" : " is-alone"}">
      <div class="home-detail-body home-project-pane" data-home-place="${escapeAttr(project.id)}">
        ${input.walkToReview ? review("data-review-walk", "Review walkthrough from Walkthru", "Loading walkthrough…") : ""}
        ${input.transferToReview ? review("data-review-suite-transfer", "Open the file sent to Plot", "Opening…") : ""}
        ${projectFilesHeadHtml({ shown: matchingPlots(plots, query).length, selecting: extras.selectMode, selected: extras.selected.size, canArchive: Boolean(input.canDelete), canShare: Boolean(input.account?.rows), loading: waiting })}
        <div class="landing-results home-project-files" data-landing-results>${files}</div>
        <div data-project-apps>${projectAppFilesHtml(project.id, query, viewer)}</div>
      </div>
      ${projectTeamHtml(project.id)}
    </div>`;
}

/**
 * The count row's tools (KAL-907 round 4): Filter then Select, on the count's
 * line and centred on it, each a 24px icon button; in Select mode Select
 * reads Done and the bulk bar follows it. While the list loads they are
 * drawn, off, so the row never grows when it lands. The Filter popover hangs
 * under its button.
 */
function countToolsHtml(input: LandingInput, plots: readonly LandingPlot[], show: DocsView): string {
  const extras = input.extras ?? NO_EXTRAS;
  const filter = input.filter ?? { projects: [], labels: [], edited: "any" as const };
  const loading = Boolean(input.loading && plots.length === 0);
  const count = filter.projects.length + filter.labels.length + (filter.edited === "any" ? 0 : 1) + (show === "all" ? 0 : 1);
  // The popover itself is laid over the page by main.ts (a portal, as Survey's), so a toggle inside it
  // never redraws it and its entry plays once, on open (KAL-907 round 5, P15).
  const popover = "";
  // Nothing listed (an empty page, or a search that finds none): nothing to select (A59).
  const selectable = matchingPlots(plots, input.query ?? "").length;
  return `<span class="home-count-tools"><span class="home-filter-anchor">${filterButtonHtml({ count, open: Boolean(input.filterOpen && !loading), disabled: loading })}${popover}</span>${selectButtonHtml({ active: extras.selectMode, disabled: loading || selectable === 0 })}${extras.selectMode ? bulkBarHtml({ count: extras.selected.size, total: selectable, canArchive: Boolean(input.canDelete), canShare: Boolean(input.account?.rows) }) : ""}</span>`;
}

/** Plot Home uses a common rail and page head for the document and library views. */
export function renderLandingDeskHtml(input: LandingInput = {}): string {
  const note = noteFromToastHtml(input.toast);
  const plots = input.plots ?? [];
  const destination = input.destination ?? (input.selectedProject ? "projects" : "documents");
  const library = destination === "templates" || destination === "blocks" || destination === "typicals";
  // The count under the title, on every page. It stands in a fixed 22px band
  // that is there even while the list loads (empty then), so the head is one
  // height on every page and never moves when the list lands (Survey's hub).
  // On Projects it counts the projects with one picked too, as Survey's head does.
  const extras = input.extras ?? NO_EXTRAS;
  const archive = input.archive ?? NO_ARCHIVE;
  // No number stands as final while the account's own files or projects are still to come.
  const account = sharedList(input.profile);
  const count = destination === "documents" && account === "reading" && !extras.selectMode ? ""
    : destination === "projects" && account !== "known" && !input.sharedProjects?.length && !projectView.selecting ? ""
    : destination === "documents" && extras.selectMode ? `${extras.selected.size} selected`
    : destination === "archive" && archive.selectMode ? `${archive.selected.size} selected`
    : destination === "documents" ? (input.loading && plots.length === 0 ? "" : homeCount(matchingPlots(plots, input.query ?? "").length, "file"))
    : destination === "archive" ? (input.loading && plots.length === 0 ? "" : homeCount(archiveMatches(plots, archive).length, "item"))
    : destination === "projects" ? (input.loading && !input.projects?.length ? "" : projectView.selecting ? `${projectView.selected.size} selected` : homeCount(countedProjects(input.projects ?? []), "project"))
      : destination === "templates" ? homeTemplatesCountText()
        : destination === "blocks" || destination === "typicals" ? homeLibraryCountText(destination) : "";
  // One search box in the head, as Survey's: Documents searches documents, Projects
  // searches the project list by name, a library page its own rows.
  const search = destination === "documents"
    ? headSearchHtml("Documents", input.query ?? "", "data-landing-search", !input.loading && plots.length === 0)
    : destination === "projects"
      ? headSearchHtml("Projects", input.projectQuery ?? "", "data-home-project-search", !input.loading && !input.projects?.length)
      : library
        ? headSearchHtml(destination === "blocks" ? "Blocks" : destination === "typicals" ? "Typicals" : "Templates", "", "data-home-filter")
        : destination === "archive"
          ? !input.loading && plots.length === 0 ? "" : headSearchHtml("Archive", archive.query, "data-home-archive-search")
          : "";
  // The rail's Documents fold: open as remembered, or by itself while a shared view is picked.
  const docsView = destination === "documents" ? input.docsView ?? "all" : "all";
  const docsNav = {
    view: docsView,
    counts: input.docsCounts ?? (input.loading && plots.length === 0 ? { all: null, "shared-by-me": null, "shared-with-me": null } : { all: plots.length, "shared-by-me": 0, "shared-with-me": 0 }),
    open: input.docsNavOpen ?? docsNavOpenNow(docsNavHasActive(docsView, input.filter?.labels.length ? input.filter.labels[0] : null)),
    labels: input.labelRows !== undefined ? input.labelRows : input.loading && plots.length === 0 ? null : [],
    pickedLabels: destination === "documents" ? input.filter?.labels ?? [] : [],
  };
  const page = destination === "documents" ? documentsPageHtml({ ...input, docsView }, plots)
    : destination === "projects" ? projectsPageHtml(input, plots)
      : destination === "archive" ? archiveLedgerHtml(plots, input.archive ?? NO_ARCHIVE)
        : destination === "templates" ? homeTemplatesHtml(input.picked ?? null)
          : destination === "library" ? homeLibraryPageHtml()
          : destination === "blocks" ? homeBlocksHtml({ picked: input.picked ?? null, category: input.category ?? "" })
            : `<div data-home-typicals>${homeTypicalsHtml({ picked: input.picked ?? null, category: input.category ?? "" })}</div>`;
  return `
    <div class="desk-stack is-landing">
      ${renderIconSpriteHtml()}
      <div class="desk landing" data-desk="empty" tabindex="-1">
        <div class="landing-page home-shell" data-empty-desk>
          <div class="landing-layout">
          ${homeNavHtml(destination, input.profile, docsNav, plotBuild())}
          <main class="landing-body home-main">
            <header class="home-head">
              <div class="home-head-title">
                ${sectionSwitchHtml(destination)}
                <h1 class="landing-title" tabindex="-1">${escapeAttr(destination === "library" ? homeLibraryTitle() : homeTitle(destination))}</h1>
                <div class="home-count-band"><p class="home-count landing-count num">${destination === "library" ? homeLibraryCountHtml() : countHtml(count)}</p>${destination === "documents" ? countToolsHtml(input, plots, docsView) : destination === "archive" ? archiveToolsHtml(archive, plots.length) : ""}</div>
              </div>
              <div class="home-head-actions">
                ${library ? templateTabsHtml(destination) : destination === "library" ? `<span data-library-tabs>${homeLibraryTabsHtml()}</span>` : ""}
                ${destination === "archive" && plots.length ? archiveSortHtml(archive) : ""}
                ${search}
                ${phoneNewButtonHtml(destination)}
                ${destination === "documents" ? documentActionsHtml(input, matchingPlots(plots, input.query ?? "").length === 0) : ""}
              </div>
            </header>
            ${note ? `<p class="landing-note" data-kind="${escapeAttr(note.kind)}" role="status">${escapeAttr(note.text)}</p>` : ""}
            ${input.account?.noteHtml ?? ""}
            ${destination === "documents" ? sentFileNoteHtml(input) : ""}
            <div class="home-page" data-home-page="${destination}" data-home-place="${escapeAttr(JSON.stringify(destination === "documents" ? [docsView, input.filter ?? null] : destination))}">${page}</div>
          </main>
          </div>
        </div>
      </div>
      ${settingsWindowHtml()}
    </div>`;
}

/**
 * Version 1 parked popovers on `body`; this sweeps up. A Layer's menu (layers-menu.ts) stands: its Opacity
 * slider repaints the desk at every step, and the sweep took the slider from under the pointer at the first.
 */
export function clearPortaledPopovers(): void {
  if (typeof document === "undefined") {
    return;
  }
  document.querySelectorAll("body > .popover:not([data-layer-menu])").forEach((node) => node.remove());
}

