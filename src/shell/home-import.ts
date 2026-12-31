import { dateWords } from "../vendor/survey-feel/utils/dateWords.js";
import { suiteAppOrigin } from "../suite/suite-config.ts";
import { projectFilesByApp, readAppAssets, usesSurveyPdf, type CrossAppAsset, type ProjectAsset, type TransferTarget } from "../suite/suite-transfer.ts";
import { fileListsFor } from "../suite/file-lists.ts";
import { deviceJobsImporter } from "../suite/device-jobs.ts";
import { microsoftConnected } from "../suite/microsoft-drive.ts";
import { checkGoogleDrive, googleDriveAvailable, googleDriveLinked } from "./google-drive-picker.ts";

import { isNightly } from "../document/nightly.ts";
import { FILE_ACCEPT } from "./file-import.ts";
import { openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import "../vendor/survey-feel/newImport.css";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { driveWord, keepWork, knownWork, workIsStale } from "../vendor/survey-feel/newImport.js";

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
 * New / Import, Survey's small window (home/SuiteImportModal.jsx, KAL-1067):
 * New document, then one row for each place a file can come from. An app is a
 * row only when this account has a file of that app in a Project; its files
 * open as a list in the same window, with the transfer link under them. A
 * file can be dropped anywhere on the window. The look is newImport.css, which
 * all three apps share. Plot has no paper tiles: its pages are print sheets.
 */
export const HOME_IMPORT_ACCEPT = `${FILE_ACCEPT},.plt,.kvjob`;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The files Plot takes, short enough for one line of the window. */
const KINDS = "PDF, CAD, Visio, Excel, job file or photo";
const APP_WORDS = { survey: "Survey", walkthru: "Walkthru" } as const;

function rowHtml(row: { attrs: string; icon: string; words: string; small?: string; side?: string | null }): string {
  return `<button type="button" class="new-import__row" aria-label="${row.side === "Connect" ? "Connect " : ""}${row.words}" ${row.attrs}><span class="new-import__icon">${row.icon}</span><span class="new-import__words"><span data-words>${row.words}</span>${row.small ?? ""}</span><span class="new-import__side">${row.side ?? ""}</span></button>`;
}

function appRowHtml(app: TransferTarget): string {
  return rowHtml({ attrs: `data-home-app="${app}" aria-haspopup="true"`, icon: icon(app === "survey" ? "surveyApp" : "walkthruApp", 18), words: APP_WORDS[app], side: icon("sChevRight", 14) });
}

export function homeImportBodyHtml(options: { storageOnly: boolean; google: boolean; googleConnected: boolean | null; microsoftConnected: boolean; apps?: readonly TransferTarget[] }): string {
  // `google` is whether anyone is signed in: Google Drive hangs on the Kal Voe account.
  const word = (connected: boolean | null) => driveWord({ signedIn: options.google, connected });
  const create = options.storageOnly ? "" : `<section aria-label="Create in Plot">${rowHtml({ attrs: "data-home-blank", icon: icon("sDoc", 18), words: "New document" })}</section>`;
  const file = options.storageOnly ? "" : `<input type="file" accept="${HOME_IMPORT_ACCEPT}${deviceJobsImporter() ? ",.json" : ""}" multiple hidden data-home-file-input />
      ${rowHtml({ attrs: 'data-home-files aria-describedby="home-import-formats"', icon: icon("sUpload", 18), words: "Choose a file", small: `<small id="home-import-formats">${KINDS}</small>` })}`;
  return `<div class="new-import" data-page="main" data-busy="false">
    <div class="new-import__main">${create}<section class="new-import__from" aria-labelledby="home-import-from"><h3 id="home-import-from">Import</h3>${file}
      ${rowHtml({ attrs: "data-home-microsoft", icon: icon("oneDrive", 18), words: "OneDrive / SharePoint", side: word(options.microsoftConnected) })}
      ${rowHtml({ attrs: "data-home-google", icon: icon("googleDrive", 18), words: "Google Drive", side: word(options.googleConnected) })}
      ${(options.apps ?? []).map(appRowHtml).join("")}
    </section></div>
  </div><div class="new-import__said"></div>`;
}

/** When the copy Plot would import was sent, for a file that comes as a copy; blank for one Plot reads as it is now. */
export function sentWords(asset: CrossAppAsset, now = new Date()): string {
  const at = asset.transferId && asset.sentAt ? new Date(asset.sentAt) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const day = at.toDateString() === now.toDateString() ? "today" : dateWords(at, undefined, { month: "short", day: "numeric", ...(at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
  return `Imports the copy sent ${day} at ${dateWords(at, undefined, { hour: "numeric", minute: "2-digit" })}`;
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

/** A list read again keeps every row where it stood; new ones come under them. */
export function inPlace<Row extends { id: string; projectId: string }>(shown: readonly Row[], next: readonly Row[]): Row[] {
  const key = (row: Row) => `${row.projectId}:${row.id}`;
  const byKey = new Map(next.map((row) => [key(row), row]));
  const stay = shown.flatMap((row) => byKey.get(key(row)) ?? []);
  const had = new Set(stay.map(key));
  return [...stay, ...next.filter((row) => !had.has(key(row)))];
}

/** One app's files in every Project: as this device saw them last time, then as they are now (KAL-1082). */
class AppFiles {
  rows: ProjectAsset[] | null;
  state: "asking" | "done" | "failed" = "done";
  /** Set by the list while it shows. */
  changed: () => void = () => undefined;
  private readonly app: TransferTarget;
  private readonly options: HomeImportOptions;
  constructor(app: TransferTarget, options: HomeImportOptions) {
    this.app = app;
    this.options = options;
    this.rows = fileListsFor(options.userId).get<ProjectAsset>(this.key)?.rows ?? null;
    this.ask();
  }
  private get key(): string { return `apps/${this.app}`; }
  ask(): void {
    if (this.state === "asking") return;
    this.state = "asking";
    const kept = fileListsFor(this.options.userId);
    void readAppAssets(this.app, this.options.projects.map((project) => project.id)).then((next) => {
      this.rows = inPlace(this.rows ?? [], next);
      this.state = "done";
      kept.put(this.key, { rows: next });
    }, () => { this.state = "failed"; }).then(() => this.changed());
  }
}

const OTHER_APPS = ["survey", "walkthru"] as const;
const deviceStorage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

/** The apps this device knows the account has files in, ready for the window's first frame. */
export function knownApps(userId: string | null, storage = deviceStorage()): TransferTarget[] {
  const known = knownWork(storage, userId);
  return OTHER_APPS.filter((app) => known?.apps[app]);
}

/** Ask the server, when the last answer is old. No answer (offline) changes nothing. */
export async function askApps(userId: string | null, storage = deviceStorage()): Promise<TransferTarget[] | null> {
  if (!userId || !workIsStale(knownWork(storage, userId), OTHER_APPS)) return null;
  try {
    keepWork(storage, userId, await projectFilesByApp());
    return knownApps(userId, storage);
  } catch {
    return null;
  }
}

export type HomeImportOptions = {
  storageOnly: boolean;
  userId: string | null;
  projects: readonly { id: string; name: string; editable: boolean }[];
  signIn: () => void;
  microsoft: () => void;
  google: () => void;
  blank: () => void;
  files: (files: readonly File[]) => void;
  /** Reads one file before the window closes: a file Plot can't open is refused here, in words. */
  check?: (file: File) => Promise<void>;
  surveyPdf: (projectId: string, asset: CrossAppAsset) => Promise<void>;
  transfer?: (link: string) => boolean;
};

export function showHomeImport(options: HomeImportOptions): void {
  if (document.querySelector("[data-home-import]")) return;
  const google = googleDriveAvailable();
  const apps = options.storageOnly ? [] : knownApps(options.userId);
  let importing = false;
  const dialog = openHomeDialog({
    title: options.storageOnly ? "Connected Storage" : "New / Import",
    width: 400,
    className: "home-import-card",
    bodyHtml: homeImportBodyHtml({ storageOnly: options.storageOnly, google, googleConnected: googleDriveLinked(), microsoftConnected: microsoftConnected(), apps }),
  });
  const card = dialog.card;
  card.setAttribute("data-home-import", "");
  const page = card.querySelector<HTMLElement>(".new-import")!;
  const from = card.querySelector<HTMLElement>(".new-import__from")!;
  // Focus starts on the first row, not the x.
  requestAnimationFrame(() => page.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }));
  const closeThen = (run: () => void) => {
    if (importing) return;
    dialog.close();
    run();
  };
  // The word comes, or goes, once the server says whether Google is connected; nothing else changes.
  if (google && !googleDriveLinked()) checkGoogleDrive(() => {
    const button = card.querySelector("[data-home-google]");
    if (!button) return;
    const word = driveWord({ signedIn: google, connected: googleDriveLinked() });
    button.setAttribute("aria-label", word === "Connect" ? "Connect Google Drive" : "Google Drive");
    button.querySelector(".new-import__side")!.textContent = word ?? "";
  });
  card.querySelector("[data-home-microsoft]")?.addEventListener("click", () => closeThen(options.microsoft));
  card.querySelector("[data-home-google]")?.addEventListener("click", () => closeThen(google ? options.google : options.signIn));
  card.querySelector("[data-home-blank]")?.addEventListener("click", () => closeThen(options.blank));

  // One line, always there, so words that come never grow the window. It holds the window while it works.
  const said = card.querySelector<HTMLElement>(".new-import__said")!;
  const say = (words: string, kind: "busy" | "error" | null) => {
    dialog.hold(kind === "busy");
    said.innerHTML = !kind ? "" : kind === "busy" ? `<p role="status">${esc(words)}</p>` : `<p role="alert">${esc(words)}</p>`;
  };

  const input = card.querySelector<HTMLInputElement>("[data-home-file-input]");
  const choose = card.querySelector<HTMLButtonElement>("[data-home-files]");
  // One file is read first: refused, the window stays with the reason in it, as in Survey (KAL-1067).
  const take = async (files: readonly File[]) => {
    if (importing || !files.length) return;
    if (files.length === 1 && options.check) {
      importing = true;
      say("", null);
      // Closing the window while it reads drops the file, so the window is not held.
      const slow = window.setTimeout(() => { say(`Reading ${files[0]!.name}…`, "busy"); dialog.hold(false); }, 400);
      try {
        await options.check(files[0]!);
        say("", null);
      } catch (error) {
        say(error instanceof Error ? error.message : "Plot can't read that file.", "error");
        return;
      } finally {
        window.clearTimeout(slow);
        importing = false;
      }
      if (!dialog.isOpen()) return;
    }
    closeThen(() => options.files(files));
  };
  choose?.addEventListener("click", () => input?.click());
  input?.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    void take(files);
  });
  if (choose) {
    // A file can be dropped anywhere on the window; the row says where it goes.
    let depth = 0;
    const isFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes("Files");
    const track = (step: number) => {
      depth = Math.max(0, depth + step);
      const over = depth > 0 && !importing;
      choose.dataset.dragging = String(over);
      choose.querySelector("[data-words]")!.textContent = over ? "Drop it here" : "Choose a file";
    };
    card.addEventListener("dragenter", (event) => { if (isFiles(event)) { event.preventDefault(); track(1); } });
    card.addEventListener("dragover", (event) => { if (isFiles(event)) { event.preventDefault(); if (event.dataTransfer) event.dataTransfer.dropEffect = importing ? "none" : "copy"; } });
    card.addEventListener("dragleave", (event) => { if (isFiles(event)) track(-1); });
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
      track(-depth);
      void take([...(event.dataTransfer?.files ?? [])]);
    });
  }
  if (options.storageOnly) return;

  const bindApp = (app: TransferTarget) => {
    // Asked for as the window opens, so the list is there when its row is pressed.
    const files = new AppFiles(app, options);
    const row = card.querySelector<HTMLButtonElement>(`[data-home-app="${app}"]`)!;
    row.addEventListener("click", () => showAppFiles({ app, files, row, page, options, say, close: dialog.close, busy: (on) => { importing = on; } }));
  };
  apps.forEach(bindApp);
  void askApps(options.userId).then((now) => {
    if (!card.isConnected) return;
    for (const app of now ?? []) {
      if (apps.includes(app)) continue;
      const late = document.createElement("div");
      late.className = "new-import__late";
      late.innerHTML = `<div>${appRowHtml(app)}</div>`;
      from.append(late);
      bindApp(app);
    }
  });
}

