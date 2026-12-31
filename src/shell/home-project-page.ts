import { busyLabelHtml } from "./busy-label.ts";
import { isUuid } from "../document/suite-link.ts";
import { usesSurveyPdf, type CrossAppAsset } from "../suite/suite-transfer.ts";
import type { ArchivedProject, ProjectDetail, TeamPerson } from "../suite/suite-projects.ts";
import { ARCHIVED_PROJECTS_KEY, type SuiteProject } from "../suite/suite-jobs.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { bucketLabel, describeProjectEvent, eventDocumentId, groupActivity, namesInEvents, type ProjectEvent } from "../vendor/survey-feel/projectItems/projectActivity.js";
import { timeAgo } from "../vendor/survey-feel/projectItems/projectItems.js";
import { searchKey } from "../vendor/survey-feel/utils/searchText.js";
import { crossAppDocumentUrl, crossAppImportUrl, sentWords } from "./home-import.ts";
import { homeDialogEsc as esc } from "./home-dialog.ts";
import { homeEmptyStateHtml, searchedFor } from "./home-docs.ts";
import { checkBoxHtml, selectButtonHtml, bulkBarHtml } from "./home-ledger.ts";
import { accountInitials, avatarFill, LOCAL_DRAWINGS, localGroupFolder, matchingHomeProjects, orderedHomeProjects, type HomeProject } from "./home.ts";
import { icon, type IconName } from "./icons.ts";
import { skeletonBlockHtml, skeletonHtml } from "./skeleton.ts";
import "../styles/home-projects.css";

/**
 * A project's page on Home, the same in all three apps (KAL-1001, copied from
 * Survey's ProjectsFolderTree.jsx, ProjectAppFiles.jsx and
 * ProjectActivityPanel.jsx): the heading with its buttons, Files and Activity,
 * the Team column, and a section for each other app's files. What the server
 * said is kept here for the visit; home-projects.ts asks for it and draws the
 * part that changed.
 */

/** What the server said: the last good answer stays while a new one is on its way or after one failed. */
export type Loaded<T> = { readonly value?: T; readonly failed?: unknown; readonly loading: boolean };
const WAITING: Loaded<never> = { loading: true };

export type ProjectPeople = { readonly detail: ProjectDetail; readonly people: readonly TeamPerson[] };
export type ProjectActivity = { readonly events: readonly ProjectEvent[]; readonly more: boolean; readonly olderFailed?: unknown; readonly olderLoading?: boolean };

export const projectStore = {
  /** Whose answers these are: another account starts clean. */
  owner: "" as string,
  people: WAITING as Loaded<ReadonlyMap<string, ProjectPeople>>,
  assets: new Map<string, Loaded<readonly CrossAppAsset[]>>(),
  activity: new Map<string, Loaded<ProjectActivity>>(),
  importing: null as string | null,
  importFailed: null as { id: string; words: string } | null,
};

/** This person's archived projects, as last read; kept on this device so their copies here never flash up as loose files. */
export function archivedProjects(owner: string | null): readonly ArchivedProject[] {
  if (!owner) return [];
  try {
    const kept = JSON.parse(globalThis.localStorage?.getItem(ARCHIVED_PROJECTS_KEY) ?? "null") as { owner?: unknown; rows?: unknown } | null;
    return kept?.owner === owner && Array.isArray(kept.rows) ? (kept.rows as ArchivedProject[]).filter((row) => row && isUuid(row.id) && typeof row.name === "string") : [];
  } catch {
    return [];
  }
}
export function keepArchivedProjects(owner: string, rows: readonly ArchivedProject[]): void {
  try {
    globalThis.localStorage?.setItem(ARCHIVED_PROJECTS_KEY, JSON.stringify({ owner, rows }));
  } catch {
    /* Private mode: Archive shows documents only. */
  }
}

export type ProjectTab = "files" | "activity";
export const projectView = {
  tab: "files" as ProjectTab,
  grid: false,
  /** Select mode in the project list. */
  selecting: false,
  selected: new Set<string>(),
};

