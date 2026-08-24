import { applyAction, createProject, type PlotDocument, type Section } from "./document/model.ts";
import { validatePlotName } from "./document/names.ts";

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
  jobFolders: string[];
  plots: { name: string; path: string }[];
  status: string;
  statusKind: "ok" | "error";
  jobError: string;
  nameError: string;
  renameError: string;
  busy: boolean;
};

const SESSION_KEY = "plot.session.v1";

const state: AppState = {
  jobsRoot: "",
  jobFolder: "",
  projectName: "",
  renameName: "",
  openPath: null,
  document: null,
  jobFolders: [],
  plots: [],
  status: "",
  statusKind: "ok",
  jobError: "",
  nameError: "",
  renameError: "",
  busy: false,
};

function readSession(): { jobFolder?: string; openPath?: string } {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as { jobFolder?: string; openPath?: string }) : {};
  } catch {
    return {};
  }
}

function writeSession(): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ jobFolder: state.jobFolder, openPath: state.openPath }),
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
        .map(
          (section) => `
            <li>
              <span class="letter">${section.letter}</span>
              <span class="title">${escapeHtml(section.title)}</span>
              <span class="slot">${section.sheets.length === 0 ? "Empty" : `${section.sheets.length} Sheets`}</span>
            </li>`,
        )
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

  app.innerHTML = `
    <div class="app">
      <header class="topbar">
        <h1 class="brand">Plot</h1>
        <p class="jobs-root">${escapeHtml(state.jobsRoot || "…")}</p>
      </header>
      <p class="banner" data-kind="${state.statusKind}" role="status">${escapeHtml(state.status)}</p>
      <div class="layout">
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
                     </div>
                   </form>
                 </div>
                 <section class="section-index">
                   <h2>Sections</h2>
                   <ul class="named-sections">${named}</ul>
                   <div class="unused">
                     <span class="unused-label">Empty slots</span>
                     <ul class="letter-index">${unused}</ul>
                   </div>
                 </section>`
              : `<p class="lede">A job folder can hold more than one Project. Each Project is a PLT on this PC. No login.</p>
                 <p class="empty-note">Create a Project or open a PLT from the job list. Lettered Sections show after a Project is open.</p>`
          }
        </main>
      </div>
    </div>
  `;

  bind();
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
  document.querySelectorAll<HTMLButtonElement>("[data-open-path]").forEach((button) => {
    button.addEventListener("click", () => {
      const filePath = button.dataset.openPath;
      if (filePath) {
        void openExisting(filePath);
      }
    });
  });
}

function readField(id: string): string {
  const field = document.querySelector(`#${id}`);
  return field instanceof HTMLInputElement ? field.value : "";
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

void boot();
