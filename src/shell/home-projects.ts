import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { suiteState } from "../suite/suite-account.ts";
import { archiveProject, createSharedProject, leaveSharedProject, listArchivedProjects, projectLimitWords, ProjectProblem, projectWords, readProjectEvents, readProjects, renameSharedProject, restoreProject } from "../suite/suite-projects.ts";
import { readProjectCrossAppAssets, usesSurveyPdf, type CrossAppAsset, type TransferTarget } from "../suite/suite-transfer.ts";
import { suiteAppOrigin } from "../suite/suite-config.ts";
import { onServerBack } from "../suite/server-watch.ts";
import { afterUndoWindow } from "../suite/undo-window.ts";
import { isNightly } from "../document/nightly.ts";
import { isUuid } from "../document/suite-link.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { freeCopyName, PROJECT_NAME_MAX } from "../vendor/survey-feel/home/projectNameRules.js";
import { crossAppImportUrl } from "./home-import.ts";
import { homeDialogEsc as esc, homePrompt, openHomeDialog } from "./home-dialog.ts";
import { docName, lockedReason } from "./home-docs.ts";
import { openCreateProject } from "./home-create-project.ts";
import { isLocalProject, keepArchivedProjects, projectActivityHtml, projectAppFilesHtml, projectListHeadHtml, projectPeople, projectRole, projectsHtml, projectStore, projectTab, projectTeamHtml, projectView, shownProjects, writeProjectGrid, type ProjectTab } from "./home-project-page.ts";
import { openProjectSettings } from "./home-project-settings.ts";
import { bindProjectTitle } from "./home-project-title.ts";
import { openInviteDialog, openTeamDialog } from "./home-team.ts";
import { showHomeToast } from "./home-toast.ts";
import { LOCAL_DRAWINGS, type HomeProject } from "./home.ts";

/**
 * What the project page and the project list do (KAL-1001 A81 to A94, E80):
 * one listener for every button, and the reads that fill the Team column, the
 * other apps' files and Activity. A read draws only its own part, so nothing
 * else on the page moves.
 */

export type HomeProjectDoc = LandingPlot & { homeProjectId?: string };
export type LocalProject = { id: string; name: string; count: number };
export type HomeProjectHooks = {
  /** The Projects page shows. */
  active: () => boolean;
  scope: () => { projects: readonly HomeProject[]; selectedProject?: HomeProject; plots: readonly HomeProjectDoc[]; loading: boolean };
  /** Every document that is not in Archive. */
  documents: () => readonly HomeProjectDoc[];
  query: () => string;
  projectQuery: () => string;
  bindRows: (root: ParentNode) => void;
  paint: (keep?: string | null) => void;
  redrawRows: () => void;
  open: (id: string | null) => void;
  openImport: () => void;
  openDocument: (path: string) => void;
  refresh: () => Promise<void>;
  copyFiles: (paths: readonly string[], project: { id: string; name: string }) => Promise<unknown>;
  importFiles: (files: readonly File[], projectId: string) => void;
  importSurvey: (projectId: string, asset: CrossAppAsset) => Promise<void>;
  exportFiles: (paths: readonly string[]) => void;
  send: (path: string, app: TransferTarget) => void;
  setArchived: (path: string, archive: boolean) => void;
  readLocal: () => LocalProject[];
  writeLocal: (projects: readonly LocalProject[]) => void;
};

let hooks: HomeProjectHooks;
const OFFLINE = "You are offline. Projects in your Kal Voe account need an internet connection to change.";
const shared = () => suiteState().projects;
const find = (id: string): HomeProject | undefined => hooks.scope().projects.find((project) => project.id === id);
const files = (id: string): HomeProjectDoc[] => hooks.documents().filter((plot) => plot.homeProjectId === id);
const online = (): boolean => globalThis.navigator?.onLine !== false && Boolean(suiteState().userId);

function trouble(lead: string, error: unknown): void {
  showHomeToast({ text: globalThis.navigator?.onLine === false ? OFFLINE : projectWords(lead, error), kind: "error" });
}

/* --- Reads, each drawing its own part --- */

const part = (selector: string): HTMLElement | null => (hooks.active() ? document.querySelector<HTMLElement>(selector) : null);
const chosen = (): HomeProject | undefined => (hooks.active() ? hooks.scope().selectedProject : undefined);