const GRID_KEY = "plot.home.projectView.v1";
export function readProjectGrid(): boolean {
  try {
    return globalThis.localStorage?.getItem(GRID_KEY) === "grid";
  } catch {
    return false;
  }
}
export function writeProjectGrid(grid: boolean): void {
  projectView.grid = grid;
  try {
    globalThis.localStorage?.setItem(GRID_KEY, grid ? "grid" : "list");
  } catch {
    /* Private mode: the choice lasts the visit. */
  }
}
projectView.grid = readProjectGrid();

export const VIEWER_BLOCKED = "Viewers can look but not change this project";
export const OWNER_ONLY = "Only the project owner can do this";
const NOTHING_TO_SEND = "Add a document to this project first";

/** What this person may do in a project: a shared one by his role; one kept here is his own. */
export type ProjectRole = "owner" | "editor" | "viewer";
export function projectRole(id: string, shared: readonly SuiteProject[]): ProjectRole {
  return isUuid(id) ? shared.find((project) => project.id === id)?.role ?? "viewer" : "owner";
}

export function projectPeople(id: string): ProjectPeople | undefined {
  return projectStore.people.value?.get(id);
}

/** A button that is off but still reached by hover and Tab, so it can say why. */
function offAttr(why: string | null | undefined): string {
  return why ? ` aria-disabled="true" data-project-off data-tip="${esc(why)}"` : "";
}

const face = (person: { name: string; id: string }, size = ""): string =>
  `<span class="home-avatar${size}" style="background-color:${avatarFill(person.id)}" aria-hidden="true">${esc(size === " is-face" ? accountInitials(person.name).slice(0, 1) : accountInitials(person.name))}</span>`;

/* ------------------------------------------------------------------ */
/* Heading and tabs                                                     */
/* ------------------------------------------------------------------ */

export type ProjectHeadInput = { readonly project: HomeProject; readonly role: ProjectRole; readonly searchHtml: string };

export function projectHeadHtml({ project, role, searchHtml }: ProjectHeadInput): string {
  const shared = isUuid(project.id);
  const loose = project.id === LOCAL_DRAWINGS;
  const viewer = role === "viewer";
  const id = esc(project.id);
  const button = (label: string, attr: string, glyph?: IconName, primary = false, off?: string | null) =>
    `<button type="button" class="p-btn${primary ? " is-primary" : ""}" ${attr}${offAttr(off)}>${glyph ? icon(glyph, 12) : ""}${label}</button>`;
  const empty = project.count === 0 ? NOTHING_TO_SEND : null;
  const about = shared ? projectPeople(project.id)?.detail.description : "";
  const view = (grid: boolean, label: string, glyph: string) =>
    `<button type="button" role="radio" class="home-project-view" data-project-view="${grid ? "grid" : "list"}" aria-checked="${projectView.grid === grid}" aria-label="${label}" data-tip="${label}">${glyph}</button>`;
  return `<div class="home-detail-head home-project-head">
    <button type="button" class="p-btn home-phone-only home-project-back" data-home-project-back aria-label="Back to projects">${icon("sChevRight", 12)}<span>Projects</span></button>
    <div class="home-project-name"><h2 class="home-detail-title" translate="no">${esc(project.name)}</h2><p class="home-project-about" data-project-about${about ? "" : " hidden"}>${esc(about ?? "")}</p></div>
    <div class="home-detail-actions">
      ${shared ? `<button type="button" class="home-icon-btn" data-project-do="settings" data-project="${id}" aria-label="Project settings" data-tip="Project settings">${icon("sSettings", 14)}</button>` : ""}
      ${viewer ? "" : button("New / Import", 'data-project-new aria-haspopup="dialog"', "sPlus", true)}
      ${viewer ? "" : button("Send to Survey", `data-project-do="survey" data-project="${id}"`, undefined, false, empty)}
      ${viewer ? "" : button("Send to Walkthru", `data-project-do="walkthru" data-project="${id}"`, undefined, false, empty)}
      ${loose ? "" : button("Manage team", `data-project-do="team" data-project="${id}"`, "sUsers", false, shared ? null : LOCAL_TEAM)}
      <span class="home-project-tools">${searchHtml}<span class="home-project-views" role="radiogroup" aria-label="View">${view(false, "List", icon("sListView", 14))}${view(true, "Grid", icon("sGridView", 14))}</span></span>
    </div>
  </div>`;
}
const LOCAL_TEAM = "This project is only on this device. Make one in your Kal Voe account to work with others.";

