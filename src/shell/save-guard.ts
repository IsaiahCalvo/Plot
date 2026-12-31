/**
 * The desk's side of keeping the job file safe (critique 5, findings 1, 2, 4, 9).
 *
 * Every save carries the revision this tab last read or wrote. The server
 * refuses a save whose base is stale; this tab then stops saving and asks him:
 * keep his changes as a copy, or load the saved job. A save that cannot reach
 * the server turns the title area red with Retry, keeps the changes in memory,
 * and retries with back-off. A tab that is not the job's editing tab opens
 * read-only with "Take over editing". Survey's rules: a stale write is refused,
 * a stuck write keeps retrying while the page stays open, nothing is dropped
 * without his say.
 */
import { watchLightMenu } from "./menu-away.ts";
import "../styles/save-guard.css";
import { moveMarks } from "./home-marks.ts";
import { parsePlotValue, type PlotDocument } from "../document/model.ts";
import { jsonBody } from "../document/save-body.ts";
import { saveState } from "./contracts.ts";
import { placeWords } from "./desktop-words.ts";
import { renderSaveStateHtml, saveDetailsShown, setSaveDetailsOpen } from "./title-bar.ts";
import { jobLock } from "./job-lock.ts";
import { JOBS_CHANGED, onTabNews, tellTabs, type TabNews } from "./tab-news.ts";
import type { ProjectAccess } from "../suite/suite-jobs.ts";
import { losesWorkOnClose } from "./keeps-nothing.ts";
import { bannerKind, hideBanner, pulseBanner, showBanner, showLockNote } from "./save-banner.ts";
import { settledWords } from "../document/merge-names.ts";
import { lastClashAt, lastSettledNames, mergeOutsideEdit, onlyShareMoved } from "../document/merge-outside.ts";
import { NO_BACKUP_ADVICE, UPDATE_ADVICE, newerVersionIn } from "../document/file-errors.ts";
import { PLOT_NAME_MAX } from "../document/names.ts";
import { lockId, lockOf, LOCKS_KEY, type DocLock } from "./home-locks.ts";

export type SaveInput = { jobFolder: string; fileName: string; document: PlotDocument; waitForCommit?: boolean };
export type SaveReply = { path: string; revision: string; document?: PlotDocument; /** Words the desk shows instead of its own after this save. */ notice?: string; /** The job's Excel held edits, so the save left it. */ excelKept?: boolean };

const EXCEL_KEPT_WORDS = "Your job Excel has edits Plot lacks. Apply them now, or later from the Patching Schedule.";
type Deps = {
  /** Run the desk's save again (its queue, its okPrefix). */
  retry(): void;
  /** Wait for any save in flight. */
  flush(): Promise<unknown>;
  /** Open the job from disk again, replacing what is on screen. */
  reopen(path: string): Promise<void>;
  /** Reads Home's list again: a backup took a damaged job's place. */
  refreshPlots?(): Promise<void>;
  /** This tab now edits a different file (a copy he saved, a rename). */
  adopt(path: string): void;
  /** Another tab renamed the job's file, or one in this tab's strip: the same job, under its new name. */
  moved?(from: string, to: string, name: string): void;
  current(): { document: PlotDocument; path: string; jobFolder: string } | null;
  toast(message: string, kind?: "ok" | "error"): void;
  /** This person may look at the shared job, not change it (their role in its Project). */
  viewOnly?(document: PlotDocument): boolean;
  /** Whether this account still has the shared job's Project (suite-jobs.ts `projectAccess`). */
  projectAccess?(document: PlotDocument): ProjectAccess | undefined;
  /** True on a Free account, where a Viewer may hold an Editor invite that only a plan turns on. */
  freePlan?(): boolean;
  /** Open the sign-in window. */
  signIn?(): void;
  /** Open the page where a plan is bought. */
  seePlans?(): void;
  /** Take an edit made outside the desk (the `plot` command line) as one undo step here. */
  follow?(document: PlotDocument, label: string): void;
  /**
   * The desk's unsaved edits and an outside edit touched different things: show the job with both
   * in it, the outside edit as one undo step. Gives back the job to save (its pages laid out again).
   */
  rebase?(merged: PlotDocument, label: string): PlotDocument;
};

type Mode = "editor" | "readonly" | "conflict";

