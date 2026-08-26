import type { OpenScheduleKind, PlotDocument, Section } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";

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

export const TOOL_OVERFLOW_MAX_WIDTH = 720;
const POPOVER_MARGIN = 12;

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

export function renderSheetPickerHtml(input: {
  document: PlotDocument;
  selectedSheetId: string | null;
  open: boolean;
  newSheetFloor: number;
  busy: boolean;
}): string {
  const sheets = allSheets(input.document);
  const current = sheets.find((sheet) => sheet.id === input.selectedSheetId);
  const label = current?.id ?? "Sheets";
  const named = namedSectionsOf(input.document);
  const rows = sheets
    .map((sheet) => {
      const currentSheet = sheet.id === input.selectedSheetId ? "true" : "false";
      const title = sheet.titleBlock.drawingTitle || sheet.name;
      return `<li><button type="button" class="sheet-link" data-open-sheet="${escapeAttr(sheet.id)}" aria-current="${currentSheet}">${escapeAttr(sheet.id)} · ${escapeAttr(title)}</button></li>`;
    })
    .join("");
  const addButtons = named
    .map((section) => {
      return `<button type="button" class="secondary add-sheet" data-add-sheet="${section.letter}" ${input.busy ? "disabled" : ""}>Add ${section.letter}</button>`;
    })
    .join("");
  return `
    <div class="tool-menu" data-sheets-menu>
      <button type="button" class="secondary" data-toggle-chrome="sheets" aria-expanded="${input.open ? "true" : "false"}">${escapeAttr(label)}</button>
      <div class="popover sheet-popover" ${input.open ? "" : "hidden"}>
        <label class="floor-field">New Sheet building floor
          <input id="new-sheet-floor" type="number" min="1" step="1" inputmode="numeric" value="${input.newSheetFloor}" />
        </label>
        <ul class="sheet-list">${rows || `<li class="empty-note">No Sheets yet</li>`}</ul>
        <div class="sheet-add-row">${addButtons}</div>
      </div>
    </div>`;
}

export function renderScheduleMenuHtml(input: {
  scheduleView: OpenScheduleKind | null;
  open: boolean;
}): string {
  const label =
    input.scheduleView === "camera"
      ? "Cameras"
      : input.scheduleView === "door"
        ? "Doors"
        : input.scheduleView === "patching"
          ? "Patching"
          : "Schedules";
  return `
    <div class="tool-menu" data-schedules-menu>
      <button type="button" class="${input.scheduleView ? "" : "secondary"}" data-toggle-chrome="schedules" aria-expanded="${input.open ? "true" : "false"}" aria-pressed="${input.scheduleView ? "true" : "false"}">${label}</button>
      <div class="popover schedules-popover" ${input.open ? "" : "hidden"}>
        <button type="button" class="${input.scheduleView === "camera" ? "" : "secondary"}" data-open-schedule="camera" aria-pressed="${input.scheduleView === "camera" ? "true" : "false"}">Camera Schedule</button>
        <button type="button" class="${input.scheduleView === "door" ? "" : "secondary"}" data-open-schedule="door" aria-pressed="${input.scheduleView === "door" ? "true" : "false"}">Door Schedule</button>
        <button type="button" class="${input.scheduleView === "patching" ? "" : "secondary"}" data-open-schedule="patching" aria-pressed="${input.scheduleView === "patching" ? "true" : "false"}">Patching Schedule</button>
      </div>
    </div>`;
}

export function renderSheetTabsHtml(input: {
  document: PlotDocument;
  selectedSheetId: string | null;
  busy: boolean;
}): string {
  const sheets = allSheets(input.document);
  const named = namedSectionsOf(input.document);
  const addDefault = named.find((section) => section.letter === "B") ?? named[0];
  const tabs = sheets
    .map((sheet) => {
      const current = sheet.id === input.selectedSheetId ? "true" : "false";
      return `<button type="button" class="sheet-tab" data-open-sheet="${escapeAttr(sheet.id)}" aria-current="${current}">${escapeAttr(sheet.id)}</button>`;
    })
    .join("");
  return `
    <nav class="sheet-tabs" data-sheet-tabs>
      ${tabs || `<span class="sheet-tabs-empty">No Sheets</span>`}
      ${
        addDefault
          ? `<button type="button" class="sheet-tab sheet-tab-add" data-add-sheet="${escapeAttr(addDefault.letter)}" ${input.busy ? "disabled" : ""} aria-label="Add Sheet">+</button>`
          : ""
      }
    </nav>`;
}