/** One app's files, over the window's first page at its size, so nothing jumps. */
function showAppFiles(input: {
  app: TransferTarget;
  files: AppFiles;
  row: HTMLElement;
  page: HTMLElement;
  options: HomeImportOptions;
  say: (words: string, kind: "busy" | "error" | null) => void;
  close: () => void;
  busy: (on: boolean) => void;
}): void {
  const { app, page, options, say } = input;
  const words = APP_WORDS[app];
  const list = document.createElement("section");
  list.className = "new-import__list";
  list.setAttribute("aria-label", `${words} files`);
  list.innerHTML = `<div class="new-import__bar"><button type="button" class="new-import__back" data-home-import-back>${icon("chevLeft", 14)}${words}</button><a href="${esc(suiteAppOrigin(app, isNightly()))}" target="_blank" rel="noreferrer">Open ${words}</a></div>
    <div class="new-import__files" data-home-account-files aria-live="polite"></div>
    <form class="new-import__transfer" novalidate data-home-import-link>
      <input data-kind="name" type="url" aria-label="Kal Voe transfer link" placeholder="Paste a transfer link" autocomplete="off" spellcheck="false" />
      <button type="submit" class="new-import__button" disabled>Import link</button>
    </form>`;
  page.append(list);
  page.dataset.page = "list";
  say("", null);
  const back = list.querySelector<HTMLButtonElement>("[data-home-import-back]")!;
  back.focus({ preventScroll: true });
  back.addEventListener("click", () => {
    input.files.changed = () => undefined;
    list.remove();
    page.dataset.page = "main";
    say("", null);
    input.row.focus({ preventScroll: true });
  });

  const link = list.querySelector<HTMLFormElement>("[data-home-import-link]")!;
  const linkField = link.querySelector<HTMLInputElement>("input")!;
  const linkButton = link.querySelector<HTMLButtonElement>("button")!;
  linkField.addEventListener("input", () => { linkButton.disabled = !linkField.value.trim(); });
  link.addEventListener("submit", (event) => {
    event.preventDefault();
    if (options.transfer?.(linkField.value.trim())) {
      input.close();
      return;
    }
    say("Enter a valid Kal Voe transfer link.", "error");
    linkField.setAttribute("aria-invalid", "true");
    linkField.focus();
  });

  const importPdf = async (projectId: string, asset: CrossAppAsset, row: HTMLButtonElement) => {
    const buttons = [...list.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button:not(:disabled), input")];
    const side = row.querySelector<HTMLElement>(".new-import__side")!;
    input.busy(true);
    page.dataset.busy = "true";
    buttons.forEach((button) => { button.disabled = true; });
    side.innerHTML = '<span class="home-spinner"></span>';
    say(`Importing ${asset.name}…`, "busy");
    try {
      await options.surveyPdf(projectId, asset);
      say("", null);
      input.close();
    } catch (error) {
      say(failureWords("Plot couldn't import that PDF. Try again.", error), "error");
    } finally {
      input.busy(false);
      page.dataset.busy = "false";
      side.textContent = "Import";
      buttons.forEach((button) => { button.disabled = false; });
      draw();
    }
  };

  const rowOf = (project: HomeImportOptions["projects"][number], asset: CrossAppAsset) => {
    const item = document.createElement("li");
    const sent = sentWords(asset);
    const inside = (side: string) => `<span class="new-import__words">${esc(asset.name)}<small>${esc(project.name)}</small>${sent ? `<small>${esc(sent)}</small>` : ""}</span><span class="new-import__side">${side}</span>`;
    if (usesSurveyPdf(asset)) {
      const action = document.createElement("button");
      action.type = "button";
      action.className = "new-import__row";
      action.innerHTML = inside("Import");
      action.onclick = () => void importPdf(project.id, asset, action);
      item.append(action);
    } else {
      const action = document.createElement("a");
      action.className = "new-import__row";
      const href = (project.editable || asset.app === "survey") && crossAppImportUrl(project.id, asset);
      action.href = href || crossAppDocumentUrl(project.id, asset).href;
      action.innerHTML = inside(href ? "Import" : `Open in ${words}`);
      item.append(action);
    }
    return item;
  };

  const host = list.querySelector<HTMLElement>("[data-home-account-files]")!;
  const { files } = input;
  const byId = new Map(options.projects.map((project) => [project.id, project]));
  let shown = "";
  const draw = () => {
    const rows = (files.rows ?? []).filter((asset) => byId.has(asset.projectId));
    const now = JSON.stringify([rows, files.state === "failed", files.rows === null]);
    // The same answer as before: the row in hand, and the focus on it, stay. While a file comes in the list waits.
    if (now === shown || page.dataset.busy === "true") return;
    shown = now;
    const held = host.contains(document.activeElement);
    const parts: HTMLElement[] = [];
    if (rows.length) {
      const all = document.createElement("ul");
      all.append(...rows.map((asset) => rowOf(byId.get(asset.projectId)!, asset)));
      parts.push(all);
    }
    if (files.state === "failed") {
      const failed = document.createElement("div");
      failed.className = "new-import__failed";
      failed.setAttribute("role", "status");
      failed.innerHTML = `<span>${rows.length ? `Plot couldn't get your newest ${words} files.` : `Plot couldn't get your ${words} files.`}</span><button type="button" class="new-import__button">Try again</button>`;
      failed.querySelector("button")!.onclick = () => {
        back.focus({ preventScroll: true });
        files.ask();
        draw();
      };
      parts.push(failed);
    } else if (files.rows === null) {
      const wait = document.createElement("div");
      wait.setAttribute("role", "status");
      wait.setAttribute("aria-label", `Loading ${words} files…`);
      wait.innerHTML = [62, 44, 70, 52, 38].map((width) => `<div class="new-import__wait" aria-hidden="true"><i style="width:${width}%"></i></div>`).join("");
      parts.push(wait);
    } else if (!rows.length) {
      const none = document.createElement("p");
      none.textContent = `No ${words} documents in your shared projects.`;
      parts.push(none);
    }
    const top = host.scrollTop;
    host.replaceChildren(...parts);
    host.scrollTop = top;
    if (held) back.focus({ preventScroll: true });
  };
  files.changed = draw;
  // Failed while the window's first page showed: the press asks again.
  if (files.state === "failed") files.ask();
  draw();
}