let deps: Deps | null = null;
/** The list says only that the Project isn't there, not why. */
export const PROJECT_GONE = "This account can't open this job's project: it was archived or deleted, or you aren't in it.";
export const UNSHARED_WORDS = `${PROJECT_GONE} Your changes now save on this device only, and the team doesn't get them.`;
export const SIGNED_OUT_WORDS = "You are signed out. Your changes save on this device only. Sign in to send them to the team.";
/** Why a Viewer's job takes no change, and what to do about it. */
export const VIEW_ONLY_WORDS = "You can view this job, but not change it. To edit it, ask its owner to make you an Editor.";
/** On Free, being made an Editor isn't enough: the role waits for a plan. */
export const VIEW_ONLY_FREE_WORDS = "You can view this job, but not change it. To edit it, you need an Editor role and a Pro plan.";

let excelKeptTold = false;
let mode: Mode = "editor";
let revision: string | null = null;
/** The job as the file held it at `revision`: what an outside edit started from. Null when this tab does not know. */
let base: PlotDocument | null = null;
let openPath: string | null = null;
let failures = 0;
let retryAt = 0;
let retryTimer: number | undefined;
let countdown: number | undefined;
/** The lock request for the open job; a save waits for it so a read-only tab never writes. */
let claiming: Promise<void> = Promise.resolve();
let claimToken = 0;
/** The last document a failed request carried: it may have reached the disk before the reply was lost. */
let lastFailed: PlotDocument | null = null;

const BACKOFF_MS = [2000, 4000, 8000, 15000, 30000];

function fileNameOf(path: string): string {
  return path.split(/[/\\]/).pop() ?? path;
}

/** Under the browser's keepalive cap, a save still lands if the page closes mid-request. */
const KEEPALIVE_MAX = 48 * 1024;

export const NO_ANSWER = "Plot didn't hear back from its local server.";

async function post(url: string, body: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const blob = jsonBody(body);
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: blob, keepalive: blob.size < KEEPALIVE_MAX });
  let parsed: Record<string, unknown> = {};
  try {
    parsed = (await response.json()) as Record<string, unknown>;
  } catch {
    // A reply cut off (a reload mid-save) is no answer, even when it began "200": reading its
    // path as the word "undefined" sent the next load to a job of that name (bughunt 12).
    return { status: 0, body: { error: NO_ANSWER } };
  }
  return { status: response.status, body: parsed };
}

function stopRetrying(): void {
  window.clearTimeout(retryTimer);
  window.clearInterval(countdown);
  retryTimer = undefined;
  countdown = undefined;
}

/**
 * Writes the desk has queued or has in flight (its one-at-a-time chain). A
 * redo pressed during an undo's rename waits its turn; until it has run, the
 * job is not on disk as he sees it, so the title must not say Saved and
 * closing the tab must still ask. It used to say Saved between the two.
 */
let pendingWrites = 0;

/** A write joins the desk's queue: the title says Saving until the queue drains. Call the result when it has run. */
export function holdSaving(): () => void {
  pendingWrites += 1;
  const now = saveState.get();
  if (now === "saved" || now === "unsaved") saveState.set("saving");
  let released = false;
  return () => {
    if (released) return;
    released = true;
    pendingWrites -= 1;
    if (pendingWrites === 0 && saveState.get() === "saving") saveState.set("saved");
  };
}

/** One write landed: Saved, unless another is still queued behind it. */
function settled(): void {
  saveState.set(pendingWrites > 1 ? "saving" : "saved");
}

function saved(reply: Record<string, unknown>): void {
  revision = typeof reply.revision === "string" ? reply.revision : revision;
  failures = 0;
  lastFailed = null;
  // This tab's own save followed theirs, with both in it.
  theirSave = null;
  stopRetrying();
  settled();
  hideBanner("failed");
}

function failed(why: string, document: PlotDocument): null {
  lastFailed = document;
  const wait = BACKOFF_MS[Math.min(failures, BACKOFF_MS.length - 1)]!;
  failures += 1;
  retryAt = Date.now() + wait;
  saveState.set("failed");
  stopRetrying();
  retryTimer = window.setTimeout(() => deps?.retry(), wait);
  const paint = (): void => {
    const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
    showBanner({
      kind: "failed",
      tone: "error",
      text: placeWords(`Not saved. ${why} Plot keeps your changes on this page and tries again${seconds > 0 ? ` in ${seconds} s` : " now"}. Keep this tab open.`),
      actions: [{ label: "Retry now", primary: true, run: () => retryNow() }],
    });
  };
  paint();
  countdown = window.setInterval(paint, 1000);
  return null;
}