function drawList(): void {
  const list = part("[data-home-project-list]");
  const { projects, selectedProject, loading } = hooks.scope();
  // A row being dragged or with its menu open stays: the next paint brings the pictures.
  if (!list || !projects.length || list.querySelector(".is-lifted, .home-menu:not([hidden])")) return;
  const held = list.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
  const back = held?.dataset.homeProject ?? held?.closest<HTMLElement>(".home-project-item")?.querySelector<HTMLElement>("[data-home-project]")?.dataset.homeProject;
  list.innerHTML = projectsHtml(projects, selectedProject?.id ?? null, hooks.projectQuery(), shared());
  hooks.bindRows(list);
  if (back) list.querySelector<HTMLElement>(`[data-home-project="${CSS.escape(back)}"]`)?.focus({ preventScroll: true });
  const head = part("[data-projects-head]");
  if (head) head.outerHTML = projectListHeadHtml({ shown: shownProjects(projects, hooks.projectQuery()), loading, shared: shared() });
}

function drawPeople(): void {
  drawList();
  const project = chosen();
  if (!project) return;
  const team = part("[data-project-team]");
  if (team) team.outerHTML = projectTeamHtml(project.id);
  const about = part("[data-project-about]");
  const words = projectPeople(project.id)?.detail.description ?? "";
  if (about) {
    about.textContent = words;
    about.hidden = !words;
  }
  if (projectTab(project.id) === "activity") drawActivity();
  else hooks.redrawRows();
}

/** The two other apps' files, by the search too. */
export function drawProjectApps(): void {
  const project = chosen();
  const host = part("[data-project-apps]");
  if (host && project) host.innerHTML = projectAppFilesHtml(project.id, hooks.query(), projectRole(project.id, shared()) === "viewer");
}

function drawActivity(): void {
  const project = chosen();
  const host = part("[data-project-activity]");
  if (!host || !project) return;
  host.innerHTML = projectActivityHtml(project.id, suiteState().userId, new Set(hooks.documents().flatMap((plot) => plot.remote?.id ?? plot.share?.suite?.jobId ?? [])));
}

let peopleKey = "";
let peopleAsk = 0;
async function loadPeople(): Promise<void> {
  const ask = ++peopleAsk;
  const ids = shared().map((project) => project.id);
  projectStore.people = { value: projectStore.people.value, loading: true };
  try {
    const value = await readProjects(ids);
    if (ask === peopleAsk) projectStore.people = { value, loading: false };
  } catch (failed) {
    if (ask === peopleAsk) projectStore.people = { value: projectStore.people.value, failed, loading: false };
  }
  if (ask === peopleAsk) drawPeople();
}

async function loadAssets(id: string): Promise<void> {
  const before = projectStore.assets.get(id);
  if (before?.loading) return;
  projectStore.assets.set(id, { value: before?.value, loading: true });
  const owner = projectStore.owner;
  const next = await readProjectCrossAppAssets(id).then((value) => ({ value, loading: false }), (failed: unknown) => ({ value: before?.value, failed, loading: false }));
  if (owner !== projectStore.owner) return;
  projectStore.assets.set(id, next);
  drawProjectApps();
}

async function loadActivity(id: string, older = false): Promise<void> {
  const before = projectStore.activity.get(id);
  if (before?.loading || before?.value?.olderLoading) return;
  const known = before?.value;
  const owner = projectStore.owner;
  projectStore.activity.set(id, older && known ? { value: { ...known, olderLoading: true, olderFailed: undefined }, loading: false } : { value: known, loading: true });
  if (older || before?.failed) drawActivity();
  try {
    const page = await readProjectEvents(id, older ? known?.events.at(-1) ?? null : null);
    if (owner !== projectStore.owner) return;
    projectStore.activity.set(id, { value: { events: older && known ? [...known.events, ...page.events] : page.events, more: page.more }, loading: false });
  } catch (failed) {
    if (owner !== projectStore.owner) return;
    projectStore.activity.set(id, older && known ? { value: { ...known, olderLoading: false, olderFailed: failed }, loading: false } : { value: known, failed, loading: false });
  }
  drawActivity();
}

/** This person's projects in Archive: their copies here show as part of the project, not on their own. */
export async function loadArchivedProjects(): Promise<void> {
  const owner = suiteState().userId;
  if (!owner) return;
  try {
    const rows = await listArchivedProjects();
    if (suiteState().userId === owner) keepArchivedProjects(owner, rows);
  } catch {
    // The list kept from last time stands.
  }
}