export function projectTabsHtml(id: string): string {
  if (!isUuid(id)) return "";
  const tab = (key: ProjectTab, label: string) => `<button type="button" role="tab" data-project-tab="${key}" aria-selected="${projectView.tab === key}">${label}</button>`;
  return `<div class="home-project-tabs" role="tablist" aria-label="In this project">${tab("files", "Files")}${tab("activity", "Activity")}</div>`;
}

/** The tab that shows: a project kept here has only its files. */
export function projectTab(id: string): ProjectTab {
  return isUuid(id) ? projectView.tab : "files";
}

/* ------------------------------------------------------------------ */
/* Files                                                               */
/* ------------------------------------------------------------------ */

/** "Files N" over the project's own list, with Select at its end. */
export function projectFilesHeadHtml(input: { shown: number; selecting: boolean; selected: number; canArchive: boolean; canShare: boolean; loading: boolean }): string {
  const bar = input.selecting ? bulkBarHtml({ count: input.selected, total: input.shown, canArchive: input.canArchive, canShare: input.canShare }) : "";
  return `<div class="home-part-head" data-project-files-head><h3 class="home-part-label">Files${input.loading ? "" : `<span class="num" data-project-files-count>${input.shown}</span>`}</h3><span class="home-count-tools">${selectButtonHtml({ active: input.selecting, disabled: input.loading || input.shown === 0 })}${bar}</span></div>`;
}

export function projectEmptyHtml(viewer: boolean): string {
  return homeEmptyStateHtml({
    glyph: "sDoc",
    line: "No files in this project yet.",
    description: viewer ? "Files people add here show up in this list." : "Make a new document, or bring in a PDF.",
    action: viewer ? undefined : { label: "New / Import", attr: "data-project-new" },
    pad: 48,
  });
}

/** Whose a file is, for the Owner column: the person who put it there, else the project's owner. With no account, `face` is the name your own picture is drawn from (home.ts), so the two are one. */
export function fileOwner(projectId: string, by: string | null | undefined, me: { id: string | null; name: string }): { name: string; id: string; face?: string } | null {
  if (!isUuid(projectId)) return me.id ? { name: me.name, id: me.id } : { name: "You", id: "Guest", face: "Guest" };
  const known = projectPeople(projectId);
  const id = by ?? known?.detail.ownerId ?? null;
  if (!id) return null;
  const person = known?.people.find((each) => each.userId === id);
  return person ? { name: person.name, id } : id === me.id ? { name: me.name, id } : known ? { name: "Teammate", id } : null;
}

/** The project's files the search leaves, by the same words the lists use. */
export function appFilesMatching(rows: readonly CrossAppAsset[], query: string): readonly CrossAppAsset[] {
  const words = searchKey(query).split(/\s+/).filter(Boolean);
  return words.length ? rows.filter((row) => words.every((word) => searchKey(row.name || "Untitled").includes(word))) : rows;
}

const APPS = [
  { app: "survey", title: "Survey documents", name: "Survey", glyph: "surveyApp" },
  { app: "walkthru", title: "Walkthru walks", name: "Walkthru", glyph: "walkthruApp" },
] as const;

/** Why this file can't come into Plot, or null when it can. */
export function importBlock(projectId: string, asset: CrossAppAsset, viewer: boolean): string | null {
  // A viewer may take a Survey PDF into a drawing of their own; a walk goes into the project itself.
  if (viewer && asset.app !== "survey") return VIEWER_BLOCKED;
  return usesSurveyPdf(asset) || crossAppImportUrl(projectId, asset) ? null : "This file is not online yet. Open it in its own app first.";
}

