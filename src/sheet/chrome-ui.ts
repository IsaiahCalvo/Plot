import type { PlotDocument, Section } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";
import { icon, renderIconSpriteHtml } from "../shell/icons.ts";
import { noteFromToastHtml } from "../shell/status-strip.ts";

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
            <input id="rename" value="${escapeAttr(input.renameName)}" autocomplete="off" />
            ${input.renameError ? `<span class="field-error">${escapeAttr(input.renameError)}</span>` : ""}
          </label>
          <button type="submit" class="btn-chrome" id="rename-save" ${input.busy ? "disabled" : ""}>Rename</button>
        </form>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" id="save-plot" ${input.busy ? "disabled" : ""}>${icon("save")}<span>Save now</span><kbd>Ctrl+S</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-add-sheet="B" ${input.busy ? "disabled" : ""}>${icon("plus")}<span>Add a Sheet</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-empty-create ${input.busy ? "disabled" : ""}>${icon("file")}<span>New Project…</span></button>
        <button type="button" class="menu-item" role="menuitem" data-open-another ${input.busy ? "disabled" : ""}>${icon("folder")}<span>Open another PLT…</span></button>
        <div class="menu-rule"></div>
        <button type="button" class="menu-item" role="menuitem" data-open-shortcuts>${icon("keyboard")}<span>Keyboard shortcuts</span><kbd>?</kbd></button>
        <button type="button" class="menu-item" role="menuitem" data-open-about>${icon("info")}<span>About Plot…</span></button>
      </div>
    </div>`;
}

export function renderCreateProjectDialogHtml(input: {
  jobFolder: string;
  projectName: string;
  jobFolders: readonly string[];
  jobError: string;
  nameError: string;
  busy: boolean;
}): string {
  const jobOptions = input.jobFolders.map((name) => `<option value="${escapeAttr(name)}"></option>`).join("");
  return `
    <div class="dialog-backdrop" data-create-dialog>
      <div class="dialog create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-project-title">
        <h2 id="create-project-title">Create Project</h2>
        <form id="create-form">
          <label>Job folder
            <input id="job-folder" list="job-folders" value="${escapeAttr(input.jobFolder)}" autocomplete="off" ${input.jobError ? `aria-invalid="true" aria-describedby="job-folder-error"` : ""} />
            ${input.jobError ? `<span class="field-error" id="job-folder-error" role="alert">${escapeAttr(input.jobError)}</span>` : ""}
          </label>
          <datalist id="job-folders">${jobOptions}</datalist>
          <label>Project name
            <input id="project-name" value="${escapeAttr(input.projectName)}" autocomplete="off" ${input.nameError ? `aria-invalid="true" aria-describedby="project-name-error"` : ""} />
            ${input.nameError ? `<span class="field-error" id="project-name-error" role="alert">${escapeAttr(input.nameError)}</span>` : ""}
          </label>
          <div class="dialog-actions">
            <button type="submit" class="btn-primary" id="create" ${input.busy ? "disabled" : ""}>Create</button>
            <button type="button" class="btn-chrome" data-create-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
          </div>
        </form>
      </div>
    </div>`;
}

export function renderOpenPlotsDialogHtml(input: {
  plots: readonly { name: string; path: string; jobFolder?: string }[];
  openPath: string | null;
  busy: boolean;
}): string {
  const plotItems = input.plots
    .map((plot) => {
      const current = plot.path === input.openPath ? "true" : "false";
      const label = plot.jobFolder ? `${plot.jobFolder} · ${plot.name}` : plot.name;
      return `<li><button type="button" class="btn-chrome" data-open-path="${escapeAttr(plot.path)}" aria-current="${current}">${escapeAttr(label)}</button></li>`;
    })
    .join("");
  return `
    <div class="dialog-backdrop" data-open-dialog>
      <div class="dialog open-dialog" role="dialog" aria-modal="true" aria-labelledby="open-plots-title">
        <h2 id="open-plots-title">Open PLT</h2>
        <ul class="plots">${plotItems || `<li class="empty-note">No PLTs yet. Create a Project to start one.</li>`}</ul>
        <div class="dialog-actions">
          <button type="button" class="btn-chrome" data-open-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
        </div>
      </div>
    </div>`;
}

/** An open Project with no Sheets yet. The landing has its own page below. */
export function renderEmptyDeskActionsHtml(_kind: "project"): string {
  return `
          <div class="desk-empty" data-empty-desk>
            <p class="desk-empty-note">This Project has no Sheets yet.</p>
            <div class="desk-empty-actions">
              <button type="button" class="btn-primary" data-add-sheet="B">Add Sheet</button>
            </div>
          </div>`;
}

/** §10 — the line inside an empty Viewport. */
export const EMPTY_VIEWPORT_COPY =
  "Drop a floor-plan PDF or image here, or use Place ▸ Place floor plan.";

export function renderViewportEmptyHtml(): string {
  return `
    <div class="viewport-empty" data-viewport-empty>
      <div class="viewport-empty-card">
        <p>${EMPTY_VIEWPORT_COPY}</p>
        <label class="btn-primary viewport-file-btn">Place floor plan
          <input type="file" class="sr-file" data-underlay-file accept=".pdf,image/png,image/jpeg,image/jpg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp" />
        </label>
      </div>
    </div>`;
}

const EDC_LOGO = new URL("../assets/edc-logo.svg", import.meta.url).href;

type LandingPlot = { name: string; path: string; jobFolder?: string };

/** One Project row: its name, the job folder it lives in, and a press opens it. */
function landingRowHtml(plot: LandingPlot): string {
  const name = plot.name.replace(/\.plt$/i, "");
  const where = plot.jobFolder ? `${plot.jobFolder} · ${plot.name}` : plot.name;
  return `
          <li>
            <button type="button" class="landing-row" data-open-path="${escapeAttr(plot.path)}" aria-label="Open ${escapeAttr(where)}" title="${escapeAttr(where)}">
              <span class="landing-row-ic">${icon("file", 16)}</span>
              <span class="landing-row-name">${escapeAttr(name)}</span>
              <span class="landing-row-job">${escapeAttr(plot.jobFolder ?? "")}</span>
              <span class="landing-row-go">${icon("enter", 14)}</span>
            </button>
          </li>`;
}

function landingListHtml(plots: readonly LandingPlot[]): string {
  if (plots.length === 0) {
    return `
        <div class="landing-empty">
          <p class="landing-empty-title">No Projects in the jobs folder yet</p>
          <p class="landing-empty-note">New Project makes a job folder and its .plt file. Open finds a .plt that is already there.</p>
        </div>`;
  }
  const sorted = [...plots].sort((a, b) => (a.jobFolder ?? "").localeCompare(b.jobFolder ?? "") || a.name.localeCompare(b.name));
  return `
        <div class="landing-cols" aria-hidden="true"><span>Name</span><span>Job folder</span></div>
        <ul class="landing-list" aria-label="Projects">${sorted.map(landingRowHtml).join("")}
        </ul>`;
}

/**
 * Before a Project is open there is nothing to put chrome around (§2.1), so
 * the landing is Rayon's own home, in Plot's words: a 48px bar with the one
 * blue New Project and a secondary Open, then every .plt the jobs folder holds.
 */
export function renderLandingDeskHtml(
  input: { toast?: string; plots?: readonly LandingPlot[] } = {},
): string {
  const note = noteFromToastHtml(input.toast);
  const plots = input.plots ?? [];
  const count = plots.length === 1 ? "1 Project" : `${plots.length} Projects`;
  return `
    <div class="desk-stack is-landing">
      ${renderIconSpriteHtml()}
      <div class="desk landing" data-desk="empty" tabindex="0">
        <div class="landing-page" data-empty-desk>
          <header class="landing-bar">
            <span class="landing-brand"><img src="${EDC_LOGO}" alt="Eastern DataComm" width="85" height="18" /><span class="landing-rule" aria-hidden="true"></span><span class="landing-product">Plot</span></span>
            <span class="landing-actions">
              <button type="button" class="btn-secondary" data-empty-open>${icon("folder", 16)}Open…</button>
              <button type="button" class="btn-primary" data-empty-create>${icon("plus", 16)}New Project</button>
            </span>
          </header>
          <main class="landing-body">
            <div class="landing-head">
              <h1 class="landing-title">Projects</h1>
              <span class="landing-count num">${plots.length > 0 ? count : ""}</span>
            </div>
            ${note ? `<p class="landing-note" data-kind="${escapeAttr(note.kind)}" role="status">${escapeAttr(note.text)}</p>` : ""}
            ${landingListHtml(plots)}
          </main>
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

/**
 * A flyout opens under its own button and must not run off the right edge or
 * below the fold. It stays in its own subtree; only its offset is nudged.
 */
export function clampFlyouts(root: ParentNode = document): void {
  if (typeof window === "undefined") {
    return;
  }
  const margin = 8;
  root.querySelectorAll<HTMLElement>(".popover:not([hidden])").forEach((popover) => {
    popover.style.removeProperty("transform");
    popover.style.setProperty("--flyout-shift", "0px");
    const box = popover.getBoundingClientRect();
    // A menu over the canvas stops at the properties panel, not the window.
    const props = popover.closest(".props-panel") ? null : document.querySelector(".props-panel");
    const propsLeft = props instanceof HTMLElement && props.offsetWidth > 0 ? props.getBoundingClientRect().left : window.innerWidth;
    const overRight = box.right - (Math.min(window.innerWidth, propsLeft) - margin);
    if (overRight > 0) {
      popover.style.setProperty("--flyout-shift", `${-Math.ceil(overRight)}px`);
    }
    const room = window.innerHeight - margin - box.top;
    popover.style.maxHeight = `${Math.max(160, Math.floor(room))}px`;
  });
}