export function retryNow(): void {
  if (saveState.get() !== "failed") return;
  stopRetrying();
  deps?.retry();
}

/** A reply lost after the write landed: the file on disk is this tab's own last attempt. */
async function diskIsLastAttempt(path: string): Promise<boolean> {
  if (!lastFailed) return false;
  try {
    const opened = await post("/api/plots/open", { path });
    if (opened.status !== 200) return false;
    const same = JSON.stringify(opened.body.document) === JSON.stringify(parsePlotValue(lastFailed));
    if (same && typeof opened.body.revision === "string") {
      revision = opened.body.revision;
      base = lastFailed;
    }
    return same;
  } catch {
    return false;
  }
}

/** The copy's own name, never past the length Plot saves: a long job name gives up its end, not the copy. */
export function copyName(fileName: string, now = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}.${pad(now.getMinutes())}`;
  const ending = ` (my copy ${stamp})`;
  return `${fileName.replace(/\.plt$/i, "").slice(0, PLOT_NAME_MAX - ending.length).trimEnd()}${ending}.plt`;
}

/** Write what is on screen to a new file beside the job, and edit that one from now on. */
async function saveAsCopy(sameName = false): Promise<void> {
  const now = deps?.current();
  if (!now) return;
  const fileName = sameName ? fileNameOf(now.path) : copyName(fileNameOf(now.path));
  try {
    const reply = await post("/api/plots/save", { jobFolder: now.jobFolder, fileName, document: now.document, create: true, lean: true });
    if (reply.status !== 200) {
      deps?.toast(String(reply.body.error ?? "Plot can't save the copy"), "error");
      return;
    }
    const path = String(reply.body.path);
    mode = "editor";
    openPath = path;
    claimFor(path);
    saved(reply.body);
    hideBanner();
    deps?.adopt(path);
    deps?.toast(sameName ? `Saved ${fileNameOf(path)} back in the job folder` : `Saved your changes as ${fileNameOf(path)}`);
  } catch {
    deps?.toast("Plot can't reach its server to save the copy", "error");
  }
}

function conflict(code: string, why: string): null {
  mode = "conflict";
  stopRetrying();
  saveState.set("conflict");
  const name = openPath ? fileNameOf(openPath) : "The job file";
  if (code === "missing") {
    showBanner({
      kind: "conflict",
      tone: "error",
      text: `${name} is no longer in the job folder. Someone moved, renamed or deleted it outside this tab. Your changes here are not saved yet.`,
      actions: [
        { label: "Save it back here", primary: true, run: () => void saveAsCopy(true) },
        { label: "Save mine as a copy", run: () => void saveAsCopy() },
      ],
    });
    return null;
  }
  showBanner({
    kind: "conflict",
    tone: "error",
    text: `${why} Your changes in this tab are not saved yet. Keep them as a separate copy, or load the saved job and drop them.`,
    actions: [
      { label: "Save mine as a copy", primary: true, run: () => void saveAsCopy() },
      { label: "Load the saved job", run: () => openPath && void deps?.reopen(openPath) },
    ],
  });
  return null;
}

/** The desk's one way to write the open job. Null when nothing was written. */
export function openedRevision(): string | null {
  return revision;
}

export async function guardedSave(input: SaveInput, rebased = 0): Promise<SaveReply | null> {
  await claiming;
  if (mode === "readonly") {
    saveState.set("readonly");
    return null;
  }
  if (locked || viewing) {
    saveState.set("readonly");
    return null;
  }
  if (mode === "conflict") {
    saveState.set("conflict");
    return null;
  }
  saveState.set("saving");
  let reply: { status: number; body: Record<string, unknown> };
  try {
    reply = await post("/api/plots/save", { ...input, baseRevision: revision, lean: true });
  } catch {
    return failed("Plot can't reach its local server.", input.document);
  }
  if (reply.status === 409 && reply.body.code === "stale" && (await diskIsLastAttempt(`${input.jobFolder}/${input.fileName}`))) {
    return guardedSave(input, rebased);
  }
  if (reply.status === 409 && reply.body.code === "stale" && rebased < 3) {
    const merged = await rebaseOnOutside(input.document);
    if (merged) return guardedSave({ ...input, document: merged }, rebased + 1);
  }
  if (reply.status === 409) {
    return conflict(String(reply.body.code), String(reply.body.error ?? "The job file changed in another window."));
  }
  if (reply.status !== 200) {
    return failed(`${String(reply.body.error ?? `The Plot server answered ${reply.status}.`).replace(/\.?$/, ".")}`, input.document);
  }
  saved(reply.body);
  base = input.document;
  tellTabs({ path: String(reply.body.path) });
  // His typed edits in the job's Excel stay until he applies them: the desk says so once a session (bughunt 8).
  const notice = reply.body.patchingExcelKept === true && !excelKeptTold ? EXCEL_KEPT_WORDS : undefined;
  if (notice) excelKeptTold = true;
  return { path: String(reply.body.path), revision: String(reply.body.revision), document: input.document, excelKept: reply.body.patchingExcelKept === true, ...(notice ? { notice } : {}) };
}

/** Rename the job file with the Project (critique 5, finding 9). Throws with a plain reason. */
export async function guardedRename(input: { path: string; name: string; document: PlotDocument }): Promise<SaveReply | null> {
  if (mode !== "editor" || locked) {
    pulseBanner();
    return null;
  }
  saveState.set("saving");
  const reply = await post("/api/plots/rename", { ...input, baseRevision: revision });
  if (reply.status === 409 && reply.body.code !== "exists") {
    return conflict(String(reply.body.code), String(reply.body.error));
  }
  if (reply.status !== 200) {
    saveState.set("saved");
    throw new Error(String(reply.body.error ?? "Plot can't rename the file"));
  }
  saved(reply.body);
  const path = String(reply.body.path);
  // Let go only when the file moved. Renaming to the name it already has keeps
  // the same file: letting go and asking again at once finds the browser still
  // holding the old lock, so the tab turned read-only and then said "the other
  // tab closed this job".
  if (path !== input.path) {
    jobLock.release();
    // His labels and Last opened on Home follow the file (KAL-907 round 4, home-marks.ts).
    moveMarks(input.path, path);
  }
  opened(path, String(reply.body.revision), (reply.body.document as PlotDocument | undefined) ?? null);
  tellTabs(path === input.path ? { path } : { path: input.path, to: path, name: input.name });
  const notice = reply.body.patchingExcelKept === true && !excelKeptTold ? EXCEL_KEPT_WORDS : undefined;
  if (notice) excelKeptTold = true;
  return { path, revision: String(reply.body.revision), document: reply.body.document as PlotDocument, excelKept: reply.body.patchingExcelKept === true, ...(notice ? { notice } : {}) };
}

function showReadOnly(why: string): void {
  saveState.set("readonly");
  showBanner({
    kind: "readonly",
    tone: "info",
    text: why,
    actions: [{ label: "Take over editing", primary: true, run: () => void takeOver() }],
  });
}

async function takeOver(): Promise<void> {
  if (!openPath) return;
  const path = openPath;
  showBanner({ kind: "readonly", tone: "info", text: "Asking the other tab to save and let go…", actions: [] });
  claimToken += 1;
  await jobLock.takeOver(path);
  claiming = Promise.resolve();
  mode = "editor";
  // Load what the other tab last wrote, so this tab starts from the file.
  await deps?.reopen(path);
}

/**
 * An import's button took the job over (KAL-1005): the other tab saves and lets go, and this one opens the file as it
 * left it. Nothing to do in the tab that already edits. The caller lands its change on the job as it is after this.
 */
export async function takeOverToEdit(): Promise<void> {
  await claiming;
  if (mode === "readonly") await takeOver();
}

/** A job was opened, created or renamed: this tab now reads that file at that revision. */
export function opened(path: string, rev: string | null, document: PlotDocument | null = null): void {
  openPath = path;
  revision = rev;
  base = document;
  failures = 0;
  lastFailed = null;
  stopRetrying();
  hideBanner();
  mode = "editor";
  locked = null;
  viewing = false;
  projectSeen = false;
  accessTold = null;
  settled();
  claimFor(path);
  followLock();
}

/** The open document's lock (home-locks.ts): it shows, prints and exports, and takes no change. */
let locked: DocLock | null = null;
/** The open job is shared with this person as a Viewer: a change here would never reach the team, so it takes none. */
let viewing = false;
/** The view-only banner names a plan too (the account's plan can arrive after the job has opened). */
let viewingFree = false;

/** This tab has seen the open job in a Project he can open: without it now, it went away while he worked. */
let projectSeen = false;
/** What the banner said last: "out", or the account and Project that went. */
let accessTold: string | null = null;

/** The open job's Project went away under him, or his sign-in ended: say so once, since from now on nothing he does reaches the team. */
function followProject(shown: PlotDocument | undefined): void {
  const project = openPath && shown ? deps?.projectAccess?.(shown) : undefined;
  if (!project) return;
  const out = project.state === "signed-out";
  if (project.state === "open") projectSeen = true;
  // It is there, or this tab never had it: nothing went away.
  if (project.state === "open" || !projectSeen) {
    accessTold = null;
    hideBanner("unshared");
    return;
  }
  const what = out ? "out" : project.key;
  if (accessTold === what) return;
  // A banner that needs him now stays; this one comes at the next look at the list.
  if (mode !== "editor" || (bannerKind() && bannerKind() !== "unshared")) return;
  accessTold = what;
  const ok = { label: "OK", run: () => hideBanner("unshared") };
  showBanner({
    kind: "unshared", tone: "info", text: out ? SIGNED_OUT_WORDS : UNSHARED_WORDS,
    actions: out && deps?.signIn ? [{ label: "Sign in", primary: true, run: () => deps?.signIn?.() }, ok] : [ok],
  });
}

export function openViewOnly(): boolean {
  return viewing;
}

/** Read the open document's lock and this person's role again: as it opens, and when either changes in another tab or on the server. */
export function followLock(): void {
  const shown = base ?? deps?.current()?.document;
  const project = shown?.project;
  const next = openPath && project ? lockOf(lockId(project)) : null;
  const view = Boolean(openPath && shown && deps?.viewOnly?.(shown));
  const free = view && Boolean(deps?.freePlan?.());
  followProject(shown);
  if (JSON.stringify(next) === JSON.stringify(locked) && view === viewing && free === viewingFree) return;
  // What he had changed before the lock came is his: it goes to the file first.
  if ((next || view) && !locked && !viewing && saveState.get() !== "saved" && mode === "editor") {
    const path = openPath;
    void deps?.flush().then(() => { if (openPath === path && saveState.get() === "saved") followLock(); });
    return;
  }
  locked = next;
  viewing = view;
  viewingFree = free;
  if (mode !== "editor") return;
  // The banner first: the save dot reads its reason from it as it repaints.
  if (locked) {
    showLockNote(locked);
    saveState.set("readonly");
  } else if (viewing) {
    showBanner({
      kind: "viewing", tone: "info", text: free ? VIEW_ONLY_FREE_WORDS : VIEW_ONLY_WORDS,
      actions: free ? [{ label: "See plans", run: () => deps?.seePlans?.() }] : [],
    });
    saveState.set("readonly");
  } else {
    hideBanner("locked");
    hideBanner("viewing");
    settled();
  }
}

/** Ask the browser for this job's lock; refused, the tab turns read-only. */
function claimFor(path: string): void {
  const token = ++claimToken;
  claiming = jobLock.claim(path).then((result) => {
    if (token !== claimToken || openPath !== path || result !== "readonly") return;
    mode = "readonly";
    // The job's own name: a job made from a walk keeps its file under an id.
    showReadOnly(`${base?.project.name || fileNameOf(path).replace(/\.plt$/i, "")} is open in another tab. This tab is read-only, so the two can't write over each other.`);
  });
}

