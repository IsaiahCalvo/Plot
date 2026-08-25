import { applyAction, createProject, type CalibrateDrawingScaleInput, type DeviceDeleteMode, type PlotDocument, type Section, type SectionLetter, type TitleBlockEdit } from "./document/model.ts";
import { findSheet, TITLE_BLOCK_TEXT_FIELDS, type TitleBlockTextField } from "./document/sheet.ts";
import { validatePlotName } from "./document/names.ts";
import { cameraFor, bindDesk, renderDeskHtml } from "./sheet/desk.ts";
import { bindStencil, renderDeleteDialogHtml, renderStencilHtml } from "./sheet/stencil.ts";
import { inspectUnderlayFile } from "./sheet/underlay-source.ts";
import type { DeskFocus } from "./sheet/title-block.ts";

type JobsRootResponse = { jobsRoot: string };
type JobsResponse = { jobFolders: string[] };
type PlotsResponse = { plots: { name: string; path: string }[] };
type PlotResponse = { document: PlotDocument; path: string };
type ErrorResponse = { error: string };

type AppState = {
  jobsRoot: string;
  jobFolder: string;
  projectName: string;
  renameName: string;
  openPath: string | null;
  document: PlotDocument | null;
  selectedSheetId: string | null;
  focus: DeskFocus;
  jobFolders: string[];
  plots: { name: string; path: string }[];
  status: string;
  statusKind: "ok" | "error";
  jobError: string;
  nameError: string;
  renameError: string;
  busy: boolean;
  selectedDeviceId: string | null;
  pendingBlockId: string | null;
  deletePromptId: string | null;
  newSheetFloor: number;
};

const SESSION_KEY = "plot.session.v1";

const state: AppState = {
  jobsRoot: "",
  jobFolder: "",
  projectName: "",
  renameName: "",
  openPath: null,
  document: null,
  selectedSheetId: null,
  focus: "sheet",
  jobFolders: [],
  plots: [],
  status: "",
  statusKind: "ok",
  jobError: "",
  nameError: "",
  renameError: "",
  busy: false,
  selectedDeviceId: null,
  pendingBlockId: null,
  deletePromptId: null,
  newSheetFloor: 1,
};

let fieldSaveTimer: number | undefined;

function readSession(): { jobFolder?: string; openPath?: string; selectedSheetId?: string } {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as { jobFolder?: string; openPath?: string; selectedSheetId?: string }) : {};
  } catch {
    return {};
  }
}

function writeSession(): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      jobFolder: state.jobFolder,
      openPath: state.openPath,
      selectedSheetId: state.selectedSheetId,
    }),
  );
}

async function api<T extends object>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = (await response.json()) as T | ErrorResponse;
  if (!response.ok) {
    const message = "error" in body ? body.error : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}

function setStatus(message: string, kind: "ok" | "error" = "ok"): void {
  state.status = message;
  state.statusKind = kind;
}

function namedSections(document: PlotDocument): Section[] {
  return document.sections.filter((section) => section.title.length > 0);
}

function unusedSections(document: PlotDocument): Section[] {
  return document.sections.filter((section) => section.title.length === 0);
}

function selectedSheet() {
  return state.document && state.selectedSheetId ? findSheet(state.document, state.selectedSheetId) : undefined;
}