/** Ask for what the page shows and does not have yet. */
function syncHomeProjects(): void {
  const account = suiteState();
  const owner = account.userId ?? "";
  if (owner !== projectStore.owner) {
    projectStore.owner = owner;
    projectStore.people = { loading: true };
    projectStore.assets.clear();
    projectStore.activity.clear();
    projectView.selected.clear();
    projectView.selecting = false;
    peopleKey = "";
    void loadArchivedProjects().then(() => hooks.paint());
  }
  if (!hooks.active()) return;
  bindTitle();
  // Offline it asks too, and hears "no" at once: the lists say so with Try again, and don't wait for ever.
  if (!owner || (!account.online && !account.problem)) return;
  const key = account.projects.map((project) => `${project.id} ${project.role} ${project.name}`).sort().join("\n");
  if (key !== peopleKey) {
    peopleKey = key;
    void loadPeople();
  }
  const project = chosen();
  if (!project || !isUuid(project.id)) return;
  if (!projectStore.assets.has(project.id)) void loadAssets(project.id);
  if (projectTab(project.id) === "activity" && !projectStore.activity.has(project.id)) void loadActivity(project.id);
}

/** The team or a setting changed here: read the people again, and what happened. */
function changed(id: string): void {
  void loadPeople();
  projectStore.activity.delete(id);
  if (chosen()?.id === id && projectTab(id) === "activity") void loadActivity(id);
}

/* --- The heading's name --- */

function bindTitle(): void {
  const project = chosen();
  if (!project || project.id === LOCAL_DRAWINGS || projectRole(project.id, shared()) === "viewer") return;
  if (document.querySelector("[data-home-project-title]")) return;
  bindProjectTitle(project, (name) => void rename(project, name));
}

async function rename(project: { id: string; name: string }, name: string): Promise<void> {
  if (isLocalProject(project.id)) {
    const list = hooks.readLocal();
    const next = { id: project.id, name, count: 0 };
    try {
      hooks.writeLocal(list.some((each) => each.id === project.id) ? list.map((each) => (each.id === project.id ? { ...each, name } : each)) : [...list, next]);
    } catch {
      showHomeToast({ text: "Plot couldn't rename the project.", kind: "error" });
    }
    hooks.paint();
    return;
  }
  try {
    await renameSharedProject(project.id, project.name, name);
  } catch (error) {
    trouble("Couldn’t rename the project", error);
  }
  hooks.paint();
}

/* --- Create project --- */

export async function openNewProject(): Promise<void> {
  const signedIn = Boolean(suiteState().userId);
  if (signedIn) {
    try {
      const limit = await projectLimitWords();
      if (limit) {
        limitToast(limit);
        return;
      }
    } catch (error) {
      trouble("Couldn’t start a new project", error);
      return;
    }
  }
  openCreateProject({
    onDevice: !signedIn,
    create: async (name, picked) => {
      let made: { id: string; name: string };
      if (signedIn) {
        const limit = await projectLimitWords();
        if (limit) throw new ProjectProblem(limit);
        made = await createSharedProject(name);
        await hooks.refresh();
      } else {
        made = { id: `local:${crypto.randomUUID()}`, name };
        hooks.writeLocal([...hooks.readLocal(), { ...made, count: 0 }]);
      }
      hooks.open(made.id);
      if (picked.length) hooks.importFiles(picked, made.id);
    },
  });
}

function limitToast(text: string): void {
  showHomeToast({
    text, kind: "warn", ms: 10_000,
    action: { label: "See plans", run: () => { window.open(`${suiteAppOrigin("survey", isNightly())}/?settings=subscription`, "_blank", "noopener"); } },
  });
}

/* --- What the menus and the heading do --- */

/** One document goes at once; with more, he picks which. */
function send(project: HomeProject, app: TransferTarget): void {
  const rows = files(project.id).filter((plot) => !plot.damage);
  if (!rows.length) return;
  if (rows.length === 1) return hooks.send(rows[0]!.path, app);
  const name = app === "survey" ? "Survey" : "Walkthru";
  const dialog = openHomeDialog({
    eyebrow: project.name,
    title: `Send to ${name}`,
    message: "Pick the document to send.",
    width: 420,
    bodyHtml: `<div class="home-pick-list">${rows.map((plot) => `<button type="button" class="home-pick-row" data-send-path="${esc(plot.path)}">${esc(docName(plot))}</button>`).join("")}</div>`,
    footerHtml: '<button type="button" class="home-dialog-btn" data-send-cancel>Cancel</button>',
  });
  dialog.card.addEventListener("click", (event) => {
    const target = event.target as Element;
    const path = target.closest<HTMLElement>("[data-send-path]")?.dataset.sendPath;
    if (target.closest("[data-send-cancel]")) dialog.close();
    if (!path) return;
    dialog.close();
    hooks.send(path, app);
  });
}