/** The job closed (back to the Projects page). */
export function closed(): void {
  claimToken += 1;
  claiming = Promise.resolve();
  jobLock.release();
  openPath = null;
  revision = null;
  base = null;
  mode = "editor";
  locked = null;
  viewing = false;
  projectSeen = false;
  accessTold = null;
  stopRetrying();
  hideBanner();
  saveState.set("saved");
}

/** True while this tab may not change the job. The edit is dropped and the banner nudges. */
export function blocksEdits(): boolean {
  if (viewing) {
    pulseBanner();
    return true;
  }
  if (mode !== "readonly" && !locked) return false;
  pulseBanner();
  return true;
}

/** An open that failed because the file is damaged: say which, and offer the newest good backup. */
export function reportOpenError(error: unknown, path: string): boolean {
  const body = (error as { body?: Record<string, unknown> } | null)?.body;
  if (!body || body.code !== "damaged") return false;
  const backup = body.backup as { file: string; savedAt: string } | null;
  const when = backup
    ? new Date(backup.savedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
  showBanner({
    kind: "damaged",
    tone: "error",
    text: `${String(body.error)} ${newerVersionIn(String(body.error)) ? UPDATE_ADVICE : backup ? "" : NO_BACKUP_ADVICE}`.trim(),
    actions: [
      ...(backup ? [{ label: `Open the latest backup (${when})`, primary: true, run: () => void restore(path, backup.file) }] : []),
      { label: "Close", run: () => hideBanner("damaged") },
    ],
  });
  return true;
}

async function restore(path: string, backup: string): Promise<void> {
  const reply = await post("/api/plots/restore-backup", { path, backup });
  if (reply.status !== 200) {
    deps?.toast(String(reply.body.error ?? "Plot can't open that backup"), "error");
    return;
  }
  hideBanner("damaged");
  await deps?.reopen(path);
  void deps?.refreshPlots?.();
  const keptAs = typeof reply.body.keptAs === "string" ? reply.body.keptAs : "";
  deps?.toast(keptAs ? `Opened the backup. The file that won't open stays on Home as ${keptAs}.` : `Opened the backup. Plot keeps the damaged file in the job's .plot-backups folder.`);
}

/**
 * The title area's word follows the save at once, not at the next paint: a
 * failure that lands after the desk painted must still turn it red. The next
 * paint's slot diff lands on the same HTML, so nothing fights.
 */
let lastPaintedSaveState = saveState.get();

function paintSaveState(): void {
  const value = saveState.get();
  // Finishing a save shuts a prior failure/saving card automatically, while still letting a user open the green card by clicking it (#601).
  if (value === "saved" && lastPaintedSaveState !== "saved") setSaveDetailsOpen(false);
  lastPaintedSaveState = value;
  const hadFocus = document.activeElement?.closest("[data-save-state]") != null;
  const html = renderSaveStateHtml().replace(/<!--[^>]*-->/g, "");
  for (const el of document.querySelectorAll("[data-save-state]")) {
    el.outerHTML = html;
  }
  if (hadFocus) document.querySelector<HTMLElement>("[data-save-chip]")?.focus({ preventScroll: true });
}

/**
 * How often the desk looks for edits made outside it, while it shows the job with nothing unsaved.
 * The server answers from the file's time and size, so a look each second costs nothing, and a
 * Device placed from the command line shows on the desk within a second (it took 2 to 4 s;
 * 2026-11-12). Not faster: a browser counts a page as settled after half a second with no
 * requests, and the walks and audits that wait for that would never see it.
 */
const OUTSIDE_POLL_MS = 1000;
let following = false;

/**
 * An agent's edit through the `plot` command line (docs/agents/plot-for-agents.md)
 * lands in the file, not in this tab. When this tab has nothing of its own
 * waiting to save, it takes the file's new document as one step, named the
 * way the command line named it, so he sees the change and Ctrl+Z takes it
 * back. With his own edits pending, the save's revision check still stops
 * and asks him, as for any other window.
 */
/**
 * Words typed in a box and not yet put in the job (a panel field commits on Enter or on leaving it; a title block
 * field when it loses the caret). Tester report #680: profile B followed A's saved Job no. while B was still typing
 * its own, then wrote its own over it as a plain later edit, so A's edit was lost and neither tab said so. While he
 * types, the tab leaves the file alone; once the words go in, the save meets the newer file and asks, as any stale save does.
 */
const atFocus = new WeakMap<Element, string>();
const typedText = (el: HTMLElement): string => (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : (el.textContent ?? ""));
const NOT_TYPED = new Set(["button", "checkbox", "radio", "range", "color", "file", "submit", "reset"]);
export function typingNotSaved(active: Element | null = document.activeElement): boolean {
  if (!(active instanceof HTMLElement)) return false;
  if (active instanceof HTMLInputElement ? NOT_TYPED.has(active.type) : !(active instanceof HTMLTextAreaElement || active.isContentEditable)) return false;
  const was = active.dataset.ppWas ?? active.dataset.was ?? atFocus.get(active);
  return was !== undefined && typedText(active) !== was;
}

/** The save from another computer the open job's file now holds, until this tab shows it: while he types, it waits. */
let theirSave: { path: string; revision: string } | null = null;

/** The open job's file now holds a save from another computer (suite-main.ts): show it as one undo step. */
export async function followTheirs(path: string, rev: string): Promise<void> {
  if (path !== openPath) return;
  theirSave = { path, revision: rev };
  await followOutsideEdits();
}

/** Nothing of his waits here, so the file's newest save can come on screen. A tab that only looks never has any. */
const canFollow = (): boolean => mode === "readonly" || (mode === "editor" && saveState.get() === "saved" && pendingWrites === 0 && !typingNotSaved());

/** Another tab renamed a job. The one open here stays open under its new name, and takes the new name in. */
async function followMove(news: TabNews): Promise<void> {
  const { path: from, to, name } = news;
  if (!to) return;
  const mine = from === openPath;
  if (mine) await jobThere(to);
  if (mine && openPath !== from) return;
  deps?.moved?.(from, to, name ?? fileNameOf(to).replace(/\.plt$/i, ""));
  if (!mine) return;
  openPath = to;
  if (mode === "readonly") {
    await followOutsideEdits();
    // The tab that edits asks for the lock on the new name first; this one goes on looking.
    await new Promise((done) => window.setTimeout(done, 800));
    if (openPath !== to || mode !== "readonly") return;
    claimFor(to);
    await claiming;
    if (openPath !== to || !jobLock.holding(to)) return;
    jobLock.release();
    showReadOnly(OTHER_TAB_CLOSED);
    return;
  }
  const unsaved = mode === "conflict";
  mode = "editor";
  hideBanner();
  claimFor(to);
  await claiming;
  if (openPath !== to) return;
  if (unsaved) {
    saveState.set("unsaved");
    deps?.retry();
  } else {
    await followOutsideEdits("Renamed in another tab");
  }
}

const OTHER_TAB_CLOSED = "The other tab closed this job. Take over editing to change it here.";

/** On the site another tab's file is here a moment after it said so. */
async function jobThere(path: string): Promise<void> {
  for (let i = 0; i < 20 && !(await headOf(path).catch(() => null))?.revision; i += 1) await new Promise((done) => window.setTimeout(done, 150));
}

const headOf = (path: string): Promise<{ revision: string | null; label: string | null } | null> =>
  fetch(`/api/agent/revision?path=${encodeURIComponent(path)}`).then((r) => (r.ok ? (r.json() as Promise<{ revision: string | null; label: string | null }>) : null));

async function followOutsideEdits(said: string | null = null): Promise<void> {
  if (theirSave && theirSave.path !== openPath) theirSave = null;
  if (following || !deps?.follow || !openPath || document.hidden || !canFollow()) return;
  following = true;
  try {
    const path = openPath;
    const known = theirSave && { revision: theirSave.revision as string | null, label: "Save from another computer" as string | null };
    const head = known ?? await headOf(path);
    if (!head?.revision || head.revision === revision) {
      if (known) theirSave = null;
      return;
    }
    const opened = await post("/api/plots/open", { path });
    if (opened.status !== 200 || typeof opened.body.revision !== "string") return;
    // He may have started an edit while the file was read: his edit wins, the save check asks.
    if (path !== openPath || !canFollow()) return;
    revision = opened.body.revision;
    const label = said ?? head.label ?? "Changed outside this tab";
    const theirs = parsePlotValue(opened.body.document);
    // What this tab holds without having written it (plans measured as the job opened, the view it
    // opened to) stays on top of the outside edit, so a plan does not turn pale when a command lands.
    const mine = deps.current()?.document;
    const kept = base && mine ? mergeOutsideEdit(base, mine, theirs) : null;
    // A tab that only looks shows each save as it comes: its banner already says the job is being worked on elsewhere.
    const quiet = mode === "readonly" || (base !== null && onlyShareMoved(base, theirs));
    base = theirs;
    deps.follow(kept ?? theirs, label);
    // "Updated …" would be a quiet routine toast; an edit he did not make here must show.
    if (!quiet) deps.toast(known ? "This document changed on another computer. You see its newest save now." : said ?? `Outside edit: ${label}`);
    if (known) theirSave = null;
  } catch {
    // The server is away; the next save says so.
  } finally {
    following = false;
  }
}

/**
 * A save was refused because the file changed since this tab read it. When the outside edit and
 * the desk's own touched different things (a Device added from the command line, a Sheet renamed
 * here), the job takes both and the save goes on: no banner, nothing lost. Null when they clash,
 * or this tab does not know what the file held; the desk then asks him, as before.
 */
async function rebaseOnOutside(mine: PlotDocument): Promise<PlotDocument | null> {
  if (!base || !deps?.rebase || !openPath) return null;
  const path = openPath;
  try {
    const head = await fetch(`/api/agent/revision?path=${encodeURIComponent(path)}`).then((r) => (r.ok ? (r.json() as Promise<{ revision: string | null; label: string | null }>) : null)).catch(() => null);
    const opened = await post("/api/plots/open", { path });
    if (opened.status !== 200 || typeof opened.body.revision !== "string" || path !== openPath) return null;
    const theirs = parsePlotValue(opened.body.document);
    const merged = mergeOutsideEdit(base, mine, theirs);
    if (!merged) {
      console.info(`Plot: the outside edit and this tab both changed ${lastClashAt()}`);
      return null;
    }
    // He may have edited again while the file was read: that edit's own save merges in its turn.
    if (deps.current()?.document !== mine) return null;
    const quiet = onlyShareMoved(base, theirs);
    revision = opened.body.revision;
    base = theirs;
    const label = head?.label ?? "Changed outside this tab";
    const renamed = settledWords(lastSettledNames());
    const next = deps.rebase(merged, label);
    if (renamed || !quiet) deps.toast(renamed || `Outside edit: ${label}`);
    return next;
  } catch {
    return null;
  }
}

export function configureSaveGuard(next: Deps): void {
  const configured = deps !== null;
  deps = next;
  if (configured) return;
  window.setInterval(() => void followOutsideEdits(), OUTSIDE_POLL_MS);
  // Back on this tab after a spell in another window: look at once, not at the next tick.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void followOutsideEdits(); });
  window.addEventListener("focus", () => void followOutsideEdits());
  window.addEventListener(JOBS_CHANGED, () => void followOutsideEdits());
  onTabNews((news) => {
    if (news.to) void followMove(news);
    window.dispatchEvent(new Event(JOBS_CHANGED));
  });
  saveState.onChange(paintSaveState);
  document.addEventListener("focusin", (event) => {
    if (event.target instanceof HTMLElement) atFocus.set(event.target, typedText(event.target));
  }, true);
  jobLock.onLost(async () => {
    await deps?.flush();
    mode = "readonly";
    showReadOnly("You took over this job in another tab. This tab is now read-only.");
  });
  jobLock.onFree(() => {
    if (mode === "readonly") showReadOnly(OTHER_TAB_CLOSED);
  });
  // Closing or reloading while anything is not on disk asks first.
  window.addEventListener("beforeunload", (event) => {
    const value = saveState.get();
    if (value === "saving" || value === "unsaved" || value === "failed" || value === "conflict" || losesWorkOnClose()) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  window.addEventListener("pagehide", () => jobLock.release());
  // Back from the back-forward cache: the lock went with pagehide, so ask again.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && openPath) opened(openPath, revision);
  });
  window.addEventListener("storage", (event) => { if (event.key === LOCKS_KEY) followLock(); });
  window.addEventListener("offline", paintSaveState);
  window.addEventListener("online", () => {
    paintSaveState();
    retryNow();
  });
  watchLightMenu({
    isOpen: saveDetailsShown,
    holds: (target) => Boolean(target.closest(".save-details, [data-save-chip]")),
    close: () => {
      setSaveDetailsOpen(false);
      paintSaveState();
    },
  });
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-save-close]")) {
      setSaveDetailsOpen(false);
      paintSaveState();
      document.querySelector<HTMLElement>("[data-save-chip]")?.focus({ preventScroll: true });
      return;
    }
    if (target?.closest("[data-save-retry]")) {
      setSaveDetailsOpen(false);
      retryNow();
      paintSaveState();
      return;
    }
    // Survey's sync chip: opens or shuts Save status details in every state, including "Up to date" (#601).
    if (target?.closest("[data-save-chip]")) {
      setSaveDetailsOpen(!saveDetailsShown());
      paintSaveState();
      return;
    }
    if (saveDetailsShown() && !target?.closest(".save-details")) {
      setSaveDetailsOpen(false);
      paintSaveState();
    }
  });
  // Esc shuts the details card first, and the focus goes back to the chip.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !saveDetailsShown()) return;
    event.preventDefault();
    event.stopPropagation();
    setSaveDetailsOpen(false);
    paintSaveState();
    document.querySelector<HTMLElement>("[data-save-chip]")?.focus({ preventScroll: true });
  }, true);
}