function render(): void {
  const app = document.querySelector("#app");
  if (!(app instanceof HTMLElement)) {
    return;
  }

  const plotItems = state.plots
    .map((plot) => {
      const current = plot.path === state.openPath ? "true" : "false";
      return `<li><button type="button" class="secondary" data-open-path="${escapeAttr(plot.path)}" aria-current="${current}">${escapeHtml(plot.name)}</button></li>`;
    })
    .join("");

  const named = state.document
    ? namedSections(state.document)
        .map((section) => {
          const sheets =
            section.sheets.length === 0
              ? `<span class="slot">Empty</span>`
              : `<ul class="sheet-list">${section.sheets
                  .map((sheet) => {
                    const current = sheet.id === state.selectedSheetId ? "true" : "false";
                    return `<li><button type="button" class="sheet-link" data-open-sheet="${escapeAttr(sheet.id)}" aria-current="${current}">${escapeHtml(sheet.id)} · ${escapeHtml(sheet.titleBlock.drawingTitle || sheet.name)}</button></li>`;
                  })
                  .join("")}</ul>`;
          return `
            <li>
              <div class="section-row">
                <span class="letter">${section.letter}</span>
                <span class="title">${escapeHtml(section.title)}</span>
                <button type="button" class="secondary add-sheet" data-add-sheet="${section.letter}" ${state.busy ? "disabled" : ""}>Add Sheet</button>
              </div>
              ${sheets}
            </li>`;
        })
        .join("")
    : "";

  const unused = state.document
    ? unusedSections(state.document)
        .map((section) => `<li title="Empty slot">${section.letter}</li>`)
        .join("")
    : "";

  const jobOptions = state.jobFolders
    .map((name) => `<option value="${escapeAttr(name)}"></option>`)
    .join("");

  const sheet = selectedSheet();
  const desk = state.document
    ? renderDeskHtml({
        document: state.document,
        sheet: sheet ?? null,
        focus: state.focus,
        selectedDeviceId: state.selectedDeviceId,
      })
    : "";
  const stencil =
    state.document
      ? renderStencilHtml({
          document: state.document,
          pendingBlockId: state.pendingBlockId,
          selectedDeviceId: state.selectedDeviceId,
        })
      : "";
  const deleteTarget = state.document?.devices.find((device) => device.id === state.deletePromptId);
  const deleteDialog =
    deleteTarget && state.document
      ? renderDeleteDialogHtml({ name: deleteTarget.name, mode: state.document.deviceDeleteMode })
      : "";

  app.innerHTML = `
    <div class="app ${state.document ? "has-project" : ""} ${sheet ? "has-sheet" : ""}">
      <header class="topbar">
        <h1 class="brand">Plot</h1>
        <p class="jobs-root">${escapeHtml(state.jobsRoot || "…")}</p>
      </header>
      <p class="banner" data-kind="${state.statusKind}" role="status">${escapeHtml(state.status)}</p>
      <div class="layout ${state.document ? "has-stencil" : ""}">
        <aside class="drawer">
          <h2>Job folder</h2>
          <form id="create-form">
            <label>Job folder
              <input id="job-folder" list="job-folders" value="${escapeAttr(state.jobFolder)}" autocomplete="off" />
              ${state.jobError ? `<span class="field-error">${escapeHtml(state.jobError)}</span>` : ""}
            </label>
            <datalist id="job-folders">${jobOptions}</datalist>
            <label>Project name
              <input id="project-name" value="${escapeAttr(state.projectName)}" autocomplete="off" />
              ${state.nameError ? `<span class="field-error">${escapeHtml(state.nameError)}</span>` : ""}
            </label>
            <div class="actions">
              <button type="submit" id="create" ${state.busy ? "disabled" : ""}>Create Project</button>
              <button type="button" class="secondary" id="list-plots" ${state.busy ? "disabled" : ""}>List PLTs</button>
            </div>
          </form>
          <h2>PLTs in this job</h2>
          <ul class="plots">${plotItems || `<li class="empty-note">No PLTs listed yet</li>`}</ul>
        </aside>
        ${stencil}
        <main class="stage">
          ${
            state.document
              ? `<div class="project-head">
                   <div>
                     <h2>Project</h2>
                     <p class="project-name">${escapeHtml(state.document.project.name)}</p>
                     <p class="file-path">${escapeHtml(state.openPath ?? "")}</p>
                   </div>
                   <form class="rename" id="rename-form">
                     <label>Rename Project
                       <input id="rename" value="${escapeAttr(state.renameName)}" />
                       ${state.renameError ? `<span class="field-error">${escapeHtml(state.renameError)}</span>` : ""}
                     </label>
                     <div class="actions">
                       <button type="submit" id="rename-save" ${state.busy ? "disabled" : ""}>Save name</button>
                       <button type="button" class="secondary" id="save-plot" ${state.busy ? "disabled" : ""}>Save</button>
                     </div>
                   </form>
                 </div>
                 <section class="section-index">
                   <h2>Sections</h2>
                   <label class="floor-field">New Sheet building floor
                     <input id="new-sheet-floor" type="number" min="1" step="1" inputmode="numeric" value="${state.newSheetFloor}" />
                   </label>
                   <ul class="named-sections">${named}</ul>
                   <div class="unused">
                     <span class="unused-label">Empty slots</span>
                     <ul class="letter-index">${unused}</ul>
                   </div>
                 </section>
                 ${desk}`
              : `<p class="lede">A job folder can hold more than one Project. Each Project is a PLT on this PC. No login.</p>
                 <p class="empty-note">Create a Project or open a PLT from the job list. Lettered Sections show after a Project is open.</p>`
          }
        </main>
      </div>
      ${deleteDialog}
    </div>
  `;

  bind();
  document.querySelector(".sheet-link[aria-current='true']")?.scrollIntoView({ block: "nearest" });
  if (window.innerWidth <= 720 && sheet) {
    document.querySelector("[data-desk]")?.scrollIntoView({ block: "nearest" });
  }
}