export function renderFileMenuHtml(input: {
  open: boolean;
  projectName: string;
  renameName: string;
  renameError: string;
  busy: boolean;
}): string {
  return `
    <div class="tool-menu" data-file-menu>
      <button type="button" class="secondary" data-toggle-chrome="file" aria-expanded="${input.open ? "true" : "false"}">File</button>
      <div class="popover file-popover" ${input.open ? "" : "hidden"}>
        <p class="project-name">${escapeAttr(input.projectName)}</p>
        <form class="rename" id="rename-form">
          <label>Rename
            <input id="rename" value="${escapeAttr(input.renameName)}" />
            ${input.renameError ? `<span class="field-error">${escapeAttr(input.renameError)}</span>` : ""}
          </label>
          <button type="submit" class="secondary" id="rename-save" ${input.busy ? "disabled" : ""}>Rename</button>
        </form>
        <div class="actions">
          <button type="button" id="save-plot" ${input.busy ? "disabled" : ""}>Save</button>
          <button type="button" class="secondary" id="print-set" ${input.busy ? "disabled" : ""}>Issue</button>
          <button type="button" class="secondary" data-open-another ${input.busy ? "disabled" : ""}>Open another</button>
        </div>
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
            <button type="submit" id="create" ${input.busy ? "disabled" : ""}>Create</button>
            <button type="button" class="secondary" data-create-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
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
      return `<li><button type="button" class="secondary" data-open-path="${escapeAttr(plot.path)}" aria-current="${current}">${escapeAttr(label)}</button></li>`;
    })
    .join("");
  return `
    <div class="dialog-backdrop" data-open-dialog>
      <div class="dialog open-dialog" role="dialog" aria-modal="true" aria-labelledby="open-plots-title">
        <h2 id="open-plots-title">Open PLT</h2>
        <ul class="plots">${plotItems || `<li class="empty-note">No PLTs yet. Create a Project to start one.</li>`}</ul>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-open-cancel ${input.busy ? "disabled" : ""}>Cancel</button>
        </div>
      </div>
    </div>`;
}

export function renderDeskHudHtml(input: {
  hasProject: boolean;
  stencilOpen: boolean;
  selectHtml?: string;
  drawHtml?: string;
  notesHtml?: string;
  layersHtml?: string;
  sheetsHtml?: string;
  fileHtml: string;
  overflowHtml?: string;
  moreOpen: boolean;
  morePressed?: boolean;
  toast?: string;
}): string {
  const projectTools = input.hasProject
    ? `${input.selectHtml ?? ""}${input.drawHtml ?? ""}${input.notesHtml ?? ""}${input.layersHtml ?? ""}
      <button type="button" class="secondary stencil-toggle" data-toggle-chrome="stencil" aria-expanded="${input.stencilOpen ? "true" : "false"}">Stencil</button>
      ${input.sheetsHtml ?? ""}`
    : "";
  const more = input.hasProject
    ? `<div class="tool-overflow" data-tool-overflow>${input.overflowHtml ?? ""}</div>
      ${renderMoreMenuHtml({
        open: input.moreOpen,
        pressed: input.morePressed,
        extraHtml: "",
      })}`
    : "";
  return `
    <div class="desk-hud" data-desk-hud>
      ${
        input.hasProject
          ? `<div class="sheet-tools">
        <p class="hud-brand">Plot</p>
        ${projectTools}
        ${input.fileHtml}
        ${more}
      </div>`
          : ""
      }
      ${input.toast ?? ""}
    </div>`;
}

export function renderEmptyDeskActionsHtml(kind: "landing" | "project"): string {
  const buttons =
    kind === "landing"
      ? `<button type="button" data-empty-create>Create Project</button>
              <button type="button" class="secondary" data-empty-open>Open PLT</button>`
      : `<button type="button" data-add-sheet="B">Add Sheet</button>`;
  const mark =
    kind === "landing"
      ? `<p class="desk-empty-mark">Plot</p>
            <p class="desk-empty-note">Shop drawings. One .plt in the job folder.</p>`
      : `<p class="desk-empty-mark">No Sheets</p>
            <p class="desk-empty-note">Add a Sheet to put paper on the desk.</p>`;
  return `
          <div class="desk-empty" data-empty-desk>
            ${mark}
            <div class="desk-empty-actions">
              ${buttons}
            </div>
          </div>`;
}

export function renderLandingDeskHtml(input: { toast?: string } = {}): string {
  return `
    <div class="desk-stack">
      ${renderDeskHudHtml({
        hasProject: false,
        stencilOpen: false,
        fileHtml: "",
        moreOpen: false,
        toast: input.toast,
      })}
      <div class="desk" data-desk="empty" tabindex="0">
        <div class="desk-pad">
          ${renderEmptyDeskActionsHtml("landing")}
        </div>
      </div>
    </div>`;
}

export function renderMoreMenuHtml(input: { open: boolean; extraHtml: string; pressed?: boolean }): string {
  return `
    <div class="tool-menu more-menu" data-more-menu>
      <button type="button" class="${input.pressed ? "" : "secondary"}" data-toggle-chrome="more" aria-expanded="${input.open ? "true" : "false"}" aria-pressed="${input.pressed ? "true" : "false"}">More</button>
      <div class="popover more-popover" data-more-popover ${input.open ? "" : "hidden"}>
        ${input.extraHtml}
      </div>
    </div>`;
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

function overflows(row: HTMLElement): boolean {
  return row.scrollWidth > row.clientWidth + 1;
}

function moveChildren(from: HTMLElement, to: HTMLElement): void {
  while (from.firstChild) {
    to.append(from.firstChild);
  }
}

export function fitSheetTools(
  root: ParentNode = document,
  viewportWidth = typeof window === "undefined" ? 1440 : window.innerWidth,
): boolean {
  const row = root.querySelector(".sheet-tools");
  const extras = root.querySelector("[data-tool-overflow]");
  const more = root.querySelector("[data-more-menu]");
  const popover = root.querySelector("[data-more-popover]");
  if (
    !(row instanceof HTMLElement) ||
    !(extras instanceof HTMLElement) ||
    !(more instanceof HTMLElement) ||
    !(popover instanceof HTMLElement)
  ) {
    return false;
  }
  const addSheet = row.querySelector<HTMLElement>(":scope > .tool-menu[data-sheets-menu] > .add-sheet");
  const prev = row.querySelector<HTMLElement>("[data-sheet-prev]");
  const next = row.querySelector<HTMLElement>("[data-sheet-next]");
  if (addSheet) {
    addSheet.hidden = false;
  }
  if (prev) {
    prev.hidden = false;
  }
  if (next) {
    next.hidden = false;
  }

  const parkInMore = (): void => {
    moveChildren(extras, popover);
    more.hidden = false;
  };
  const parkInline = (): void => {
    const file = row.querySelector(":scope > [data-file-menu]");
    const stencil = row.querySelector(":scope > .stencil-toggle");
    const notes = popover.querySelector("[data-notes-menu]");
    const layers = popover.querySelector("[data-layers]");
    const sheets = popover.querySelector("[data-sheets-menu]");
    const beforeLayers = stencil ?? file ?? more;
    if (notes instanceof HTMLElement) {
      (row.querySelector(":scope > [data-layers]") ?? beforeLayers).before(notes);
    }
    if (layers instanceof HTMLElement) {
      beforeLayers.before(layers);
    }
    if (sheets instanceof HTMLElement) {
      (file ?? more).before(sheets);
    }
    moveChildren(popover, extras);
    more.hidden = true;
  };

  const parkHudIfNeeded = (): void => {
    const candidates = [
      row.querySelector<HTMLElement>(":scope > [data-sheets-menu]"),
      row.querySelector<HTMLElement>(":scope > [data-layers]"),
      row.querySelector<HTMLElement>(":scope > [data-notes-menu]"),
    ];
    for (const item of candidates) {
      if (
        item &&
        overflows(row) &&
        !item.querySelector("[aria-expanded='true'], .popover:not([hidden])")
      ) {
        popover.append(item);
        more.hidden = false;
      }
    }
  };

  const phone = viewportWidth <= TOOL_OVERFLOW_MAX_WIDTH;
  if (phone) {
    parkInline();
    parkInMore();
    parkHudIfNeeded();
    if (addSheet) {
      addSheet.hidden = true;
    }
    if (prev) {
      prev.hidden = true;
    }
    if (next) {
      next.hidden = true;
    }
    return true;
  }

  parkInline();
  parkInMore();
  parkHudIfNeeded();
  if (addSheet && overflows(row)) {
    addSheet.hidden = true;
  }
  if (overflows(row)) {
    if (prev) {
      prev.hidden = true;
    }
    if (next) {
      next.hidden = true;
    }
  }
  return !more.hidden;
}

export function pinSheetToolsEdge(root: ParentNode = document): void {
  if (typeof document === "undefined") {
    return;
  }
  const tools = root.querySelector(".sheet-tools");
  const stack = root.querySelector(".desk-stack");
  const bottom = tools instanceof HTMLElement ? Math.round(tools.getBoundingClientRect().bottom) : 52;
  const stageTop = stack instanceof HTMLElement ? Math.round(stack.getBoundingClientRect().top) : 0;
  document.documentElement.style.setProperty("--sheet-tools-bottom", `${bottom}px`);
  document.documentElement.style.setProperty("--stage-top", `${stageTop}px`);
}

export function clearPortaledPopovers(): void {
  if (typeof document === "undefined") {
    return;
  }
  document.querySelectorAll("body > .popover").forEach((node) => node.remove());
}

export function portalOpenPopovers(root: ParentNode = document): void {
  if (typeof document === "undefined") {
    return;
  }
  root.querySelectorAll<HTMLElement>(".popover:not([hidden])").forEach((popover, index) => {
    const menu = popover.closest(".tool-menu");
    if (!menu) {
      return;
    }
    const toggle = menu.querySelector<HTMLElement>(":scope > [data-toggle-chrome], :scope > [data-add-notes]");
    const id = `${toggle?.dataset.toggleChrome ?? popover.className.split(" ").find((name) => name.endsWith("-popover")) ?? "popover"}-${index}`;
    popover.dataset.popoverAnchor = id;
    if (toggle) {
      toggle.dataset.popoverAnchor = id;
    }
    document.body.append(popover);
  });
}

function popoverToggle(popover: HTMLElement): HTMLElement | null {
  const id = popover.dataset.popoverAnchor;
  if (id) {
    const tagged = document.querySelector<HTMLElement>(`[data-popover-anchor="${CSS.escape(id)}"]:not(.popover)`);
    if (tagged) {
      return tagged;
    }
  }
  const menu = popover.closest(".tool-menu");
  return menu?.querySelector<HTMLElement>("[data-toggle-chrome], [data-add-notes]") ?? null;
}

export function clampPopovers(root: ParentNode = document): void {
  if (typeof window === "undefined") {
    return;
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const seen = new Set<HTMLElement>();
  const collect = (scope: ParentNode): void => {
    scope.querySelectorAll<HTMLElement>(".popover:not([hidden])").forEach((popover) => seen.add(popover));
  };
  collect(root);
  if (typeof document !== "undefined") {
    collect(document.body);
  }
  seen.forEach((popover) => {
    const toggle = popoverToggle(popover);
    const visible = toggle && toggle.getClientRects().length > 0 ? toggle : document.querySelector<HTMLElement>("[data-toggle-chrome='more']");
    const anchor = visible?.getBoundingClientRect();
    popover.style.position = "fixed";
    popover.style.right = "auto";
    popover.style.maxHeight = `${Math.max(8 * 16, vh - POPOVER_MARGIN * 2)}px`;
    popover.style.left = "0px";
    popover.style.top = "0px";
    const box = popover.getBoundingClientRect();
    const width = box.width;
    const height = Math.min(box.height, vh - POPOVER_MARGIN * 2);
    const preferRight = popover.classList.contains("file-popover");
    const tools = document.querySelector(".sheet-tools");
    const toolsBottom = tools instanceof HTMLElement ? tools.getBoundingClientRect().bottom : 0;
    let left = preferRight && anchor ? anchor.right - width : anchor?.left ?? POPOVER_MARGIN;
    let top = anchor ? Math.max(anchor.bottom + 4, toolsBottom + 4) : POPOVER_MARGIN;
    if (left + width > vw - POPOVER_MARGIN) {
      left = vw - POPOVER_MARGIN - width;
    }
    if (left < POPOVER_MARGIN) {
      left = POPOVER_MARGIN;
    }
    if (top + height > vh - POPOVER_MARGIN && anchor) {
      const above = anchor.top - 4 - height;
      top = above >= POPOVER_MARGIN ? above : POPOVER_MARGIN;
    }
    if (top + height > vh - POPOVER_MARGIN) {
      popover.style.maxHeight = `${Math.max(8 * 16, vh - POPOVER_MARGIN - top)}px`;
    }
    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
  });
}

export function layoutSheetChrome(root: ParentNode = document, viewportWidth?: number): void {
  fitSheetTools(root, viewportWidth);
  portalOpenPopovers(root);
  pinSheetToolsEdge(root);
  clampPopovers(root);
}

