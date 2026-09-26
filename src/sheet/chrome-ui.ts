import type { PlotDocument, Section } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";
import { icon } from "../shell/icons.ts";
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
      <button type="button" class="btn-chrome" data-toggle-chrome="file" aria-expanded="${input.open ? "true" : "false"}" title="Project, Sheets and files">File${icon("chev", 10)}</button>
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
        <p class="menu-note">Every action is written to the .plt as you work.</p>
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
            <input id="job-folder" list="job-folders" value="${escapeAttr(input.jobFolder)}" autocomplete="off" />
            ${input.jobError ? `<span class="field-error">${escapeAttr(input.jobError)}</span>` : ""}
          </label>
          <datalist id="job-folders">${jobOptions}</datalist>
          <label>Project name
            <input id="project-name" value="${escapeAttr(input.projectName)}" autocomplete="off" />
            ${input.nameError ? `<span class="field-error">${escapeAttr(input.nameError)}</span>` : ""}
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

export function renderEmptyDeskActionsHtml(
  kind: "landing" | "project",
  input: { plots?: readonly { name: string; path: string; jobFolder?: string }[] } = {},
): string {
  const buttons =
    kind === "landing"
      ? `<button type="button" class="btn-primary" data-empty-create>New Project</button>
              <button type="button" class="btn-text" data-empty-open>Open…</button>`
      : `<button type="button" class="btn-primary" data-add-sheet="B">Add Sheet</button>`;
  const mark =
    kind === "landing"
      ? `<p class="desk-empty-mark">Plot</p>
            <p class="desk-empty-note">Shop drawings for a job. One .plt in the job folder.</p>`
      : `<p class="desk-empty-note">This Project has no Sheets yet.</p>`;
  const recent =
    kind === "landing"
      ? renderLandingRecentHtml(input.plots ?? [])
      : "";
  return `
          <div class="desk-empty" data-empty-desk>
            ${mark}
            <div class="desk-empty-actions">
              ${buttons}
            </div>
            ${recent}
          </div>`;
}

function renderLandingRecentHtml(plots: readonly { name: string; path: string; jobFolder?: string }[]): string {
  if (plots.length === 0) {
    return `<p class="landing-recent-empty">No recent jobs yet.</p>`;
  }
  const rows = plots
    .slice(0, 8)
    .map((plot) => {
      const where = plot.jobFolder ? `${plot.jobFolder} · ${plot.name}` : plot.name;
      return `<li><button type="button" class="landing-recent-item" data-open-path="${escapeAttr(plot.path)}">${escapeAttr(where)}</button></li>`;
    })
    .join("");
  return `<h3 class="landing-recent-head">Recent</h3><ul class="landing-recent">${rows}</ul>`;
}

/** §10 — the line inside an empty Viewport. */
export const EMPTY_VIEWPORT_COPY =
  "Drop a floor-plan PDF or image here, or use Place ▸ Underlay.";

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

/** Before a Project is open there is nothing to put chrome around. §2.1. */
export function renderLandingDeskHtml(
  input: { toast?: string; plots?: readonly { name: string; path: string; jobFolder?: string }[] } = {},
): string {
  const note = noteFromToastHtml(input.toast);
  return `
    <div class="desk-stack is-landing">
      <div class="desk" data-desk="empty" tabindex="0">
        <div class="desk-pad">
          ${renderEmptyDeskActionsHtml("landing", { plots: input.plots })}
          ${note ? `<p class="landing-note" data-kind="${escapeAttr(note.kind)}" role="status">${escapeAttr(note.text)}</p>` : ""}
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
    const overRight = box.right - (window.innerWidth - margin);
    if (overRight > 0) {
      popover.style.setProperty("--flyout-shift", `${-Math.ceil(overRight)}px`);
    }
    const room = window.innerHeight - margin - box.top;
    popover.style.maxHeight = `${Math.max(160, Math.floor(room))}px`;
  });
}