function bind(): void {
  const jobFolder = document.querySelector("#job-folder");
  const projectName = document.querySelector("#project-name");
  const rename = document.querySelector("#rename");
  if (jobFolder instanceof HTMLInputElement) {
    jobFolder.addEventListener("input", () => {
      state.jobFolder = jobFolder.value;
      state.jobError = "";
    });
  }
  if (projectName instanceof HTMLInputElement) {
    projectName.addEventListener("input", () => {
      state.projectName = projectName.value;
      state.nameError = "";
    });
  }
  if (rename instanceof HTMLInputElement) {
    rename.addEventListener("input", () => {
      state.renameName = rename.value;
      state.renameError = "";
    });
  }

  document.querySelector("#create-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void createAndSave();
  });
  document.querySelector("#list-plots")?.addEventListener("click", () => {
    void refreshPlots();
  });
  document.querySelector("#rename-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void renameAndSave();
  });
  document.querySelector("#save-plot")?.addEventListener("click", () => {
    void persistOpen("Saved");
  });
  document.querySelectorAll<HTMLButtonElement>("[data-open-path]").forEach((button) => {
    button.addEventListener("click", () => {
      const filePath = button.dataset.openPath;
      if (filePath) {
        void openExisting(filePath);
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-add-sheet]").forEach((button) => {
    button.addEventListener("click", () => {
      const letter = button.dataset.addSheet;
      if (letter) {
        void addSheet(letter as SectionLetter);
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-open-sheet]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.openSheet;
      if (id) {
        state.selectedSheetId = id;
        state.focus = "sheet";
        writeSession();
        setStatus(`Sheet ${id}`);
        render();
      }
    });
  });

  const newFloor = document.querySelector("#new-sheet-floor");
  if (newFloor instanceof HTMLInputElement) {
    newFloor.addEventListener("input", () => {
      const value = Number(newFloor.value);
      if (Number.isInteger(value) && value >= 1) {
        state.newSheetFloor = value;
      }
    });
  }

  const stage = document.querySelector<HTMLElement>(".stage");
  const sheet = selectedSheet();
  if (stage && state.document) {
    bindDesk({
      root: stage,
      sheet: sheet ?? null,
      focus: state.focus,
      pendingBlockId: state.pendingBlockId,
      onFocus: (focus) => {
        state.focus = focus;
        render();
      },
      onField: (field, value) => {
        void editField(field, value);
      },
      onRevision: (row, column, value) => {
        void editRevision(row, column, value);
      },
      onForRecord: (value) => {
        void editForRecord(value);
      },
      onPlaceUnderlay: (file) => {
        void placeUnderlay(file);
      },
      onNudgeUnderlay: (xIn, yIn) => {
        void nudgeUnderlay(xIn, yIn);
      },
      onCalibrate: (input) => {
        void calibrateDrawingScale(input);
      },
      onBuildingFloor: (buildingFloor) => {
        void setBuildingFloor(buildingFloor);
      },
      onSelectDevice: (deviceId) => {
        state.selectedDeviceId = deviceId;
        render();
      },
      onDeleteSelected: () => {
        if (state.selectedDeviceId) {
          state.deletePromptId = state.selectedDeviceId;
          render();
        }
      },
      onDropDevice: (blockId, xIn, yIn) => {
        void dropDevice(blockId, xIn, yIn);
      },
    });
    bindStencil({
      root: document.querySelector(".app") ?? stage,
      document: state.document,
      pendingBlockId: state.pendingBlockId,
      getZoom: () => (state.selectedSheetId ? cameraFor(state.selectedSheetId).zoom : 1),
      onPickBlock: (blockId) => {
        state.pendingBlockId = blockId;
        setStatus(blockId ? "Tap the Viewport to drop that Block" : "");
        render();
      },
      onDropDevice: (blockId, xIn, yIn) => {
        void dropDevice(blockId, xIn, yIn);
      },
      onDropRejected: (message) => {
        setStatus(message, "error");
        render();
      },
      onCreateUnplaced: (blockId) => {
        void createUnplaced(blockId);
      },
      onSelectDevice: (deviceId) => {
        state.selectedDeviceId = deviceId;
        render();
      },
      onDeleteDevice: (deviceId) => {
        state.selectedDeviceId = deviceId;
        state.deletePromptId = deviceId;
        render();
      },
    });
  }

  document.querySelectorAll<HTMLButtonElement>("[data-delete-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.deleteMode;
      if (mode === "resequence" || mode === "gap") {
        void confirmDelete(mode);
      }
    });
  });
  document.querySelector("[data-delete-cancel]")?.addEventListener("click", () => {
    state.deletePromptId = null;
    render();
  });
  document.querySelector("[data-delete-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.deleteDialog !== undefined) {
      state.deletePromptId = null;
      render();
    }
  });
}