/** "Survey documents N" and "Walkthru walks N", each time, also when there are none. */
export function projectAppFilesHtml(projectId: string, query = "", viewer = false): string {
  if (!isUuid(projectId)) return "";
  const loaded = projectStore.assets.get(projectId) ?? (WAITING as Loaded<readonly CrossAppAsset[]>);
  return APPS.map(({ app, title, name, glyph }) => {
    const all = (loaded.value ?? []).filter((asset) => asset.app === app);
    const shown = appFilesMatching(all, query);
    const waiting = loaded.loading && !loaded.value;
    const failed = Boolean(loaded.failed) && !loaded.loading;
    const rows = shown.map((asset) => {
      const block = importBlock(projectId, asset, viewer);
      const sent = block ? "" : sentWords(asset);
      const busy = projectStore.importing === asset.id;
      const wrong = projectStore.importFailed?.id === asset.id ? projectStore.importFailed.words : "";
      return `<li data-app-file="${esc(asset.id)}"><div class="home-app-file"><span class="home-app-file-ic" aria-hidden="true">${icon(glyph, 16)}</span><span class="home-app-file-name">${esc(asset.name || "Untitled")}</span><span class="home-app-file-actions"><a class="p-btn" href="${esc(crossAppDocumentUrl(projectId, asset).href)}" target="_blank" rel="noopener">Open in ${name}</a><button type="button" class="p-btn home-app-file-import" data-project-import="${esc(asset.id)}"${block ? offAttr(block) : projectStore.importing ? " disabled" : ""}${sent ? ` data-tip="${esc(sent)}"` : ""}${busy ? ' aria-busy="true"' : ""}>${busyLabelHtml("Import", "Importing…", busy)}</button></span></div>${wrong ? `<p class="home-app-file-error" role="alert">${esc(wrong)}</p>` : ""}</li>`;
    }).join("");
    const ghost = skeletonHtml({ label: `Loading ${title}…`, inner: `<div class="home-app-file" aria-hidden="true"><span class="home-app-file-ic">${skeletonBlockHtml({ w: 16, h: 20 })}</span>${skeletonBlockHtml({ w: "38%", h: 11 })}</div>` });
    const words = failed
      ? `<div class="home-app-files-note" role="alert"><span>${esc(failureWords(`Could not load the ${title}`, globalThis.navigator?.onLine === false ? new Error("Failed to fetch") : loaded.failed))}</span><button type="button" class="p-btn" data-project-assets-again>Try again</button></div>`
      : !waiting && !shown.length ? `<p class="home-app-files-note">${query.trim() && all.length ? `No ${title} match your search.` : `No ${title} in this project yet.`}</p>` : "";
    return `<section class="home-app-files" aria-label="${title}"><h3 class="home-part-label">${title}${waiting || (failed && !all.length) ? "" : `<span class="num">${shown.length}</span>`}</h3>${waiting ? ghost : ""}${words}${rows ? `<ul>${rows}</ul>` : ""}</section>`;
  }).join("");
}

/* ------------------------------------------------------------------ */
/* Team                                                                */
/* ------------------------------------------------------------------ */