let working = false;
/** One change to a project at a time. */
async function job(lead: string, run: () => Promise<void>): Promise<void> {
  if (working) return;
  working = true;
  try {
    await run();
  } catch (error) {
    trouble(lead, error);
  } finally {
    working = false;
  }
}

/** Duplicate (Survey's): "Name (copy)", with Plot's documents in it, that only he can see. */
function duplicate(projects: readonly HomeProject[]): Promise<void> {
  const many = projects.length > 1;
  return job(many ? "Couldn’t duplicate the projects" : "Couldn’t duplicate the project", async () => {
    if (projects.some((project) => isUuid(project.id))) {
      const limit = await projectLimitWords();
      if (limit) return limitToast(limit);
    }
    let left = false;
    for (const project of projects) {
      const name = freeCopyName(project.name, hooks.scope().projects.map((each) => each.name));
      const paths = files(project.id).filter((plot) => !plot.damage).map((plot) => plot.path);
      let made: { id: string; name: string };
      if (isUuid(project.id)) {
        made = await createSharedProject(name);
        left ||= Boolean(projectStore.assets.get(project.id)?.value?.length);
      } else {
        made = { id: `local:${crypto.randomUUID()}`, name };
        hooks.writeLocal([...hooks.readLocal(), { ...made, count: 0 }]);
      }
      if (paths.length) await hooks.copyFiles(paths, made);
    }
    leaveSelecting();
    await hooks.refresh();
    const local = projects.every((project) => !isUuid(project.id));
    const words = many ? `${projects.length} projects copied.${local ? "" : " Only you can see the copies until you share them."}` : `Project copied.${local ? "" : " Only you can see the copy until you share it."}`;
    showHomeToast({ text: left ? `${words} It holds the Plot documents. Survey and Walkthru files stay in the first project.` : words, ms: left ? 9000 : undefined });
  });
}

/** Projects on their way out, gone from the list before the server says so. */
export const leavingProjects = new Set<string>();

/** Delete (E80): to Archive at once, with Undo. Deleting for good is only in Archive. */
function remove(projects: readonly HomeProject[]): Promise<void> {
  const many = projects.length > 1;
  const locked = lockedReason(projects.flatMap((project) => (isUuid(project.id) ? [] : files(project.id))), "delete");
  if (locked) {
    showHomeToast({ text: locked, kind: "error" });
    return Promise.resolve();
  }
  const away = projects.some((project) => project.id === chosen()?.id);
  return job(many ? "Couldn’t archive the projects" : "Couldn’t archive the project", async () => {
    const locals = hooks.readLocal();
    const gone: { project: HomeProject; paths: string[] }[] = [];
    for (const project of projects) leavingProjects.add(project.id);
    if (away) hooks.open(null);
    else hooks.paint();
    try {
      for (const project of projects) {
        if (isUuid(project.id)) await archiveProject(project.id);
        const paths = isUuid(project.id) ? [] : files(project.id).map((plot) => plot.path);
        for (const path of paths) hooks.setArchived(path, true);
        if (!isUuid(project.id)) hooks.writeLocal(hooks.readLocal().filter((each) => each.id !== project.id));
        gone.push({ project, paths });
      }
    } finally {
      leaveSelecting();
      if (gone.length) await hooks.refresh();
      for (const project of projects) leavingProjects.delete(project.id);
      hooks.paint();
      if (gone.length) showHomeToast({
        text: gone.length > 1 ? `Moved ${gone.length} projects to Archive` : "Project moved to Archive",
        undo: gone.length > 1 ? "many" : "one",
        action: { label: "Undo", run: () => void job("Couldn’t restore from Archive", async () => {
          let note: string | null = null;
          for (const { project, paths } of gone) {
            if (isUuid(project.id)) note = await restoreProject(project.id) ?? note;
            for (const path of paths) hooks.setArchived(path, false);
          }
          const back = locals.filter((each) => gone.some(({ project }) => project.id === each.id));
          if (back.length) hooks.writeLocal([...hooks.readLocal(), ...back]);
          await hooks.refresh();
          if (gone.length === 1) hooks.open(gone[0]!.project.id);
          if (note) showHomeToast({ text: note });
        }) },
      });
    }
  });
}