function readField(id: string): string {
  const field = document.querySelector(`#${id}`);
  return field instanceof HTMLInputElement ? field.value : "";
}

async function persistOpen(okPrefix: string): Promise<PlotResponse | null> {
  if (!state.document || !state.openPath) {
    return null;
  }
  const saved = await api<PlotResponse>("/api/plots/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jobFolder: state.jobFolder,
      fileName: fileNameFromRelativePath(state.openPath),
      document: state.document,
    }),
  });
  state.document = saved.document;
  state.openPath = saved.path;
  writeSession();
  setStatus(`${okPrefix} ${saved.path}`);
  return saved;
}

function isTextField(field: string): field is TitleBlockTextField {
  return (TITLE_BLOCK_TEXT_FIELDS as readonly string[]).includes(field);
}

async function editField(field: string, value: string): Promise<void> {
  if (!state.selectedSheetId || !isTextField(field)) {
    return;
  }
  const edit: TitleBlockEdit = { field, value } as Extract<TitleBlockEdit, { field: TitleBlockTextField }>;
  window.clearTimeout(fieldSaveTimer);
  if (state.document) {
    state.document = applyAction({
      document: state.document,
      action: { type: "editTitleBlockField", sheetId: state.selectedSheetId, edit },
    });
  }
  fieldSaveTimer = window.setTimeout(() => {
    void persistOpen("Saved title block");
  }, 280);
}

async function editRevision(row: number, column: string, value: string): Promise<void> {
  if (!state.selectedSheetId || !state.document) {
    return;
  }
  if (column !== "number" && column !== "date" && column !== "description" && column !== "by") {
    return;
  }
  state.document = applyAction({
    document: state.document,
    action: {
      type: "editTitleBlockField",
      sheetId: state.selectedSheetId,
      edit: { field: "revision", row, column, value },
    },
  });
  window.clearTimeout(fieldSaveTimer);
  fieldSaveTimer = window.setTimeout(() => {
    void persistOpen("Saved title block");
  }, 280);
}