export function projectTeamHtml(projectId: string): string {
  if (!isUuid(projectId)) return "";
  const known = projectPeople(projectId);
  const { loading, failed } = projectStore.people;
  const rows = known
    ? known.people.map((person) => `<li class="home-project-person">${face({ name: person.name, id: person.userId }, " is-small")}<span class="home-project-person-words"><span class="home-project-person-name" data-tip="${esc(person.name)}">${esc(person.name)}</span><span class="home-project-person-role${person.userId === projectStore.owner ? " is-here" : ""}"><span aria-hidden="true"></span>${person.role}</span></span></li>`).join("")
    : "";
  const body = known ? `<ul>${rows}</ul>`
    : loading || !failed ? `<div class="home-project-person" aria-hidden="true">${skeletonBlockHtml({ w: 22, h: 22, round: true })}<span class="home-project-person-words">${skeletonBlockHtml({ w: 92, h: 10 })}</span></div>`
      : `<p class="home-app-files-note">Could not load the team.</p><button type="button" class="p-btn" data-project-people-again>Try again</button>`;
  return `<aside class="home-project-team" data-project-team aria-label="Team"><h3 class="home-part-label">Team</h3>${body}</aside>`;
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */
/* ------------------------------------------------------------------ */

export function projectActivityHtml(projectId: string, me: string | null, opens: ReadonlySet<string>, now = Date.now()): string {
  const loaded = projectStore.activity.get(projectId) ?? (WAITING as Loaded<ProjectActivity>);
  const people = projectPeople(projectId)?.people ?? [];
  const events = loaded.value?.events ?? [];
  const left = namesInEvents(events);
  const nameOf = (id: string | null): string => (id && id === me ? "You" : people.find((person) => person.userId === id)?.name ?? (id ? left.get(id) ?? "Teammate" : "Someone"));
  if (!events.length) {
    if (loaded.failed && !loaded.loading) return `<div class="home-project-activity"><div class="home-app-files-note" role="alert"><span>${esc(failureWords("Could not load activity", loaded.failed))}</span><button type="button" class="p-btn" data-project-activity-again>Try again</button></div></div>`;
    if (!loaded.value) {
      const row = (w: string) => `<div class="home-activity-row" aria-hidden="true">${skeletonBlockHtml({ w: 24, h: 24, round: true })}${skeletonBlockHtml({ w, h: 11 })}</div>`;
      return `<div class="home-project-activity">${skeletonHtml({ label: "Loading activity…", inner: row("52%") + row("40%") + row("46%") })}</div>`;
    }
    return `<div class="home-project-activity">${homeEmptyStateHtml({ glyph: "sClock", line: "No activity yet", description: "Files added, renamed or archived, new revisions, issue and task changes and team changes show here.", pad: 96 })}</div>`;
  }
  const groups = groupActivity(events).map((group) => `<section class="home-activity-group"><h3 class="home-part-label">${esc(bucketLabel(group.at, now))}</h3>${group.events.map((event) => {
    const who = nameOf(event.actor_id);
    const words = describeProjectEvent(event, { memberName: (id) => nameOf(id) });
    const doc = eventDocumentId(event);
    const inner = `${face({ name: who === "You" ? people.find((person) => person.userId === me)?.name ?? "You" : who, id: event.actor_id ?? "someone" }, " is-activity")}<span class="home-activity-words"><b>${esc(who)}</b> ${esc(words)}</span><span class="home-activity-when num">${esc(timeAgo(event.created_at, now))}</span>`;
    return doc && opens.has(doc) ? `<button type="button" class="home-activity-row" data-project-event-doc="${esc(doc)}">${inner}</button>` : `<div class="home-activity-row">${inner}</div>`;
  }).join("")}</section>`).join("");
  const older = loaded.value?.olderFailed
    ? `<div class="home-app-files-note" role="alert"><span>${esc(failureWords("Could not load older activity", loaded.value.olderFailed))}</span><button type="button" class="p-btn" data-project-activity-more>Try again</button></div>`
    : loaded.value?.more ? `<button type="button" class="p-btn home-activity-more" data-project-activity-more${loaded.value.olderLoading ? ' disabled aria-busy="true"' : ""}>${busyLabelHtml("Load more", "Loading…", Boolean(loaded.value.olderLoading))}</button>` : "";
  return `<div class="home-project-activity">${groups}${older}</div>`;
}

/* ------------------------------------------------------------------ */
/* The project list                                                    */
/* ------------------------------------------------------------------ */

/** The list card's head: New project, then Select; in Select mode Done and what can be done to the ticked ones. */
export function projectListHeadHtml(input: { shown: readonly HomeProject[]; loading: boolean; shared: readonly SuiteProject[] }): string {
  const { selecting, selected } = projectView;
  const real = input.shown.filter((project) => project.id !== LOCAL_DRAWINGS);
  const picked = real.filter((project) => selected.has(project.id));
  const count = picked.length;
  const all = count > 0 && count === real.length;
  const button = (attr: string, glyph: IconName, label: string, why: string | null, danger = false) =>
    `<button type="button" class="home-icon-btn home-count-btn${danger ? " is-danger" : ""}" ${attr} aria-label="${label}" data-tip="${esc(why ?? label)}"${count ? (why ? ' aria-disabled="true" data-project-off' : "") : " disabled"}>${icon(glyph, 16)}</button>`;
  const roles = picked.map((project) => projectRole(project.id, input.shared));
  const local = picked.some((project) => !isUuid(project.id));
  const notOwner = roles.some((role) => role !== "owner") ? OWNER_ONLY : null;
  const bar = selecting ? `<span class="home-bulk-bar" role="toolbar" aria-label="Selected projects">
    <button type="button" class="home-icon-btn home-count-btn is-word" data-projects-all aria-label="${all ? "Select none" : "Select all"}">${all ? "None" : "All"}</button>
    ${button('data-projects-do="duplicate"', "sDuplicate", "Duplicate", count ? null : "Select something to duplicate")}
    ${button('data-projects-do="share"', "sShare", "Share", !count ? "Select something to share" : count > 1 ? "Share one project at a time" : local ? LOCAL_TEAM : notOwner)}
    ${button('data-projects-do="delete"', "sTrash", "Delete", count ? notOwner : "Select something to delete", true)}
  </span>` : "";
  const select = `<button type="button" class="home-icon-btn home-count-btn home-select-btn${selecting ? " is-active" : ""}" data-projects-select aria-pressed="${selecting}" aria-label="${selecting ? "Done" : "Select"}" data-tip="${selecting ? "Done" : real.length ? "Select" : "Nothing to select"}"${!selecting && (!real.length || input.loading) ? " disabled" : ""}>${icon(selecting ? "sListDone" : "sListChecks", 16)}</button>`;
  return `<div class="home-list-head" data-projects-head><button type="button" class="p-btn is-primary home-project-new" data-home-new-project aria-label="New project">${icon("plus", 16)}<span>${selecting ? "New" : "New project"}</span></button><span class="home-count-tools">${select}${bar}</span></div>`;
}

const countWords = (count: number): string => `${count} ${count === 1 ? "file" : "files"}`;

/** The line under a project's name: up to three pictures and how many files; one kept here has only the count. */
function projectLineHtml(project: HomeProject): string {
  const known = isUuid(project.id) ? projectPeople(project.id) : undefined;
  if (!isUuid(project.id)) return `<span class="home-list-meta">${countWords(project.count)}</span>`;
  const files = project.counting ? "" : countWords(project.count);
  const faces = known
    ? known.people.slice(0, 3).map((person) => face({ name: person.name, id: person.userId }, " is-face")).join("") + (known.people.length > 3 ? `<span class="home-faces-more num">+${known.people.length - 3}</span>` : "")
    : `<span class="home-avatar is-face is-blank" aria-hidden="true"></span>`;
  return `<span class="home-list-meta home-project-line" aria-label="${known ? `${known.people.length} ${known.people.length === 1 ? "person" : "people"}, ` : ""}${files}"><span class="home-faces">${faces}</span><span class="num" aria-hidden="true">${files}</span></span>`;
}

/** The ⋮ menu's rows, in the one order all three apps share. What he may not do is left out. */
export function projectMenuRows(project: HomeProject, role: ProjectRole): readonly (readonly [act: string, glyph: IconName, label: string])[] {
  const shared = isUuid(project.id);
  const loose = project.id === LOCAL_DRAWINGS;
  const edits = role !== "viewer";
  const files = project.count > 0;
  return ([
    ["open", "sDoc", "Open", true],
    ["rename", "sEdit", "Rename", edits && !loose],
    ["settings", "sSettings", "Project settings", shared],
    ["duplicate", "sDuplicate", "Duplicate", edits && !loose],
    ["survey", "surveyApp", "Send to Survey", edits && files],
    ["walkthru", "walkthruApp", "Send to Walkthru", edits && files],
    ["team", "sUsers", "Manage team", shared],
    ["link", "share", "Share", shared && role === "owner"],
    ["export", "sDownload", "Export", files],
    ["leave", "sSignout", "Leave project", shared && role !== "owner"],
    ["delete", "sTrash", "Delete", role === "owner" && !loose],
  ] as const).filter(([, , , show]) => show).map(([act, glyph, label]) => [act, glyph, label] as const);
}

const MENU_GROUP: Readonly<Record<string, string>> = { survey: "send", walkthru: "send", team: "people", link: "people", export: "files", leave: "end", delete: "end" };

function projectMenuHtml(project: HomeProject, role: ProjectRole): string {
  // Survey's groups, a line before each: sending, people, export, then leaving or deleting.
  const all = projectMenuRows(project, role);
  const rows = all.map(([act, glyph, label], at) =>
    `${at > 0 && MENU_GROUP[act] !== undefined && MENU_GROUP[act] !== MENU_GROUP[all[at - 1]![0]] ? '<div class="home-menu-sep" role="separator"></div>' : ""}<button type="button" role="menuitem" class="home-menu-item${act === "delete" ? " is-danger" : ""}" data-project-do="${act}" data-project="${esc(project.id)}">${icon(glyph, 14)}<span>${label}</span></button>`).join("");
  return `<div class="home-menu" role="menu" aria-label="${esc(project.name)}" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${rows}</div>`;
}

/**
 * One project (Survey's ProjectsFolderTree row): the 28px grip that drags it
 * up or down the list, the name 13/600 over its line, and the ⋮ with its menu,
 * or its tick in Select mode. On this device is no project: no grip, no tick.
 */
export function projectRowHtml(project: HomeProject, input: { current: boolean; canReorder: boolean; shared: readonly SuiteProject[] }): string {
  const loose = project.id === LOCAL_DRAWINGS;
  const id = esc(project.id);
  const selecting = projectView.selecting;
  const ticked = projectView.selected.has(project.id);
  const grip = loose ? ""
    : input.canReorder && !selecting
      ? `<span class="home-list-grip" role="button" tabindex="0" data-home-project-grip="${id}" aria-label="Drag to rearrange" data-tip="Drag to rearrange">${icon("sGrip", 11)}</span>`
      : `<span class="home-list-grip is-still" aria-hidden="true">${icon("sGrip", 11)}</span>`;
  const end = selecting
    ? loose ? "" : `<span class="home-project-check">${checkBoxHtml({ state: ticked ? "true" : "false", label: `Select ${project.name}`, attr: `data-projects-check="${id}"` })}</span>`
    : `<button type="button" class="home-icon-btn home-row-more home-project-more" data-home-menu aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(project.name)}" data-tip="More">${icon("sMore", 14)}</button>${projectMenuHtml(project, projectRole(project.id, input.shared))}`;
  const on = selecting ? ticked : input.current;
  return `
      <li class="home-project-item${loose ? " is-loose" : ""}" ${loose ? "" : `data-home-project-row="${id}"`}>${grip}<button type="button" class="home-list-row" data-home-project="${id}" ${on ? 'aria-current="true"' : ""}${selecting && !loose ? ` aria-pressed="${ticked}"` : ""}>
        <span class="home-list-ic"></span>
        <span class="home-list-text"><span class="home-list-name">${esc(project.name)}</span>${projectLineHtml(project)}</span>
      </button>${end}</li>`;
}

/**
 * The Projects list, the page head's search narrowing it by name. On this
 * device comes first: it holds the files in no project, so it is not one.
 */
export function projectsHtml(projects: readonly HomeProject[], selectedId: string | null = null, query = "", shared: readonly SuiteProject[] = []): string {
  const shown = shownProjects(projects, query);
  if (!shown.length && projects.length) return homeEmptyStateHtml({ glyph: "sSearch", line: "No projects match your search", description: searchedFor(query), secondary: { label: "Clear search", attr: "data-home-projects-clear-search" }, pad: 48 });
  return `<ul class="home-list" aria-label="Projects">
    ${shown.map((project) => projectRowHtml(project, { current: project.id === selectedId, canReorder: !query.trim(), shared })).join("")}
  </ul>`;
}

export function shownProjects(projects: readonly HomeProject[], query = ""): HomeProject[] {
  const shown = orderedHomeProjects(matchingHomeProjects(projects, query));
  return [...shown.filter((project) => project.id === LOCAL_DRAWINGS), ...shown.filter((project) => project.id !== LOCAL_DRAWINGS)];
}

/** How many real projects there are: On this device is not one. */
export function countedProjects(projects: readonly HomeProject[]): number {
  return projects.filter((project) => project.id !== LOCAL_DRAWINGS).length;
}

export const isLocalProject = (id: string): boolean => Boolean(localGroupFolder(id));