/** Restore from Archive, or back into it on Undo: which moved, what the server renamed, and why one could not. */
export async function moveArchivedProjects(ids: readonly string[], archive: boolean): Promise<{ done: string[]; note: string | null; failed: string }> {
  const done: string[] = [];
  let note: string | null = null;
  let failed = "";
  try {
    for (const id of ids) {
      if (archive) await archiveProject(id);
      else note = await restoreProject(id) ?? note;
      done.push(id);
    }
  } catch (error) {
    failed = globalThis.navigator?.onLine === false ? OFFLINE : projectWords(archive ? "Couldn’t archive the project" : "Couldn’t restore from Archive", error);
  }
  if (done.length) await hooks.refresh();
  return { done, note, failed };
}

/** Leave project: gone at once, and Undo until the 5 seconds are up or Plot closes; only then are they taken out. */
function leave(project: HomeProject): void {
  if (!online()) {
    showHomeToast({ text: OFFLINE, kind: "error" });
    return;
  }
  leavingProjects.add(project.id);
  if (chosen()?.id === project.id) hooks.open(null);
  else hooks.paint();
  const back = () => {
    leavingProjects.delete(project.id);
    hooks.paint();
  };
  const stay = afterUndoWindow(() => {
    void leaveSharedProject(project.id).then(() => hooks.refresh(), (error: unknown) => trouble("Could not save that change", error)).finally(back);
  }, 5000);
  showHomeToast({ text: `You left ${project.name}`, ms: 5000, steady: true, action: { label: "Undo", run: () => { stay(); back(); } } });
}

function act(what: string, id: string): void {
  const project = find(id);
  if (!project) return;
  const who = { id: project.id, name: project.name };
  const paths = files(id).filter((plot) => !plot.damage).map((plot) => plot.path);
  if (what === "open") hooks.open(id);
  else if (what === "rename") void homePrompt({ title: "Rename project", label: "Project name", value: project.name, confirm: "Save", maxLength: PROJECT_NAME_MAX }).then((name) => { if (name) void rename(who, name); });
  else if (what === "settings") openProjectSettings(who, projectRole(id, shared()), () => { changed(id); void hooks.refresh(); });
  else if (what === "duplicate") void duplicate([project]);
  else if (what === "survey" || what === "walkthru") send(project, what);
  else if (what === "team") openTeamDialog(who, { owner: projectRole(id, shared()) === "owner", changed: () => changed(id) });
  else if (what === "link") openInviteDialog(who, () => changed(id));
  else if (what === "export") hooks.exportFiles(paths);
  else if (what === "leave") leave(project);
  else if (what === "delete") void remove([project]);
}

/* --- Select mode in the list --- */

export function leaveSelecting(): void {
  projectView.selecting = false;
  projectView.selected.clear();
}

function drawSelection(keep: string): void {
  hooks.paint(keep);
}

function tick(id: string): void {
  if (projectView.selected.has(id)) projectView.selected.delete(id);
  else projectView.selected.add(id);
}

async function importAsset(project: HomeProject, id: string): Promise<void> {
  const asset = projectStore.assets.get(project.id)?.value?.find((each) => each.id === id);
  if (!asset || projectStore.importing) return;
  projectStore.importing = id;
  projectStore.importFailed = null;
  drawProjectApps();
  const link = usesSurveyPdf(asset) ? null : crossAppImportUrl(project.id, asset);
  if (link) {
    // Its review opens as the page loads with the walk in its address.
    window.location.assign(link);
    return;
  }
  try {
    await hooks.importSurvey(project.id, asset);
  } catch (error) {
    projectStore.importFailed = { id, words: failureWords("Couldn’t import this file", error, { alwaysSay: true }) };
  } finally {
    projectStore.importing = null;
    drawProjectApps();
  }
}