async function editForRecord(value: boolean): Promise<void> {
  if (!state.selectedSheetId || !state.document) {
    return;
  }
  state.document = applyAction({
    document: state.document,
    action: { type: "editTitleBlockField", sheetId: state.selectedSheetId, edit: { field: "forRecord", value } },
  });
  await persistOpen("Saved title block");
  render();
}

async function placeUnderlay(file: File): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  if (file.size === 0) {
    setStatus("That file is empty", "error");
    render();
    return;
  }
  try {
    const source = await inspectUnderlayFile(file);
    const before = findSheet(state.document, state.selectedSheetId);
    const paper = before ? { ...before.template.paper } : null;
    const titleBlock = before?.titleBlock;
    state.document = applyAction({
      document: state.document,
      action: { type: "placeUnderlay", sheetId: state.selectedSheetId, ...source },
    });
    const after = findSheet(state.document, state.selectedSheetId);
    if (paper && after && (after.template.paper.widthIn !== paper.widthIn || after.template.paper.heightIn !== paper.heightIn)) {
      throw new Error("Placing an Underlay must not move the paper");
    }
    if (titleBlock && after && after.titleBlock !== titleBlock && JSON.stringify(after.titleBlock) !== JSON.stringify(titleBlock)) {
      throw new Error("Placing an Underlay must not move the title block");
    }
    state.focus = "viewport";
    await persistOpen("Placed Underlay");
    setStatus(`Placed ${source.fileName} on ${state.selectedSheetId}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not place that Underlay";
    setStatus(message, "error");
  }
  render();
}

async function nudgeUnderlay(xIn: number, yIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const before = findSheet(state.document, state.selectedSheetId);
  try {
    state.document = applyAction({
      document: state.document,
      action: { type: "nudgeUnderlay", sheetId: state.selectedSheetId, xIn, yIn },
    });
    const after = findSheet(state.document, state.selectedSheetId);
    if (before && after) {
      if (JSON.stringify(before.titleBlock) !== JSON.stringify(after.titleBlock)) {
        throw new Error("Nudging the Underlay must not move the title block");
      }
      if (JSON.stringify(before.template) !== JSON.stringify(after.template)) {
        throw new Error("Nudging the Underlay must not move the paper");
      }
    }
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      void persistOpen("Saved Underlay");
    }, 280);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not nudge the Underlay", "error");
    render();
  }
}

async function calibrateDrawingScale(input: CalibrateDrawingScaleInput): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const before = findSheet(state.document, state.selectedSheetId);
  try {
    state.document = applyAction({
      document: state.document,
      action: { type: "calibrateDrawingScale", sheetId: state.selectedSheetId, ...input },
    });
    const after = findSheet(state.document, state.selectedSheetId);
    if (before && after) {
      if (JSON.stringify(before.titleBlock) !== JSON.stringify(after.titleBlock)) {
        throw new Error("Drawing Scale must not change the title block");
      }
      if (JSON.stringify(before.template) !== JSON.stringify(after.template)) {
        throw new Error("Drawing Scale must not change the paper");
      }
      if (after.template.paper.widthIn !== 36 || after.template.paper.heightIn !== 24) {
        throw new Error("Drawing Scale must not change Arch D paper");
      }
    }
    await persistOpen("Saved Drawing Scale");
    const label = after ? after.viewport.drawingScale : null;
    setStatus(label ? `Drawing Scale ${label} on ${state.selectedSheetId}` : "Drawing Scale set");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not set Drawing Scale", "error");
  }
  render();
}

async function addSheet(section: SectionLetter): Promise<void> {
  if (state.busy || !state.document || !state.openPath) {
    return;
  }
  state.busy = true;
  render();
  try {
    const next = applyAction({
      document: state.document,
      action: { type: "createSheet", section, buildingFloor: state.newSheetFloor },
    });
    const created = next.sections.find((item) => item.letter === section)?.sheets.at(-1);
    state.document = next;
    state.selectedSheetId = created?.id ?? null;
    state.selectedDeviceId = null;
    state.focus = "sheet";
    writeSession();
    await persistOpen("Saved");
    setStatus(created ? `Sheet ${created.id} on the desk` : "Sheet created");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not add a Sheet", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function dropDevice(blockId: string, xIn: number, yIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    setStatus("Add a Sheet before you drop a Device", "error");
    render();
    return;
  }
  try {
    const before = state.document.devices.length;
    state.document = applyAction({
      document: state.document,
      action: { type: "dropDevice", sheetId: state.selectedSheetId, blockId, xIn, yIn },
    });
    const created = state.document.devices[state.document.devices.length - 1];
    state.pendingBlockId = null;
    state.selectedDeviceId = created?.id ?? null;
    await persistOpen("Saved Device");
    setStatus(created ? `Dropped ${created.name}` : `Dropped Device (${before + 1})`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not drop that Device", "error");
  }
  render();
}

async function createUnplaced(blockId: string): Promise<void> {
  if (!state.document) {
    return;
  }
  const floor = selectedSheet()?.buildingFloor ?? state.newSheetFloor;
  try {
    state.document = applyAction({
      document: state.document,
      action: { type: "createUnplacedDevice", blockId, buildingFloor: floor },
    });
    const created = state.document.devices[state.document.devices.length - 1];
    state.pendingBlockId = null;
    state.selectedDeviceId = created?.id ?? null;
    await persistOpen("Saved Device");
    setStatus(created ? `Unplaced ${created.name}` : "Created Unplaced Device");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not create that Unplaced Device", "error");
  }
  render();
}

async function setBuildingFloor(buildingFloor: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyAction({
      document: state.document,
      action: { type: "setSheetBuildingFloor", sheetId: state.selectedSheetId, buildingFloor },
    });
    state.newSheetFloor = buildingFloor;
    await persistOpen("Saved building floor");
    setStatus(`Building floor ${buildingFloor} on ${state.selectedSheetId}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not set building floor", "error");
  }
  render();
}

