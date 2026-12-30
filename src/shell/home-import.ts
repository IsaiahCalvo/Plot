import { suiteAppOrigin } from "../suite/suite-config.ts";
import { listProjectCrossAppAssets, usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import { deviceJobsImporter } from "../suite/device-jobs.ts";
import { microsoftConnected } from "../suite/microsoft-drive.ts";
import { checkGoogleDrive, googleDriveAvailable, googleDriveConnected, openGoogleDrive } from "./google-drive-picker.ts";

import { isNightly } from "../document/nightly.ts";
import { FILE_ACCEPT, FILE_KINDS } from "./file-import.ts";
import { openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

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

/**
 * New / Import, Survey's (SuiteImportModal.jsx, KAL-907 round 5 P8 and
 * decision 11): a 640px DialogCard over a dimmed page, its × in the
 * head, a press outside closes it. The create buttons in a row with no
 * heading (New document, New project), then From your Kal Voe account (Survey / Walkthru switch, Open
 * Survey, the file list, the Kal Voe transfer link field), From Cloud
 * Storage, and From this device: a dashed drop zone, "Choose a file or drop
 * it here", with the kinds Plot takes under it.
 */
export const HOME_IMPORT_ACCEPT = `${FILE_ACCEPT},.plt,.kvjob`;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function homeImportBodyHtml(options: { storageOnly: boolean; email: string | null; open: boolean; google: boolean; googleConnected: boolean; microsoftConnected: boolean }): string {
  const create = options.storageOnly ? "" : `<section aria-label="Create in Plot"><div class="home-import-actions">
      <button type="button" class="home-dialog-btn" data-home-blank>New document</button>
      <button type="button" class="home-dialog-btn" data-home-new-project>New project</button>
    </div></section>`;
  const account = options.storageOnly ? "" : `<section><h3>From your Kal Voe account</h3>${options.email
    ? `<div class="home-import-account">
        <div class="home-import-account-nav"><div class="home-import-sources" role="group" aria-label="Kal Voe source">
          <button type="button" class="home-dialog-btn" data-import-app="survey" aria-pressed="true">Survey</button>
          <button type="button" class="home-dialog-btn" data-import-app="walkthru" aria-pressed="false">Walkthru</button>
        </div><a class="home-import-open-app" data-home-import-open-app href="#" target="_blank" rel="noreferrer">Open Survey</a></div>
        <section class="home-import-results" aria-label="Survey files" data-home-account-files aria-live="polite"></section>
      </div>
      <form class="home-import-link" novalidate data-home-import-link>
        <label for="home-import-link-field">Kal Voe transfer link</label>
        <input id="home-import-link-field" data-kind="name" type="url" autocomplete="off" spellcheck="false" />
        <button type="submit" class="home-dialog-btn" disabled>Import link</button>
      </form>`
    : '<button type="button" class="home-dialog-btn" data-home-import-sign-in>Sign in to see your Kal Voe files</button>'}</section>`;
  const cloud = `<section><h3>From Cloud Storage</h3><div class="home-import-actions">
      <button type="button" class="home-dialog-btn" data-home-microsoft>${options.microsoftConnected ? "" : "Connect "}OneDrive / SharePoint</button>
      <button type="button" class="home-dialog-btn" data-home-google${options.google ? "" : ' disabled aria-describedby="home-import-google-note"'}>${!options.google || options.googleConnected ? "" : "Connect "}Google Drive</button>
    </div>${options.google ? "" : '<p class="home-import-note" id="home-import-google-note">Sign in to Kal Voe to use Google Drive.</p>'}</section>`;
  const device = options.storageOnly ? "" : `<section><h3>From this device</h3>
      <input type="file" accept="${HOME_IMPORT_ACCEPT}${deviceJobsImporter() ? ",.json" : ""}" multiple hidden data-home-file-input />
      <button type="button" class="home-import-drop" data-home-files aria-label="Choose a file" aria-describedby="home-import-formats">
        ${icon("sUpload", 19)}<span><strong>Choose a file</strong><span class="home-import-drop-hint"> or drop it here</span><small id="home-import-formats">${FILE_KINDS}${deviceJobsImporter() ? ", Plot jobs file (.json)" : ""}</small></span>
      </button>${options.open ? '<div class="home-import-actions home-import-open-row"><button type="button" class="home-dialog-btn" data-home-open>Open existing document…</button></div>' : ""}</section>`;
  return `<div class="home-import">${create}${account}${cloud}${device}</div>`;
}

/** When the copy Plot would import was sent, for a file that comes as a copy; blank for one Plot reads as it is now. */
export function sentWords(asset: CrossAppAsset, now = new Date()): string {
  const at = asset.transferId && asset.sentAt ? new Date(asset.sentAt) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const day = at.toDateString() === now.toDateString() ? "today" : at.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
  return `Imports the copy sent ${day} at ${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
}

/**
 * The walk in a .kvjob is on this device already, in the document named: update that one, or make a second one. Answers
 * null when the designer does neither. `project`: the Project it was sent to, when the document here is in none and goes there with it.
 */
export function askSameWalk(input: { walk: string; document: string; survey?: boolean; project?: string }): Promise<"update" | "new" | null> {
  const it = input.project ? `Update it to put it in ${input.project} and see` : "Update it to see";
  return new Promise((resolve) => {
    let answer: "update" | "new" | null = null;
    const dialog = openHomeDialog({
      title: input.survey ? "This job is already in Plot" : "This walk is already in Plot",
      message: input.survey ? `${input.document} came from ${input.walk === input.document ? "this Survey job" : `${input.walk} in Survey`}. ${it} what changed in Survey, or make a new document.` : `${input.document} came from ${input.walk === input.document ? "this walk" : `the walk ${input.walk}`}. ${it} what changed in the walk, or make a new document.`,
      width: 440,
      footerHtml: `<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="button" class="home-dialog-btn" data-home-walk="new">New document</button><button type="button" class="home-dialog-btn is-primary" data-home-walk="update">Update it</button>`,
      onClose: () => resolve(answer),
    });
    dialog.card.querySelector("[data-home-dialog-cancel]")?.addEventListener("click", () => dialog.close());
    dialog.card.querySelectorAll<HTMLButtonElement>("[data-home-walk]").forEach((button) => button.addEventListener("click", () => {
      answer = button.dataset.homeWalk === "new" ? "new" : "update";
      dialog.close();
    }));
  });
}

const ASSET_READS_AT_ONCE = 6;
const ASSETS_KEPT_MS = 30_000;
/** Each project's files as last read: opening the window again right away asks nothing (#900). */
const assetCache = new Map<string, { at: number; rows: CrossAppAsset[] }>();
function freshAssets(email: string | null, projectId: string): CrossAppAsset[] | undefined {
  const kept = assetCache.get(`${email}:${projectId}`);
  return kept && Date.now() - kept.at < ASSETS_KEPT_MS ? kept.rows : undefined;
}

/** Read each project's files, a few projects at once, until `got` says the window has closed. */
export async function readProjectAssets(projectIds: readonly string[], read: (projectId: string) => Promise<CrossAppAsset[]>, got: (projectId: string, rows: CrossAppAsset[]) => boolean): Promise<void> {
  const waiting = [...projectIds];
  let open = true;
  const next = async (): Promise<void> => {
    for (let id = waiting.shift(); id !== undefined && open; id = waiting.shift()) open = got(id, await read(id)) && open;
  };
  await Promise.all(Array.from({ length: ASSET_READS_AT_ONCE }, next));
}

export function showHomeImport(options: {
  storageOnly: boolean;
  email: string | null;
  projects: readonly { id: string; name: string; editable: boolean }[];
  signIn: () => void;
  microsoft: () => void;
  open?: () => void;
  blank: () => void;
  project: () => void;
  files: (files: readonly File[]) => void;
  surveyPdf: (projectId: string, asset: CrossAppAsset) => Promise<void>;
  transfer?: (link: string) => boolean;
}): void {
  if (document.querySelector("[data-home-import]")) return;
  const google = googleDriveAvailable();
  let importing = false;
  const dialog = openHomeDialog({
    title: options.storageOnly ? "Connected Storage" : "New / Import",
    width: 640,
    className: "home-import-card",
    bodyHtml: homeImportBodyHtml({ storageOnly: options.storageOnly, email: options.email, open: Boolean(options.open), google, googleConnected: googleDriveConnected(), microsoftConnected: microsoftConnected() }),
  });
  const card = dialog.card;
  card.setAttribute("data-home-import", "");
  const closeThen = (run: () => void) => {
    if (importing) return;
    dialog.close();
    run();
  };
  // The label says Connect until the server says Google is connected; the button keeps its place, only its words change.
  if (google && !googleDriveConnected()) checkGoogleDrive(() => {
    const button = card.querySelector("[data-home-google]");
    if (button && googleDriveConnected()) button.textContent = "Google Drive";
  });
  card.querySelector("[data-home-microsoft]")?.addEventListener("click", () => closeThen(options.microsoft));
  card.querySelector("[data-home-google]")?.addEventListener("click", () => closeThen(() => openGoogleDrive((file) => options.files([file]))));
  const open = options.open;
  if (open) card.querySelector("[data-home-open]")?.addEventListener("click", () => closeThen(open));
  card.querySelector("[data-home-blank]")?.addEventListener("click", () => closeThen(options.blank));
  card.querySelector("[data-home-new-project]")?.addEventListener("click", () => closeThen(options.project));
  card.querySelector("[data-home-import-sign-in]")?.addEventListener("click", () => closeThen(options.signIn));
  const input = card.querySelector<HTMLInputElement>("[data-home-file-input]");
  const drop = card.querySelector<HTMLButtonElement>("[data-home-files]");
  const take = (files: readonly File[]) => {
    if (files.length) closeThen(() => options.files(files));
  };
  drop?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    take(files);
  });
  // Survey's drop zone: it lights while a file is over it (the accent edge) and takes what is dropped.
  let depth = 0;
  const isFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes("Files");
  drop?.addEventListener("dragenter", (event) => { if (isFiles(event)) { event.preventDefault(); depth++; drop.dataset.dragging = "true"; } });
  drop?.addEventListener("dragover", (event) => { if (isFiles(event)) { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = "copy"; } });
  drop?.addEventListener("dragleave", () => { depth = Math.max(0, depth - 1); if (!depth) delete drop.dataset.dragging; });
  drop?.addEventListener("drop", (event) => {
    event.preventDefault();
    event.stopPropagation();
    depth = 0;
    delete drop.dataset.dragging;
    take([...(event.dataTransfer?.files ?? [])]);
  });
  const results = card.querySelector<HTMLElement>("[data-home-account-files]");
  // Survey's foot: a spinner and what is running, or what went wrong. It holds the window while it works.
  const say = (words: string, kind: "busy" | "error" | null) => {
    card.querySelector(".home-import-feedback")?.remove();
    dialog.hold(kind === "busy");
    if (!kind) return;
    const foot = document.createElement("div");
    foot.className = "home-dialog-foot home-import-feedback";
    foot.innerHTML = kind === "busy" ? `<p role="status"><span class="home-spinner"></span>${esc(words)}</p>` : `<p class="is-error" role="alert">${esc(words)}</p>`;
    card.append(foot);
  };
  const link = card.querySelector<HTMLFormElement>("[data-home-import-link]");
  const linkField = link?.querySelector<HTMLInputElement>("input");
  const linkButton = link?.querySelector<HTMLButtonElement>("button[type=submit]");
  linkField?.addEventListener("input", () => { if (linkButton) linkButton.disabled = !linkField.value.trim(); });
  link?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!linkField) return;
    if (options.transfer?.(linkField.value.trim())) {
      dialog.close();
      return;
    }
    say("Enter a valid Kal Voe transfer link.", "error");
    linkField.setAttribute("aria-invalid", "true");
    linkField.focus();
  });
  if (results) {
    const importPdf = async (projectId: string, asset: CrossAppAsset) => {
      if (importing) return;
      importing = true;
      const buttons = [...card.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
      buttons.forEach((button) => { button.disabled = true; });
      results.inert = true;
      say(`Importing ${asset.name}…`, "busy");
      try {
        await options.surveyPdf(projectId, asset);
        importing = false;
        say("", null);
        dialog.close();
      } catch (error) {
        say(failureWords("Plot couldn't import that PDF. Try again.", error), "error");
      } finally {
        importing = false;
        results.inert = false;
        buttons.forEach((button) => { button.disabled = false; });
      }
    };
    const tabs = [...card.querySelectorAll<HTMLButtonElement>("[data-import-app]")];
    const openApp = card.querySelector<HTMLAnchorElement>("[data-home-import-open-app]");
    let current: CrossAppAsset["app"] = "survey";
    // Each project's files, filled in as they arrive. Rows show in project order, so a late one never pushes a row down.
    const assets: (CrossAppAsset[] | undefined)[] = options.projects.map((project) => freshAssets(options.email, project.id));
    let list = document.createElement("ul");
    let shown = 0;
    const rowOf = (project: typeof options.projects[number], asset: CrossAppAsset) => {
      const app = current === "survey" ? "Survey" : "Walkthru";
      const row = document.createElement("li");
      const sent = sentWords(asset);
      row.innerHTML = `<span>${esc(asset.name)}<small>${esc(project.name)}</small>${sent ? `<small>${esc(sent)}</small>` : ""}</span>`;
      if (usesSurveyPdf(asset)) {
        const action = document.createElement("button");
        action.type = "button";
        action.className = "home-dialog-btn";
        action.textContent = "Import into Plot";
        action.onclick = () => void importPdf(project.id, asset);
        row.append(action);
      } else {
        const action = document.createElement("a");
        action.className = "home-dialog-btn";
        const href = (project.editable || asset.app === "survey") && crossAppImportUrl(project.id, asset);
        action.href = href || crossAppDocumentUrl(project.id, asset).href;
        action.textContent = href ? "Import into Plot" : `Open in ${app}`;
        row.append(action);
      }
      return row;
    };
    const more = document.createElement("p");
    more.setAttribute("role", "status");
    const extend = () => {
      while (shown < assets.length && assets[shown]) {
        const project = options.projects[shown]!;
        list.append(...assets[shown]!.filter((asset) => asset.app === current).map((asset) => rowOf(project, asset)));
        shown += 1;
      }
      if (list.childElementCount && !list.isConnected) results.prepend(list);
      const done = shown === assets.length;
      const app = current === "survey" ? "Survey" : "Walkthru";
      const words = !done ? `Loading ${app} files…`
        : list.childElementCount ? "" : current === "survey" ? "No Survey documents in your shared projects." : "No Walkthru documents yet.";
      more.textContent = words;
      if (words) results.append(more);
      else more.remove();
    };
    const paint = () => {
      const app = current === "survey" ? "Survey" : "Walkthru";
      results.setAttribute("aria-label", `${app} files`);
      if (openApp) {
        openApp.textContent = `Open ${app}`;
        openApp.href = suiteAppOrigin(current, isNightly());
      }
      list = document.createElement("ul");
      list.className = "home-import-list";
      shown = 0;
      results.replaceChildren();
      extend();
    };
    for (const tab of tabs) tab.onclick = () => {
      current = tab.dataset.importApp === "walkthru" ? "walkthru" : "survey";
      tabs.forEach((button) => button.setAttribute("aria-pressed", String(button === tab)));
      paint();
    };
    // A few projects at a time: an account with 81 projects used to send 162 requests at once (#900).
    paint();
    void readProjectAssets(options.projects.filter((_, index) => !assets[index]).map((project) => project.id), listProjectCrossAppAssets, (projectId, rows) => {
      assets[options.projects.findIndex((project) => project.id === projectId)] = rows;
      assetCache.set(`${options.email}:${projectId}`, { at: Date.now(), rows });
      if (card.isConnected) extend();
      return card.isConnected;
    });
  }
}