/** The page's and the list's clicks. True when it was one of these. */
function pressed(target: Element): boolean {
  const at = <K extends string>(attr: K) => target.closest<HTMLElement>(`[${attr}]`)?.getAttribute(attr) ?? null;
  const project = chosen();
  const off = target.closest<HTMLElement>("[data-project-off]");
  if (off) {
    showHomeToast({ text: off.dataset.tip ?? "Not available" });
    return true;
  }
  const doing = at("data-project-do");
  if (doing) {
    act(doing, at("data-project") ?? "");
    return true;
  }
  const bulk = at("data-projects-do");
  if (bulk) {
    const picked = shownProjects(hooks.scope().projects, hooks.projectQuery()).filter((each) => projectView.selected.has(each.id));
    if (bulk === "duplicate") void duplicate(picked);
    else if (bulk === "delete") void remove(picked);
    else if (picked[0]) openInviteDialog({ id: picked[0].id, name: picked[0].name }, () => changed(picked[0]!.id));
    return true;
  }
  const check = at("data-projects-check") ?? (projectView.selecting ? at("data-home-project") : null);
  if (check) {
    if (check === LOCAL_DRAWINGS) return true;
    tick(check);
    drawSelection(at("data-projects-check") ? `[data-projects-check="${CSS.escape(check)}"]` : `[data-home-project="${CSS.escape(check)}"]`);
    return true;
  }
  if (target.closest("[data-projects-select]")) {
    const on = !projectView.selecting;
    leaveSelecting();
    projectView.selecting = on;
    drawSelection("[data-projects-select]");
    return true;
  }
  if (target.closest("[data-projects-all]")) {
    const ids = shownProjects(hooks.scope().projects, hooks.projectQuery()).map((each) => each.id).filter((id) => id !== LOCAL_DRAWINGS);
    const all = ids.every((id) => projectView.selected.has(id));
    projectView.selected.clear();
    if (!all) for (const id of ids) projectView.selected.add(id);
    drawSelection("[data-projects-all]");
    return true;
  }
  if (target.closest("[data-home-new-project]")) {
    void openNewProject();
    return true;
  }
  if (!project) return false;
  const tab = at("data-project-tab");
  const view = at("data-project-view");
  const asset = at("data-project-import");
  const doc = at("data-project-event-doc");
  if (target.closest("[data-project-new]")) hooks.openImport();
  else if (tab) {
    if (projectView.tab !== tab) {
      projectView.tab = tab as ProjectTab;
      projectStore.activity.delete(project.id);
      hooks.paint(`[data-project-tab="${tab}"]`);
    }
  } else if (view) {
    writeProjectGrid(view === "grid");
    hooks.paint(`[data-project-view="${view}"]`);
  } else if (asset) void importAsset(project, asset);
  else if (target.closest("[data-project-assets-again]")) {
    void loadAssets(project.id);
    drawProjectApps();
  } else if (target.closest("[data-project-people-again]")) {
    void loadPeople();
    drawPeople();
  } else if (target.closest("[data-project-activity-again]")) void loadActivity(project.id);
  else if (target.closest("[data-project-activity-more]")) void loadActivity(project.id, true);
  else if (doc) {
    const plot = hooks.documents().find((each) => (each.remote?.id ?? each.share?.suite?.jobId) === doc);
    if (plot) hooks.openDocument(plot.path);
  } else return false;
  return true;
}

let watching = false;
/** After each paint, before Home's own listeners: the page's clicks; once: its keys, and what a connection coming back sets right. */
export function bindHomeProjects(given: HomeProjectHooks): void {
  hooks = given;
  document.querySelector<HTMLElement>("[data-empty-desk] .landing-layout")?.addEventListener("click", (event) => {
    if (hooks.active() && event.target instanceof Element && pressed(event.target)) event.stopImmediatePropagation();
  });
  syncHomeProjects();
  if (watching) return;
  watching = true;
  document.addEventListener("keydown", (event) => {
    if (!hooks.active() || !(event.target instanceof Element)) return;
    if (event.key === "Escape" && projectView.selecting && !document.querySelector("[role=dialog][aria-modal=true], .home-menu:not([hidden])")) {
      leaveSelecting();
      drawSelection("[data-projects-select]");
      return;
    }
    // The two tabs, and List and Grid: the arrows go along them, as Survey's.
    const group = event.target.closest<HTMLElement>(".home-project-tabs, .home-project-views");
    if (!group || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const all = [...group.querySelectorAll<HTMLElement>("button")];
    all[(all.indexOf(event.target as HTMLElement) + 1) % all.length]?.click();
  });
  const readAgain = () => {
    peopleKey = "";
    for (const [id, each] of projectStore.assets) if (each.failed) projectStore.assets.delete(id);
    for (const [id, each] of projectStore.activity) if (each.failed) projectStore.activity.delete(id);
    if (hooks.active()) hooks.paint();
  };
  window.addEventListener("online", readAgain);
  onServerBack(readAgain);
}