async function confirmDelete(mode: DeviceDeleteMode): Promise<void> {
  if (!state.document || !state.deletePromptId) {
    return;
  }
  const id = state.deletePromptId;
  const name = state.document.devices.find((device) => device.id === id)?.name ?? "Device";
  try {
    state.document = applyAction({
      document: state.document,
      action: { type: "deleteDevice", deviceId: id, mode },
    });
    state.deletePromptId = null;
    state.selectedDeviceId = null;
    await persistOpen("Saved");
    setStatus(`Deleted ${name}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not delete that Device", "error");
  }
  render();
}

function bindGlobalKeys(): void {
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.deletePromptId) {
      event.preventDefault();
      state.deletePromptId = null;
      render();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && state.selectedDeviceId && !state.deletePromptId) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      event.preventDefault();
      state.deletePromptId = state.selectedDeviceId;
      render();
    }
  });
}

async function createAndSave(): Promise<void> {
  if (state.busy) {
    return;
  }
  state.jobFolder = readField("job-folder");
  state.projectName = readField("project-name");
  state.jobError = "";
  state.nameError = "";
  try {
    validatePlotName(state.jobFolder, "Job folder");
  } catch (error) {
    state.jobError = error instanceof Error ? error.message : "Job folder is invalid";
    setStatus(state.jobError, "error");
    render();
    return;
  }
  try {
    validatePlotName(state.projectName, "Project name");
  } catch (error) {
    state.nameError = error instanceof Error ? error.message : "Project name is invalid";
    setStatus(state.nameError, "error");
    render();
    return;
  }

  state.busy = true;
  render();
  try {
    const document = createProject({ name: state.projectName });
    const saved = await api<PlotResponse>("/api/plots/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobFolder: state.jobFolder, document }),
    });
    state.document = saved.document;
    state.openPath = saved.path;
    state.selectedSheetId = null;
    state.selectedDeviceId = null;
    state.pendingBlockId = null;
    state.deletePromptId = null;
    state.focus = "sheet";
    state.projectName = saved.document.project.name;
    state.renameName = saved.document.project.name;
    writeSession();
    setStatus(`Saved ${saved.path}`);
    await refreshJobs();
    await refreshPlots({ quiet: true });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Create failed", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function renameAndSave(): Promise<void> {
  if (state.busy || !state.document || !state.openPath) {
    return;
  }
  state.renameName = readField("rename");
  state.renameError = "";
  try {
    validatePlotName(state.renameName, "Project name");
  } catch (error) {
    state.renameError = error instanceof Error ? error.message : "Project name is invalid";
    setStatus(state.renameError, "error");
    render();
    return;
  }

  state.busy = true;
  render();
  try {
    const next = applyAction({
      document: state.document,
      action: { type: "renameProject", name: state.renameName },
    });
    const saved = await api<PlotResponse>("/api/plots/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobFolder: state.jobFolder,
        fileName: fileNameFromRelativePath(state.openPath),
        document: next,
      }),
    });
    state.document = saved.document;
    state.openPath = saved.path;
    state.projectName = saved.document.project.name;
    state.renameName = saved.document.project.name;
    writeSession();
    setStatus(`Saved name ${saved.document.project.name}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Rename failed", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function openExisting(relativePath: string): Promise<void> {
  if (state.busy) {
    return;
  }
  state.jobError = "";
  state.nameError = "";
  state.renameError = "";
  state.busy = true;
  render();
  try {
    const opened = await api<PlotResponse>("/api/plots/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: relativePath }),
    });
    state.document = opened.document;
    state.openPath = opened.path;
    state.projectName = opened.document.project.name;
    state.renameName = opened.document.project.name;
    const stillThere = state.selectedSheetId ? findSheet(opened.document, state.selectedSheetId) : undefined;
    if (!stillThere) {
      state.selectedSheetId = null;
    }
    if (state.selectedDeviceId && !opened.document.devices.some((device) => device.id === state.selectedDeviceId)) {
      state.selectedDeviceId = null;
    }
    state.pendingBlockId = null;
    state.deletePromptId = null;
    state.focus = "sheet";
    writeSession();
    setStatus(`Opened ${opened.path}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Open failed", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function refreshJobs(): Promise<void> {
  const jobs = await api<JobsResponse>("/api/jobs");
  state.jobFolders = jobs.jobFolders;
}

async function refreshPlots(input?: { quiet?: boolean }): Promise<void> {
  if (state.jobFolder.trim().length === 0) {
    state.plots = [];
    state.jobError = "Job folder is required";
    setStatus("Enter a job folder to list PLTs", "error");
    render();
    return;
  }
  try {
    validatePlotName(state.jobFolder, "Job folder");
  } catch (error) {
    state.plots = [];
    state.jobError = error instanceof Error ? error.message : "Job folder is invalid";
    setStatus(state.jobError, "error");
    render();
    return;
  }
  const listed = await api<PlotsResponse>(`/api/jobs/${encodeURIComponent(state.jobFolder)}/plots`);
  state.plots = listed.plots;
  if (!input?.quiet) {
    setStatus(
      listed.plots.length === 0
        ? `No PLTs in ${state.jobFolder}`
        : `${listed.plots.length} PLT${listed.plots.length === 1 ? "" : "s"} in ${state.jobFolder}`,
    );
  }
}

function fileNameFromRelativePath(relativePath: string): string {
  const parts = relativePath.split(/[/\\]/);
  return parts[parts.length - 1] ?? relativePath;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}

async function boot(): Promise<void> {
  const saved = readSession();
  if (saved.jobFolder) {
    state.jobFolder = saved.jobFolder;
  }
  if (saved.selectedSheetId) {
    state.selectedSheetId = saved.selectedSheetId;
  }
  try {
    const root = await api<JobsRootResponse>("/api/jobs-root");
    state.jobsRoot = root.jobsRoot;
    await refreshJobs();
    if (state.jobFolder) {
      await refreshPlots({ quiet: true });
    }
    if (saved.openPath) {
      await openExisting(saved.openPath);
      return;
    }
    setStatus("Create a Project or open a PLT. Files stay on this machine.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not reach the local Plot server", "error");
  }
  render();
}

bindGlobalKeys();
void boot();
