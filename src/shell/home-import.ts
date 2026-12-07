import { SURVEY_ORIGIN, WALKTHRU_ORIGIN } from "../suite/suite-config.ts";
import { listProjectCrossAppAssets, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { microsoftConnected } from "../suite/microsoft-drive.ts";
import { googleDriveConnected, openGoogleDrive } from "./google-drive-picker.ts";

export function crossAppDocumentUrl(projectId: string, asset: CrossAppAsset): URL {
  if (asset.app === "walkthru") return new URL(`/survey-projects/${projectId}/walks/${asset.id}`, WALKTHRU_ORIGIN);
  const url = new URL(SURVEY_ORIGIN);
  url.search = new URLSearchParams({ project: projectId, doc: asset.id }).toString();
  return url;
}

export function crossAppImportUrl(projectId: string, asset: CrossAppAsset): string | null {
  const params = new URLSearchParams({ project: projectId });
  if (asset.transferId) params.set("transfer", asset.transferId);
  else if (asset.app === "walkthru") params.set("walk", asset.id);
  else return null;
  return `?${params}`;
}

export function showHomeImport(options: {
  storageOnly: boolean;
  email: string | null;
  projects: readonly { id: string; name: string; editable: boolean }[];
  newProject: boolean;
  signIn: () => void;
  microsoft: () => void;
  blank: () => void;
  project: () => void;
  file: (file: File) => void;
}): void {
  if (document.querySelector(".home-import")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "dialog home-import";
  dialog.setAttribute("aria-labelledby", "home-import-heading");
  dialog.innerHTML = `
    <header><h2 id="home-import-heading">${options.storageOnly ? "Connected Storage" : "New / Import"}</h2>
      <form method="dialog"><button class="p-btn">Close</button></form></header>
    ${options.storageOnly ? "" : `<section><h3>From your Kal Voe account</h3>
      <div class="home-import-actions" role="group" aria-label="Kal Voe apps">
        <button class="p-btn" data-import-app="survey" aria-pressed="true">Survey</button>
        <button class="p-btn" data-import-app="walkthru" aria-pressed="false">Walkthru</button>
      </div>
      <div data-home-account-files aria-live="polite"></div>
    </section>`}
    <section><h3>From Cloud Storage</h3><div class="home-import-actions">
      <button class="p-btn" data-home-microsoft>${microsoftConnected() ? "Browse" : "Connect"} OneDrive / SharePoint</button>
      <button class="p-btn" data-home-google>${googleDriveConnected() ? "Browse" : "Connect"} Google Drive</button>
    </div></section>
    ${options.storageOnly ? "" : `<section><h3>From this device (Local)</h3><div class="home-import-actions">
      <button class="p-btn" data-home-files>Upload Visio, PDF, .kvjob or Excel</button>
      <input type="file" accept=".vsdx,.pdf,.kvjob,.xlsx,.xls,.csv" hidden>
      <button class="p-btn" data-home-blank>Start blank document</button>
      ${options.newProject ? '<button class="p-btn" data-home-new-project>New project</button>' : ""}
    </div></section>`}
  `;
  const closeThen = (run: () => void) => { dialog.close(); run(); };
  dialog.querySelector("[data-home-microsoft]")?.addEventListener("click", () => closeThen(options.microsoft));
  dialog.querySelector("[data-home-google]")?.addEventListener("click", () => closeThen(() => openGoogleDrive(options.file)));
  dialog.querySelector("[data-home-blank]")?.addEventListener("click", () => closeThen(options.blank));
  dialog.querySelector("[data-home-new-project]")?.addEventListener("click", () => closeThen(options.project));
  const file = dialog.querySelector<HTMLInputElement>("input[type=file]");
  dialog.querySelector("[data-home-files]")?.addEventListener("click", () => file?.click());
  file?.addEventListener("change", () => {
    const selected = file.files?.[0];
    if (selected) closeThen(() => options.file(selected));
  });
  const results = dialog.querySelector<HTMLElement>("[data-home-account-files]");
  if (results) {
    const tabs = [...dialog.querySelectorAll<HTMLButtonElement>("[data-import-app]")];
    let current: CrossAppAsset["app"] = "survey";
    let assets: { project: typeof options.projects[number]; rows: CrossAppAsset[] }[] | undefined;
    const paint = () => {
      results.replaceChildren();
      if (!options.email) {
        const signIn = document.createElement("button");
        signIn.className = "p-btn";
        signIn.textContent = "Sign in to Kal Voe";
        signIn.onclick = () => closeThen(options.signIn);
        results.append(signIn);
      } else if (!assets) {
        results.textContent = "Loading documents…";
      } else {
        const list = document.createElement("ul");
        list.className = "home-source-list";
        for (const { project, rows } of assets) {
          for (const asset of rows.filter((row) => row.app === current)) {
            const row = document.createElement("li");
            const title = document.createElement("span");
            title.textContent = `${asset.name} · ${project.name}`;
            const action = document.createElement("a");
            action.className = "p-btn";
            const link = project.editable && crossAppImportUrl(project.id, asset);
            action.href = link || crossAppDocumentUrl(project.id, asset).href;
            action.textContent = link ? "Import into Plot" : `Open in ${current === "survey" ? "Survey" : "Walkthru"}`;
            row.append(title, action);
            list.append(row);
          }
        }
        results.append(list.childElementCount ? list : "No documents in your shared projects.");
      }
    };
    for (const tab of tabs) tab.onclick = () => {
      current = tab.dataset.importApp === "walkthru" ? "walkthru" : "survey";
      tabs.forEach((button) => button.setAttribute("aria-pressed", String(button === tab)));
      paint();
    };
    if (options.email) void Promise.all(options.projects.map(async (project) => ({
      project, rows: await listProjectCrossAppAssets(project.id),
    }))).then((rows) => { assets = rows; if (dialog.open) paint(); });
    paint();
  }
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
