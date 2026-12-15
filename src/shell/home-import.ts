import { suiteAppOrigin } from "../suite/suite-config.ts";
import { listProjectCrossAppAssets, usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { microsoftConnected } from "../suite/microsoft-drive.ts";
import { checkGoogleDrive, googleDriveAvailable, googleDriveConnected, openGoogleDrive } from "./google-drive-picker.ts";

import { isNightly } from "../document/nightly.ts";

export function crossAppDocumentUrl(projectId: string, asset: CrossAppAsset): URL {
  const origin = suiteAppOrigin(asset.app, isNightly());
  if (asset.app === "walkthru") return new URL(`/survey-projects/${projectId}/walks/${asset.id}`, origin);
  const url = new URL(origin);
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
  open?: () => void;
  blank: () => void;
  project: () => void;
  file: (file: File) => void;
  surveyPdf: (projectId: string, asset: CrossAppAsset) => Promise<void>;
}): void {
  if (document.querySelector(".home-import")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "dialog home-import";
  dialog.setAttribute("aria-labelledby", "home-import-heading");
  // The modal trap (modal-trap.ts) keeps Tab inside, as Survey's Create project does (issue 845).
  dialog.setAttribute("aria-modal", "true");
  const google = googleDriveAvailable();
  dialog.innerHTML = `
    <header><h2 id="home-import-heading">${options.storageOnly ? "Connected Storage" : "New / Import"}</h2>
      <form method="dialog"><button class="p-btn">Close</button></form></header>
    ${options.storageOnly ? "" : `<section><h3>Create</h3>
      <div class="home-import-actions">
        ${options.open ? '<button class="p-btn" data-home-open>Open existing document…</button>' : ""}
        <button class="p-btn" data-home-blank>Start blank document</button>
        ${options.newProject ? '<button class="p-btn" data-home-new-project>New project</button>' : ""}
      </div>
    </section>
    <section><h3>From your Kal Voe account</h3>
      <div class="home-import-actions" role="group" aria-label="Kal Voe apps">
        <button class="p-btn" data-import-app="survey" aria-pressed="true">Survey</button>
        <button class="p-btn" data-import-app="walkthru" aria-pressed="false">Walkthru</button>
      </div>
      <div data-home-account-files aria-live="polite"></div>
      <p class="home-import-status" role="status" hidden></p>
    </section>`}
    <section><h3>From Cloud Storage</h3><div class="home-import-actions">
      <button class="p-btn" data-home-microsoft>${microsoftConnected() ? "" : "Connect "}OneDrive / SharePoint</button>
      <button class="p-btn" data-home-google ${google ? "" : "disabled"}>${googleDriveConnected() ? "" : "Connect "}Google Drive</button>
    </div>${google ? "" : `<p class="landing-empty-note">Sign in to Kal Voe to use Google Drive.</p>`}</section>
    ${options.storageOnly ? "" : `<section><h3>From this device</h3><div class="home-import-actions">
      <button class="p-btn" data-home-files>Upload Visio, PDF, .kvjob or Excel</button>
      <input type="file" accept=".vsdx,.pdf,.kvjob,.xlsx,.xls,.csv" hidden>
    </div></section>`}
  `;
  const closeThen = (run: () => void) => { dialog.close(); run(); };
  // The label says Connect until the server says Google is connected; the
  // button keeps its place, only its words change.
  if (google && !googleDriveConnected()) checkGoogleDrive(() => {
    const button = dialog.querySelector("[data-home-google]");
    if (button && googleDriveConnected()) button.textContent = "Google Drive";
  });
  dialog.querySelector("[data-home-microsoft]")?.addEventListener("click", () => closeThen(options.microsoft));
  dialog.querySelector("[data-home-google]")?.addEventListener("click", () => closeThen(() => openGoogleDrive(options.file)));
  const open = options.open;
  if (open) dialog.querySelector("[data-home-open]")?.addEventListener("click", () => closeThen(open));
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
    const status = dialog.querySelector<HTMLParagraphElement>(".home-import-status")!;
    let importing = false;
    dialog.addEventListener("cancel", (event) => { if (importing) event.preventDefault(); });
    const importPdf = async (projectId: string, asset: CrossAppAsset) => {
      if (importing) return;
      importing = true;
      const buttons = [...dialog.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
      buttons.forEach((button) => { button.disabled = true; });
      results.inert = true;
      status.hidden = false;
      status.textContent = `Importing ${asset.name}…`;
      try {
        await options.surveyPdf(projectId, asset);
        dialog.close();
      } catch (error) {
        status.textContent = error instanceof Error ? error.message : "Plot couldn't import that PDF. Try again.";
      } finally {
        importing = false;
        results.inert = false;
        buttons.forEach((button) => { button.disabled = false; });
      }
    };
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
            row.append(title);
            if (usesSurveyPdf(asset)) {
              const action = document.createElement("button");
              action.type = "button";
              action.className = "p-btn";
              action.textContent = "Import into Plot";
              action.onclick = () => void importPdf(project.id, asset);
              row.append(action);
            } else {
              const action = document.createElement("a");
              action.className = "p-btn";
              const link = (project.editable || asset.app === "survey") && crossAppImportUrl(project.id, asset);
              action.href = link || crossAppDocumentUrl(project.id, asset).href;
              action.textContent = link ? "Import into Plot" : `Open in ${current === "survey" ? "Survey" : "Walkthru"}`;
              row.append(action);
            }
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
