import { applyAction, createProject, type PlotDocument } from "./document/model.ts";

type JobsRootResponse = { jobsRoot: string };
type JobsResponse = { jobFolders: string[] };
type PlotsResponse = { plots: { name: string; path: string }[] };
type PlotResponse = { document: PlotDocument; path: string };
type ErrorResponse = { error: string };

type AppState = {
  jobsRoot: string;
  jobFolder: string;
  projectName: string;
  openPath: string | null;
  document: PlotDocument | null;
  jobFolders: string[];
  plots: { name: string; path: string }[];
  status: string;
  statusKind: "ok" | "error";
};

const state: AppState = {
  jobsRoot: "",
  jobFolder: "",
  projectName: "",
  openPath: null,
  document: null,
  jobFolders: [],
  plots: [],
  status: "",
  statusKind: "ok",
};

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

function render(): void {
  const app = document.querySelector("#app");
  if (!(app instanceof HTMLElement)) {
    return;
  }

  const sections = state.document
    ? state.document.sections
        .map(
          (section) => `
            <li>
              <span class="letter">${section.letter}</span>
              <span class="title">${section.title || "Untitled"}</span>
              <span class="empty-slot">${section.sheets.length === 0 ? "Empty slot" : `${section.sheets.length} Sheets`}</span>
            </li>`,
        )
        .join("")
    : "";

  const jobOptions = state.jobFolders
    .map((name) => `<option value="${escapeAttr(name)}"></option>`)
    .join("");
  const plotItems = state.plots
    .map(
      (plot) =>
        `<li><button type="button" class="secondary" data-open-path="${escapeAttr(plot.path)}">${escapeHtml(plot.name)}</button></li>`,
    )
    .join("");

  app.innerHTML = `
    <main>
      <h1>Plot</h1>
      <p class="lede">Local shop drawings. No login. A Project is one job saved as a PLT.</p>
      <p class="jobs-root">Jobs root: ${escapeHtml(state.jobsRoot || "…")}</p>
      <div class="row">
        <section>
          <h2>Create Project</h2>
          <label>Job folder
            <input id="job-folder" list="job-folders" value="${escapeAttr(state.jobFolder)}" autocomplete="off" />
          </label>
          <datalist id="job-folders">${jobOptions}</datalist>
          <label>Project name
            <input id="project-name" value="${escapeAttr(state.projectName)}" autocomplete="off" />
          </label>
          <div class="actions">
            <button type="button" id="create">Create and save PLT</button>
            <button type="button" class="secondary" id="list-plots">List PLTs in job</button>
          </div>
          <ul class="plots">${plotItems || "<li class='empty-slot'>No PLTs listed yet</li>"}</ul>
        </section>
        <section>
          <h2>Open Project</h2>
          ${
            state.document
              ? `<p class="project-name">${escapeHtml(state.document.project.name)}</p>
                 <p class="jobs-root">File: ${escapeHtml(state.openPath ?? "")}</p>
                 <label>Rename Project
                   <input id="rename" value="${escapeAttr(state.document.project.name)}" />
                 </label>
                 <div class="actions">
                   <button type="button" id="rename-save">Apply rename and save</button>
                 </div>`
              : `<p class="empty-slot">Create a Project or open a PLT from the job folder list.</p>`
          }
        </section>
      </div>
      <section style="margin-top:1rem">
        <h2>Sections</h2>
        ${
          state.document
            ? `<ul class="sections">${sections}</ul>`
            : `<p class="empty-slot">Lettered Sections appear after a Project is open. Unused letters stay empty slots.</p>`
        }
      </section>
      <p class="status" data-kind="${state.statusKind}">${escapeHtml(state.status)}</p>
    </main>
  `;

  bind();
}

function bind(): void {
  const jobFolder = document.querySelector("#job-folder");
  const projectName = document.querySelector("#project-name");
  if (jobFolder instanceof HTMLInputElement) {
    jobFolder.addEventListener("input", () => {
      state.jobFolder = jobFolder.value;
    });
  }
  if (projectName instanceof HTMLInputElement) {
    projectName.addEventListener("input", () => {
      state.projectName = projectName.value;
    });
  }

  document.querySelector("#create")?.addEventListener("click", () => {
    void createAndSave();
  });
  document.querySelector("#list-plots")?.addEventListener("click", () => {
    void refreshPlots();
  });
  document.querySelector("#rename-save")?.addEventListener("click", () => {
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

async function createAndSave(): Promise<void> {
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
    setStatus(`Saved ${saved.path}`);
    await refreshJobs();
    await refreshPlots();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Create failed", "error");
  }
  render();
}

async function renameAndSave(): Promise<void> {
  const rename = document.querySelector("#rename");
  if (!(rename instanceof HTMLInputElement) || !state.document || !state.openPath) {
    return;
  }
  try {
    const next = applyAction({
      document: state.document,
      action: { type: "renameProject", name: rename.value },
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
    setStatus(`Saved rename to ${saved.document.project.name}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Rename failed", "error");
  }
  render();
}

async function openExisting(relativePath: string): Promise<void> {
  try {
    const opened = await api<PlotResponse>("/api/plots/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: relativePath }),
    });
    state.document = opened.document;
    state.openPath = opened.path;
    state.projectName = opened.document.project.name;
    setStatus(`Opened ${opened.path}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Open failed", "error");
  }
  render();
}

async function refreshJobs(): Promise<void> {
  const jobs = await api<JobsResponse>("/api/jobs");
  state.jobFolders = jobs.jobFolders;
}

async function refreshPlots(): Promise<void> {
  if (state.jobFolder.trim().length === 0) {
    state.plots = [];
    setStatus("Enter a job folder to list PLTs");
    render();
    return;
  }
  const listed = await api<PlotsResponse>(`/api/jobs/${encodeURIComponent(state.jobFolder)}/plots`);
  state.plots = listed.plots;
  setStatus(
    listed.plots.length === 0
      ? `No PLTs in ${state.jobFolder}`
      : `${listed.plots.length} PLT${listed.plots.length === 1 ? "" : "s"} in ${state.jobFolder}`,
  );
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
  try {
    const root = await api<JobsRootResponse>("/api/jobs-root");
    state.jobsRoot = root.jobsRoot;
    await refreshJobs();
    setStatus("Create a Project or open a PLT. Files stay on this machine.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not reach the local Plot server", "error");
  }
  render();
}

void boot();
