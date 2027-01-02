import { googleDriveAvailable, googleDriveConnected, disconnectGoogleDrive, readGoogleLink } from "../shell/google-drive-picker.ts";
import { connectMicrosoft, disconnectMicrosoft, microsoftAccountName, microsoftConnected } from "./microsoft-drive.ts";
import { accountRows, accountRowsHtml, accountRowsLoadingHtml } from "./connected-services.ts";
import type { UserIdentity } from "@supabase/supabase-js";
/**
 * KAL-580: the Projects page's sign-in and sharing, wired to the page.
 *
 * main.ts hands over a few hooks (paint again, the job list, list the jobs
 * again, say something) and calls in at three points: the landing's HTML, its
 * binding, and each fresh job list. Everything else about Survey lives here.
 */
import { clearOAuthIntent, saveOAuthIntent } from "./oauth-intent.ts";
import { bindTurnstile, siteKey, turnstileBroken, turnstileResponse } from "./turnstile.ts";
import { EMPTY_AUTH_FIELDS, passwordRulesHtml, resendWords, type AuthDialog, type AuthFields, type AuthMode } from "./auth-form.ts";
import { COMPANY_DOMAIN_MISSING, companyDomainFrom, companyFailureIn, companyOfferWords, companyRequiredWords, PASSKEY_ASK, passwordMeetsRules, resendWaitSeconds } from "./auth-flow.ts";
import type { LandingPlot, LandingSuite } from "../sheet/chrome-ui.ts";
import { PLOT_NAME_MAX } from "../document/names.ts";
import { jobIdFor, type SuiteLink } from "../document/suite-link.ts";
import { accountMoved, enterRecoveryCode, forgetKeptProjects, getLinkedIdentities, linkOAuthProvider, unlinkIdentityAccount, downloadJobFile, leaveSecondStep, onSuiteChange, proveSecondStep, refreshJobs, refreshSuite, removeJob, sendJobs, resendConfirmation, sendResetLink, signIn, signInWithCompany, signInWithHandedKey, signInWithProvider, signUp, type OAuthProvider, signOut, startSuite, syncSuiteSession, suiteState, uploadJobFile, waitsForCode } from "./suite-account.ts";
import { isEmail } from "./suite-invites.ts";
import { canEdit, filesToUpload, folderFor, jobsBehind, jobsElsewhere, jobsToSend, jobsToTakeOut, plotFileKey, sharedInName, type BehindJob, type LocalJob, type SuiteJob } from "./suite-jobs.ts";
import { elsewhereHtml, suiteBarHtml, suiteDialogHtml, suiteNoteHtml, type SuiteDialog } from "./suite-landing.ts";
import { showShareDialog } from "./share-dialog.ts";
import { homeSelectHtml } from "../shell/home-select.ts";
import { keepsNothing, sayNoSignIn } from "../shell/keeps-nothing.ts";
import type { PasskeyReturn } from "./passkey.ts";
import { goToAccounts, usesAccountsPage } from "../vendor/survey-feel/kalvoeAccounts.js";

type Hooks = {
  paint: () => void;
  plots: () => readonly LandingPlot[];
  refreshPlots: () => Promise<void>;
  /** Opens a saved job by its path. */
  open?: (path: string) => Promise<void>;
  status: (words: string, kind?: "ok" | "error", action?: { label: string; run: () => void } | null) => void;
  /** True while a job is open: the landing isn't on screen, so it needn't paint. */
  jobOpen: () => boolean;
  openPath?: () => string | null;
  /** The file of the job on screen now holds a save from another computer: show it. */
  follow?: (path: string, revision: string) => Promise<void>;
};

let hooks: Hooks | null = null;
let dialog: SuiteDialog | null = null;
let sending = false;
const told = new Set<string>();
/** Jobs whose send to Survey failed and was said, by path, with the job's name and the reason, so the note when it goes up names it and another job's failure can be said again (#883). */
const sendFailedFor = new Map<string, { name: string; problem: string }>();
/** KAL-581: when each job can next upload. */
const nextUploadAt = new Map<string, number>();
/** The save of each job the file store refused, and why. A later save is asked again: it can be smaller. */
const noUpload = new Map<string, { readonly revision: string; readonly problem: string }>();
/** Why each job's last send failed, while Plot tries it again. */
const retryWhy = new Map<string, string>();
/** Why uploads stopped for every job this session. */
let uploadsOff = "";

/** Why this shared job's file isn't going online, for the save dot; null while it is on its way or there. */
export function notOnlineWhy(jobId: string): string | null {
  return noUpload.get(jobId)?.problem ?? retryWhy.get(jobId) ?? (uploadsOff || null);
}

/**
 * KAL-996: between two sends of the job on screen, so a run of edits is a few files and not one each. A bigger file
 * waits longer. A job nobody is editing here (closed, or its tab hidden) sends its last save at once.
 */
const UPLOAD_WAIT_MS = 30_000;
const UPLOAD_WAIT_PER_MB_MS = 10_000;
const UPLOAD_WAIT_MAX_MS = 5 * 60_000;
const UPLOAD_RETRY_MS = 15_000;
/** When a job whose last send failed may try again, and how many sends in a row have failed. */
const retryUploadAt = new Map<string, number>();
const failedUploads = new Map<string, number>();
/** Send every waiting file on the next round, whatever its wait. */
let sendNow = false;
/** A send was asked for while one ran: go round once more. */
let sendAgain = false;
let uploading = false;
/** A file still to go up after the last round, so a hidden tab keeps trying. */
let fileWaiting = false;
let uploadTimer: ReturnType<typeof setTimeout> | undefined;
/** Jobs being copied to this computer, so a second click waits. */
const copying = new Set<string>();

/** New Project's "Share in" pick: kept here, as every paint draws the dialog afresh. */
let createChoice = "";

/** The hosted demo turns Survey off: it has no job files on disk to share. */
function suiteOff(): boolean {
  return (globalThis as { plotSuiteOff?: boolean }).plotSuiteOff === true;
}

export async function startSuiteLanding(input: Hooks): Promise<void> {
  if (suiteOff()) return;
  hooks = input;
  let was = "";
  let shown = "";
  onSuiteChange((next) => {
    // An open job paints too when who is signed in changes: its header's account button and Settings show it.
    // Signed in somewhere else (the emailed link, another tab): the card has done its job.
    if (next.email && dialog?.kind === "sign-in" && !dialog.busy) dialog = null;
    const who = `${next.ready}|${next.email ?? ""}|${next.problem}|${next.online}|${next.projects.map((project) => `${project.id} ${project.role}`).join("|")}|${next.jobs.map((job) => job.fileKey).join("|")}`;
    if (!input.jobOpen() || who !== shown) input.paint();
    shown = who;
    // Send when Plot comes online or someone signs in, not on every fresh list.
    const now = next.online && next.email ? next.email : "";
    if (now && now !== was) void sendShared(true);
    was = now;
  });
  window.addEventListener("online", () => void refreshSuite());
  // No signal: the read fails at once, so Home says Offline too, not only an open job.
  window.addEventListener("offline", () => void refreshSuite());
  // A job saved in the desk sends its new details within a minute, page or not — skip while hidden to avoid background disk/network churn.
  let lastPeriodicSyncAt = Date.now();
  let lastReturnReadAt = Date.now();
  const runPeriodicSync = () => {
    if (pageHidden() && !fileWaiting) return;
    lastPeriodicSyncAt = Date.now();
    // Two windows side by side: this one never lost sight, so nothing told it that the sign-in changed.
    if (accountMoved()) return void syncSuiteSession().catch(() => undefined);
    // A Wi-Fi that gets its internet back tells nobody: ask, and the send follows once Survey answers.
    // With a shared job on screen, the list is read first: another computer may have sent a newer save of it.
    void (!suiteState().online ? refreshSuite() : (sharedOnScreen() ? refreshJobs().catch(() => undefined) : Promise.resolve()).then(() => sendShared(true)));
  };
  window.setInterval(runPeriodicSync, 60_000);
  const syncOnReturn = async () => {
    if (document.hidden) return;
    await syncSuiteSession();
    if (document.hidden || Date.now() - lastReturnReadAt < 60_000) return;
    lastReturnReadAt = Date.now();
    // Read the lists first, so a job or a Project someone else renamed shows without a reload (Survey and Walkthru do the same).
    await refreshSuite();
    if (Date.now() - lastPeriodicSyncAt >= 60_000) runPeriodicSync();
  };
  const onReturn = () => { void syncOnReturn().catch(() => undefined); };
  window.addEventListener("focus", onReturn);
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onReturn);
    // A hidden tab is often closed next, or its computer shut: the last save goes now (KAL-996).
    document.addEventListener("visibilitychange", () => { if (document.hidden) sendLastEdits(); });
  }
  await startSuite();
}

/** The landing's account parts, for renderLandingDeskHtml. */
export function landingAccount(projectId: string | null = null): {
  barHtml: string; noteHtml: string; afterHtml: string; projects: ReturnType<typeof suiteState>["projects"]; elsewhere?: ReturnType<typeof jobsElsewhere>; rows?: LandingSuite;
} {
  if (!hooks) return { barHtml: "", noteHtml: "", afterHtml: "", projects: [] };
  const suite = suiteState();
  const local = (hooks?.plots() ?? []) as readonly LocalJob[];
  if (!suite.email) return { barHtml: suiteBarHtml(suite), noteHtml: suiteNoteHtml(suite), afterHtml: "", projects: [] };
  const elsewhere = jobsElsewhere(local, suite.jobs, suite.projects);
  return {
    barHtml: suiteBarHtml(suite),
    noteHtml: suiteNoteHtml(suite),
    afterHtml: elsewhereHtml(projectId ? elsewhere.filter((job) => job.projectId === projectId) : elsewhere),
    elsewhere,
    projects: suite.projects,
    rows: { sharedIn: (plot) => sharedInName(plot as LocalJob, suite.projects) },
  };
}

export function landingRows(): LandingSuite | undefined {
  return landingAccount().rows;
}

export function suiteDialogNow(): string {
  return suiteDialogHtml(dialog, passkeysOn);
}

/**
 * The save of each shared job this computer last knew Survey to hold (suite-jobs.ts `KnownSaves`), kept in this
 * browser so a copy that fell behind another computer's save is never sent over it (tester report #681).
 */
const KNOWN_KEY = "plot.suite.knownSaves";
function knownSaves(): Map<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? "{}") as Record<string, unknown>;
    return new Map(Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return new Map();
  }
}
function knowSave(jobId: string, revision: string | null): void {
  if (!revision) return;
  const known = knownSaves();
  if (known.get(jobId) === revision) return;
  known.set(jobId, revision);
  try {
    localStorage.setItem(KNOWN_KEY, JSON.stringify(Object.fromEntries(known)));
  } catch {
    // Storage off: the check falls back to comparing save times.
  }
}
/** Each newer save asked about once a session, not again every minute. */
const askedBehind = new Set<string>();

function sharedOnScreen(): boolean {
  const path = hooks?.openPath?.();
  return !!path && ((hooks?.plots() ?? []) as readonly LocalJob[]).some((job) => job.path === path && !!job.share?.suite);
}

function pageHidden(): boolean {
  return typeof document !== "undefined" && document.hidden;
}

/** The jobs here whose newest save is not online yet, by path, each with why its last send failed (Settings > Sync, KAL-1088). */
export function jobsWaiting(local: readonly LocalJob[]): Map<string, string | null> {
  const suite = suiteState();
  const paths = [...jobsToSend(local, listed(suite), suite.projects, knownSaves()), ...filesToUpload(local, suite.jobs, suite.projects)].map((each) => each.path);
  return new Map(paths.map((path) => [path, notOnlineWhy(local.find((job) => job.path === path)?.share?.suite?.jobId ?? "")]));
}

/** Sync now: every waiting save goes at once, one whose last send failed too. */
export async function sendWaiting(): Promise<void> {
  retryUploadAt.clear();
  sendNow = true;
  await sendShared(true);
}

/** The job on screen was closed, or the page is on its way out: send each waiting save now, not after its wait (KAL-996). */
export function sendLastEdits(): void {
  sendNow = true;
  void sendShared(true);
}

/**
 * True while the last save here is on its way to the others: closing Plot now would leave them the save before it
 * until this computer opens Plot again. A save that can't go (offline, no room, a failed try) is not worth asking about.
 */
export function lastEditOwed(open: { readonly jobId: string; readonly revision: string } | null): boolean {
  const suite = suiteState();
  if (!suite.email || !suite.online) return false;
  if (uploading) return true;
  if (!open || uploadsOff || noUpload.has(open.jobId) || retryUploadAt.has(open.jobId)) return false;
  const there = suite.jobs.find((job) => job.id === open.jobId);
  if (!there || !canEdit(suite.projects.find((project) => project.id === there.projectId))) return false;
  if (there.revision !== open.revision) return sending && knownSaves().get(there.id) === there.revision;
  return there.fileKey !== plotFileKey(there.id, there.revision);
}

/** Every shared job Survey listed, the ones in Archive too. */
const listed = (suite: ReturnType<typeof suiteState>): readonly SuiteJob[] => [...suite.jobs, ...(suite.archivedJobs ?? [])];

/** Send the shared jobs Survey's list is missing or holds an older save of. */
export async function sendShared(listAgain = false): Promise<void> {
  const suite = suiteState();
  if (!hooks || !suite.email || !suite.online) return;
  if (sending) {
    sendAgain = true;
    return;
  }
  sending = true;
  // Taken before the list is read, so an ask made while this round runs counts for the next one.
  const now = sendNow;
  sendNow = false;
  try {
    const plots = listAgain ? await listQuietly() : hooks.plots();
    const local = plots as readonly LocalJob[];
    for (const jobId of jobsToTakeOut(local, suite.jobs, suite.projects)) await removeJob(jobId);
    // A save Survey already holds is one this copy grew from.
    for (const job of local) {
      const there = job.share?.suite ? listed(suite).find((each) => each.id === job.share!.suite!.jobId) : undefined;
      if (there?.revision && there.revision === job.share!.revision) knowSave(there.id, there.revision);
    }
    // The list read up to a minute ago can miss a save another computer sent since: read it again before any send,
    // so a copy is never sent over a save the old list didn't show (tester report #681, Codex's stale-list case).
    let sends = jobsToSend(local, listed(suite), suite.projects, knownSaves());
    if (sends.length > 0) {
      await refreshSuite();
      const fresh = suiteState();
      sends = fresh.online ? jobsToSend(local, listed(fresh), fresh.projects, knownSaves()) : [];
    }
    const refused = await sendJobs(sends);
    // The same file shared by someone at another company holds its row there: this copy takes a row of its own.
    const ownRow = new Set<string>();
    for (const each of refused) if (each.taken && (await takeOwnRow(each.path))) ownRow.add(each.path);
    if (ownRow.size > 0) sendAgain = true;
    // Behind another computer's save by now: asked just below, not a failure to report.
    const movedOn = new Set(refused.filter((each) => each.moved).map((each) => each.path));
    const failed = refused.filter((each) => !each.moved && !ownRow.has(each.path));
    sends = sends.filter((send) => !movedOn.has(send.path) && !ownRow.has(send.path));
    for (const send of sends) if (!failed.some((each) => each.path === send.path)) knowSave(send.row.p_id, send.row.p_revision);
    const moved = jobsBehind(local, suiteState().jobs, suiteState().projects, knownSaves());
    // Nothing changed here since: the newer save just takes the old one's place, with nothing to ask.
    for (const each of moved) if (each.clean) await takeTheirs(each);
    const behind = moved.find((each) => !each.clean && !askedBehind.has(`${each.jobId}\n${each.theirs.revision}`));
    if (behind && !dialog) {
      askedBehind.add(`${behind.jobId}\n${behind.theirs.revision}`);
      setDialog({ kind: "behind", jobId: behind.jobId, name: behind.name, savedAt: behind.theirs.savedAt, busy: false });
    }
    // Each failure is said once, not again every minute. It names the job, not its folder path (#883).
    const fresh = failed.filter((each) => !told.has(`${each.path}\n${each.problem}`));
    for (const each of fresh) told.add(`${each.path}\n${each.problem}`);
    for (const each of fresh) sendFailedFor.set(each.path, { name: sends.find((send) => send.path === each.path)?.row.p_name ?? "This job", problem: each.problem });
    const notShared = (path: string) => `${sendFailedFor.get(path)!.name} isn't shared yet. ${sendFailedFor.get(path)!.problem}`;
    if (fresh.length > 0) hooks.status(notShared(fresh[0]!.path), "error");
    // A job whose send failed and has gone up since: the red toast is out of date, so a short note takes its place (#883).
    const sentNow = new Set(sends.filter((send) => !failed.some((each) => each.path === send.path)).map((send) => send.path));
    const held = new Set(local.filter((job) => job.share?.suite && suiteState().jobs.some((there) => there.id === job.share!.suite!.jobId && there.revision === job.share!.revision)).map((job) => job.path));
    const recovered = [...sendFailedFor].filter(([path]) => !failed.some((each) => each.path === path) && (sentNow.has(path) || held.has(path)));
    for (const [path] of recovered) {
      sendFailedFor.delete(path);
      for (const key of [...told]) if (key.startsWith(`${path}\n`)) told.delete(key);
    }
    // A failed job Plot no longer sends (unshared, or behind another computer's save) is no failure now: forget it,
    // so it isn't shown again and a later failure of the same kind is said (PR #913 review).
    const stillToSend = new Set(jobsToSend(local, listed(suiteState()), suiteState().projects, knownSaves()).map((send) => send.path));
    for (const [path] of [...sendFailedFor]) {
      if (failed.some((each) => each.path === path) || stillToSend.has(path)) continue;
      sendFailedFor.delete(path);
      for (const key of [...told]) if (key.startsWith(`${path}\n`)) told.delete(key);
    }
    if (recovered.length > 0 && fresh.length === 0) {
      // Another job still not shared keeps its red toast: the note would hide it (PR #913 review).
      const stillFailing = failed.find((each) => sendFailedFor.has(each.path))?.path ?? [...sendFailedFor.keys()][0];
      if (stillFailing) hooks.status(notShared(stillFailing), "error");
      else hooks.status(`${recovered[0]![1].name} is shared now.`, "ok");
    }
    await uploadFiles(local, now);
  } finally {
    sending = false;
    if (sendAgain) {
      sendAgain = false;
      void sendShared(true);
    }
  }
}

/** How long the job on screen waits after a send of this size. */
function uploadWait(bytes: number): number {
  return Math.min(UPLOAD_WAIT_MAX_MS, UPLOAD_WAIT_MS + Math.round((bytes / 1_000_000) * UPLOAD_WAIT_PER_MB_MS));
}

/** Put each shared job's newest save online: at once, or after its wait while he is still editing it. */
async function uploadFiles(local: readonly LocalJob[], now: boolean): Promise<void> {
  const suite = suiteState();
  fileWaiting = false;
  let soonest = Infinity;
  for (const file of filesToUpload(local, suite.jobs, suite.projects)) {
    if (uploadsOff || noUpload.get(file.jobId)?.revision === file.revision) continue;
    const retryAt = retryUploadAt.get(file.jobId) ?? 0;
    if (Date.now() < retryAt) {
      fileWaiting = true;
      soonest = Math.min(soonest, retryAt);
      continue;
    }
    const onScreen = hooks?.openPath?.() === file.path && !pageHidden();
    const due = nextUploadAt.get(file.jobId) ?? 0;
    if (onScreen && !now && Date.now() < due) {
      fileWaiting = true;
      soonest = Math.min(soonest, due);
      continue;
    }
    const text = await readRaw(file.path);
    if (text === null) continue;
    uploading = true;
    const answer = await uploadJobFile(file.jobId, file.revision, text).finally(() => { uploading = false; });
    if (answer.stored) {
      retryUploadAt.delete(file.jobId);
      failedUploads.delete(file.jobId);
      retryWhy.delete(file.jobId);
      noUpload.delete(file.jobId);
      nextUploadAt.set(file.jobId, Date.now() + uploadWait(answer.bytes ?? text.length));
      continue;
    }
    if (!suiteState().email) {
      hooks?.status(answer.problem, "error");
      return;
    }
    if (answer.stop) {
      retryWhy.delete(file.jobId);
      // "Full" and "not set up" hold for every job; the rest for this one.
      if (/used up|isn't set up/.test(answer.problem)) uploadsOff = answer.problem;
      else {
        noUpload.set(file.jobId, { revision: file.revision, problem: answer.problem });
        nextUploadAt.set(file.jobId, Date.now() + uploadWait(text.length));
      }
      // Not set up is no news to the designer: the job works as it always did.
      if (/isn't set up/.test(answer.problem)) continue;
    } else {
      // 15 seconds, then 30, then with the minute's round.
      const failed = failedUploads.get(file.jobId) ?? 0;
      failedUploads.set(file.jobId, failed + 1);
      const again = Date.now() + UPLOAD_RETRY_MS * Math.min(4, 2 ** failed);
      retryUploadAt.set(file.jobId, again);
      soonest = Math.min(soonest, again);
      retryWhy.set(file.jobId, answer.problem);
      fileWaiting = true;
    }
    const said = `${file.path}\n${answer.problem}`;
    if (!told.has(said)) {
      told.add(said);
      hooks?.status(answer.problem, "error");
    }
  }
  // The save that waits goes when its wait is over, not at the next minute's round.
  clearTimeout(uploadTimer);
  if (soonest < Infinity) uploadTimer = setTimeout(() => void sendShared(true), Math.max(0, soonest - Date.now()));
}

async function readRaw(path: string): Promise<string | null> {
  try {
    const reply = await fetch("/api/plots/raw", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
    return reply.ok ? await reply.text() : null;
  } catch {
    return null;
  }
}

/**
 * Copy a job shared from another computer into this computer's jobs folder. Answers with its path here, or null
 * once it has said why there is no copy. `quiet` is for a caller with words of its own: no notes that it is coming and that
 * it came, and the reason there is no copy is thrown.
 */
export async function copyHere(jobId: string, thenOpen = false, quiet = false): Promise<string | null> {
  let job = suiteState().jobs.find((each) => each.id === jobId);
  if (!hooks || !job || copying.has(jobId)) {
    if (quiet) throw new Error(job ? "It is still coming down. Try again in a moment." : "It is no longer in your projects.");
    return null;
  }
  const refuse = (words: string): null => {
    if (quiet) throw new Error(words);
    hooks?.status(words, "error");
    return null;
  };
  copying.add(jobId);
  if (!quiet) hooks.status(`Copying ${job.name} to this computer…`);
  try {
    const got = await downloadJobFile(jobId);
    if ("problem" in got) {
      if (quiet) return refuse(got.problem);
      // Which one, why, and a way to go again: a double-click that ends in nothing reads as a dead row.
      hooks?.status(`${job.name} ${thenOpen ? "didn't open" : "wasn't copied"}. ${got.problem}`, "error", got.again ? { label: "Try again", run: () => void copyHere(jobId, thenOpen) } : null);
      return null;
    }
    // The list read a while ago can name an older save than the file that came: read it again before comparing.
    if (got.key && got.key !== plotFileKey(jobId, job.revision)) {
      await refreshSuite();
      job = suiteState().jobs.find((each) => each.id === jobId) ?? job;
    }
    // The newest save's file isn't online yet, so this is the one before it (KAL-996).
    const older = got.key && got.key !== plotFileKey(jobId, job.revision) ? got.key.slice(got.key.lastIndexOf("/") + 1).replace(/\.plt$/, "") : null;
    let document: unknown;
    try {
      document = JSON.parse(got.text);
    } catch {
      return refuse(`${job.name} came back damaged. Ask whoever shared it to save it again.`);
    }
    const base = folderFor(job.name);
    for (const folder of [base, `${base} (2)`, `${base} (3)`]) {
      const reply = await fetch("/api/plots/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobFolder: folder, fileName: job.fileName.toLowerCase().endsWith(".plt") ? folderFor(job.fileName) : `${folderFor(job.name)}.plt`, document, create: true, ...(older || !job.revision ? {} : { revision: job.revision }) }),
      });
      if (reply.status === 409) continue;
      if (!reply.ok) {
        const body = (await reply.json().catch(() => ({}))) as { error?: string };
        return refuse(body.error ?? `Plot couldn't save ${job.name} on this computer.`);
      }
      // Known as what it is: an older copy never goes over the newer save the list names (tester report #681).
      if (older) {
        knowSave(jobId, older);
        askedBehind.add(`${jobId}\n${job.revision}`);
      } else knowSave(jobId, job.revision);
      const saved = (await reply.json().catch(() => ({}))) as { path?: string };
      await hooks.refreshPlots();
      if (!quiet || older) hooks.status(`${job.name} is on this computer now, in the ${folder} folder.${older ? " Its last changes aren't online yet, so this is the save before them." : ""}`, "ok");
      // They may have opened another job while this one came down.
      if (thenOpen && saved.path && !hooks.jobOpen()) await hooks.open?.(saved.path);
      return saved.path ?? null;
    }
    return refuse(`Plot already has folders named ${base}. Rename one, then copy again.`);
  } finally {
    copying.delete(jobId);
  }
}

/**
 * Another computer's newer save takes the place of the copy here, in the same file: one job stays one row. The copy it
 * replaces goes to the job's backups, as with any save. Answers with why not, or null when it is in place.
 */
async function takeTheirs(job: BehindJob): Promise<string | null> {
  const revision = job.theirs.revision!;
  const key = plotFileKey(job.jobId, revision);
  const notYet = `The newer save of ${job.name} isn't online yet. Try again in a minute.`;
  // The computer that made it sends its file a little after the list names it: the next round has it.
  if (job.theirs.fileKey !== key || copying.has(job.jobId)) return notYet;
  copying.add(job.jobId);
  try {
    const got = await downloadJobFile(job.jobId);
    if ("problem" in got) return got.problem;
    if (got.key && got.key !== key) return notYet;
    const cut = job.path.lastIndexOf("/");
    const reply = await fetch("/api/plots/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // An edit made here while it came down makes the save stale: it is refused, and the next round asks.
      body: JSON.stringify({ jobFolder: job.path.slice(0, cut), fileName: job.path.slice(cut + 1), document: JSON.parse(got.text) as unknown, baseRevision: job.revision, revision, fromShared: true, lean: true }),
    });
    const saved = (await reply.json().catch(() => ({}))) as { error?: string; revision?: string };
    if (!reply.ok) return saved.error ?? `Plot couldn't save ${job.name} on this computer.`;
    knowSave(job.jobId, revision);
    await hooks?.refreshPlots();
    if (hooks?.openPath?.() === job.path) await hooks.follow?.(job.path, saved.revision ?? revision);
    return null;
  } catch {
    return `${job.name} didn't come down. Try again in a minute.`;
  } finally {
    copying.delete(job.jobId);
  }
}

/** Both computers changed it and he keeps both: his changes go in a copy of their own, not shared, and theirs takes the shared job's place. */
async function keepBoth(jobId: string): Promise<void> {
  let job: BehindJob | undefined;
  // Asked in the same moment they saved: the list names their save a few seconds before its file is online.
  for (let look = 0; look < 6; look++) {
    if (look > 0) {
      if (look === 1) hooks?.status(`Getting their save of ${job!.name}...`);
      await new Promise((done) => setTimeout(done, 3000));
    }
    await refreshJobs();
    const local = (await listQuietly()) as readonly LocalJob[];
    job = jobsBehind(local, suiteState().jobs, suiteState().projects, knownSaves()).find((each) => each.jobId === jobId);
    if (!job || !hooks) return;
    if (job.theirs.fileKey === plotFileKey(jobId, job.theirs.revision)) break;
  }
  if (!job || !hooks) return;
  // Asked again next round when this can't finish: his answer isn't carried out yet.
  const refuse = (words: string): void => {
    askedBehind.delete(`${job.jobId}\n${job.theirs.revision}`);
    hooks?.status(words, "error");
  };
  if (job.theirs.fileKey !== plotFileKey(jobId, job.theirs.revision)) return refuse(`The newer save of ${job.name} isn't online yet. Try again in a minute.`);
  const text = await readRaw(job.path);
  if (text === null) return refuse(`Plot couldn't read ${job.name} on this computer.`);
  const mine = JSON.parse(text) as { project: Record<string, unknown> };
  const { suite: _link, ...project } = mine.project;
  let name = "";
  for (let n = 1; n < 100; n++) {
    const ending = ` (my copy${n === 1 ? "" : ` ${n}`})`;
    name = `${job.name.slice(0, PLOT_NAME_MAX - ending.length).trimEnd()}${ending}`;
    const reply = await fetch("/api/plots/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobFolder: job.path.slice(0, job.path.lastIndexOf("/")), document: { ...mine, project: { ...project, id: crypto.randomUUID(), name } }, create: true, lean: true }),
    }).catch(() => null);
    if (reply?.ok) break;
    const body = (await reply?.json().catch(() => ({}))) as { error?: string; code?: string } | undefined;
    if (body?.code !== "exists") return refuse(body?.error ?? "Plot couldn't save your copy.");
  }
  const problem = await takeTheirs(job);
  await hooks.refreshPlots();
  if (problem) return refuse(problem);
  hooks.status(`${job.name} has their save now. Your changes are in ${name}, only on this computer.`, "ok");
}

async function listQuietly(): Promise<readonly LandingPlot[]> {
  try {
    const reply = await fetch("/api/plots");
    return reply.ok ? ((await reply.json()) as { plots: LandingPlot[] }).plots : [];
  } catch {
    return [];
  }
}

function setDialog(next: SuiteDialog | null): void {
  dialog = next;
  hooks?.paint();
  if (next?.kind !== "sign-in") return;
  focusAuth(next);
  offerPasskeys();
}

/** The first field still to fill in, else the last one; the card's main button when it has no form (Check your email). */
function focusAuth(next: AuthDialog): void {
  if (next.busy) {
    // Every field is off while it works: hold the focus on the card, or the trap hands it to the Terms link.
    document.querySelector<HTMLElement>(".suite-auth")?.focus();
    return;
  }
  const fields = [...document.querySelectorAll<HTMLInputElement>(".suite-auth [data-suite-field]")];
  const target = fields.find((field) => !field.value) ?? fields.at(-1) ?? document.querySelector<HTMLElement>(".suite-auth [data-suite-resend]:not(:disabled), .suite-auth [data-suite-auth]");
  target?.focus();
}

/** True when Plot can reach Survey at all: the hosted demo has no sign-in. */
export function suiteAvailable(): boolean {
  return hooks !== null && !suiteOff();
}

/**
 * Sign in, from the Projects page or the desk's account menu and Settings: the one Kal Voe sign-in page
 * (KAL-1057), which brings him back to the job he had open. The desktop app, a tab with no connection and
 * any address off kalvoe.com keep the dialog.
 */
export function openSignIn(): void {
  if (!suiteAvailable()) return;
  // The accounts page could not hand the sign-in back either.
  if (keepsNothing()) return sayNoSignIn();
  if (usesAccountsPage()) {
    // The open job is kept in this tab, not written into the sign-in page's address.
    try { saveOAuthIntent(window.sessionStorage, window.location.search, hooks?.openPath?.()); } catch { /* storage off: he comes back to Home */ }
    goToAccounts("signIn", { noAccount: true });
    return;
  }
  const half = waitsForCode();
  if (half) return openAuthForm("code", half);
  openAuthForm("login", "");
}

/** Back from Google, Microsoft, a company's page or an emailed link, with the code from the authenticator app still to come (KAL-1086). */
export function askForWaitingCode(): void {
  if (waitsForCode()) openSignIn();
}

let passkeysOn = false;

/** The button comes once the server says that it takes passkeys. Only the desktop app shows it: the web has the accounts page. */
function offerPasskeys(): void {
  if (passkeysOn || !globalThis.window?.kalvoeDesktop?.signInReturn) return;
  void import("./passkey.ts").then(({ passkeysAreOn }) => passkeysAreOn()).then((on) => {
    if (!on || passkeysOn) return;
    passkeysOn = true;
    if (dialog?.kind === "sign-in") hooks?.paint();
  }).catch(() => undefined);
}

/** What the passkey page answered this window with, or null when none was asked. Read before the sign-in client reads the address. */
export async function takePasskeyAnswer(): Promise<PasskeyReturn | null> {
  try {
    if (window.sessionStorage.getItem(PASSKEY_ASK) === null) return null;
    return (await import("./passkey.ts")).passkeyAnswer();
  } catch {
    return null;
  }
}

/** Sign in with that answer, or say in the card why it didn't work. */
export async function finishPasskey(answer: PasskeyReturn): Promise<void> {
  const problem = "problem" in answer ? answer.problem : await signInWithHandedKey(answer.refreshToken);
  if (problem) openAuthForm("login", "", { error: problem });
}

let connectedError = "";

/** Manage the accounts linked to this Kal Voe account: Settings' Connected services (KAL-917). */
export function openConnectedAccounts(microsoftError = ""): void {
  connectedError = microsoftError;
  // Loaded when asked: Settings' modules touch the page, and tests load this file with no page.
  void import("../shell/settings-window.ts").then(({ openSettings }) => openSettings("connected-services"));
}

/** Fills Settings' Connected services: one row per account, one state and one button each. */
export function fillConnectedServices(pane: HTMLElement): void {
  const host = pane.querySelector<HTMLElement>("[data-connected-rows]");
  const status = pane.querySelector<HTMLElement>("[data-connected-status]");
  if (!host || !status) return;
  status.textContent = connectedError;
  connectedError = "";
  const email = suiteState().email;
  const paint = (identities: readonly UserIdentity[], google: { connected: boolean; email: string | null } | null = { connected: googleDriveConnected(), email: null }): void => {
    const rows = accountRows({
      email, identities, microsoftDrive: microsoftConnected(), microsoftEmail: microsoftAccountName(), googleDrive: Boolean(google?.connected), googleShown: googleDriveAvailable() || Boolean(email),
      googleEmail: google?.email, googleUnknown: !google,
    });
    host.innerHTML = accountRowsHtml(rows);
    host.querySelectorAll<HTMLButtonElement>("[data-account-act]").forEach((button) => button.addEventListener("click", async () => {
      const row = rows.find((entry) => entry.id === button.dataset.account);
      if (!row) return;
      // Microsoft's sign-in has its own tab, and may be left there: the rows stay live.
      if (row.id !== "microsoft" || row.action !== "link") host.querySelectorAll<HTMLButtonElement>("button").forEach((each) => { each.disabled = true; });
      status.textContent = "";
      try {
        if (row.action === "sign-in") {
          const { closeRailLayers } = await import("../shell/rail-more.ts");
          closeRailLayers();
          openSignIn();
          return;
        }
        if (row.action === "check") {
          fillConnectedServices(pane);
          return;
        }
        if (row.action === "link" && row.id === "microsoft") {
          await connectMicrosoft("account");
        } else if (row.action === "link") {
          saveOAuthIntent(window.sessionStorage, window.location.search, hooks?.openPath?.());
          await linkOAuthProvider("google");
          return;
        } else {
          if (row.drive && row.id === "microsoft") disconnectMicrosoft();
          if (row.drive && row.id === "google") await disconnectGoogleDrive();
          for (const identity of row.identities) await unlinkIdentityAccount(identity as UserIdentity);
        }
      } catch {
        if (row.action === "link" && row.id === "google") clearOAuthIntent(window.sessionStorage);
        // Kept for the repaint below, which starts with an empty line.
        connectedError = row.action === "unlink" ? `${row.name} stayed linked. Try again.` : `Plot couldn't link ${row.name}. Try again.`;
      }
      fillConnectedServices(pane);
    }));
  };
  if (!email) {
    paint([]);
    return;
  }
  host.innerHTML = accountRowsLoadingHtml();
  // The server keeps the Google Drive link, so ask it: this tab may never have opened Google Drive.
  void Promise.all([getLinkedIdentities(), googleDriveAvailable() ? readGoogleLink() : undefined]).then(([identities, google]) => paint(identities, google), () => {
    host.innerHTML = '<button type="button" class="settings-btn settings-again" data-connected-again>Try again</button>';
    status.textContent = "Plot couldn't load your sign-in methods.";
    host.querySelector("[data-connected-again]")!.addEventListener("click", () => fillConnectedServices(pane));
  });
}

/** Sign out. The job files stay on this computer. */
export function signOutNow(): void {
  // The rails kept for the next start hold this account's picture and name.
  (window as { railPaint?: { forget(): void } }).railPaint?.forget();
  forgetKeptProjects(suiteState().userId);
  // The next person at this computer must not find this one's OneDrive.
  disconnectMicrosoft();
  void signOut().then(() => hooks?.status("Signed out. Your job files stay on this computer.", "ok"));
}

/**
 * Share the open job (the desk's Share button): the same Share dialog as a row's on the Projects page.
 * The job list is read again first, so the dialog knows where the file is shared now.
 */
export async function openShareFor(job: { readonly path: string; readonly name: string }): Promise<void> {
  if (!hooks || !suiteAvailable()) return;
  if (!suiteState().email) return openSignIn();
  if (!hooks.plots().some((each) => each.path === job.path)) await hooks.refreshPlots();
  const plot = hooks.plots().find((each) => each.path === job.path);
  openShareDialog(job.path, job.name, plot?.share?.suite?.projectId ?? "");
}

/** Survey's Document access dialog over the job's Project (share-dialog.ts). */
function openShareDialog(path: string, name: string, projectId: string): void {
  showShareDialog({ name, projectId, jobId: () => hooks?.plots().find((each) => each.path === path)?.share?.suite?.jobId ?? "", save: (choice) => shareIn(path, choice) });
}

/** Bind the bar's buttons, the rows' Share buttons and the open dialog. */
export function bindSuiteLanding(root: ParentNode): void {
  root.querySelector("[data-suite-sign-in]")?.addEventListener("click", () => openSignIn());
  root.querySelector<HTMLButtonElement>("[data-suite-refresh]")?.addEventListener("click", (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    button.disabled = true;
    // A second failure leaves the same words, so nothing repaints: the button comes back here.
    void refreshSuite().finally(() => (button.disabled = false));
  });
  root.querySelector("[data-suite-connected]")?.addEventListener("click", () => openConnectedAccounts());
  root.querySelector("[data-suite-sign-out]")?.addEventListener("click", () => signOutNow());
  bindShareButtons(root);
  bindCopyButtons(root);
  root.querySelector<HTMLSelectElement>("#create-share")?.addEventListener("change", (event) => {
    createChoice = (event.target as HTMLSelectElement).value;
  });
  root.querySelector("[data-suite-cancel]")?.addEventListener("click", () => setDialog(null));
  root.querySelector("[data-suite-copy-theirs]")?.addEventListener("click", () => {
    if (dialog?.kind !== "behind") return;
    const { jobId } = dialog;
    setDialog(null);
    void keepBoth(jobId);
  });
  root.querySelector("[data-suite-send-mine]")?.addEventListener("click", () => {
    if (dialog?.kind !== "behind") return;
    // He chose his over theirs: their save is the one his now follows, so the next send goes.
    const theirs = suiteState().jobs.find((each) => each.id === (dialog as { jobId: string }).jobId);
    knowSave(theirs?.id ?? "", theirs?.revision ?? null);
    setDialog(null);
    void sendShared(true);
  });
  root.querySelector("[data-suite-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.suiteDialog !== undefined && !dialog?.busy) setDialog(null);
  });
  root.querySelector("[data-suite-dialog]")?.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Escape" && !dialog?.busy) {
      event.stopPropagation();
      setDialog(null);
    }
  });
  root.querySelectorAll<HTMLButtonElement>("[data-suite-oauth]").forEach((button) => {
    button.addEventListener("click", () => void submitOAuth(button.dataset.suiteOauth === "azure" ? "azure" : "google"));
  });
  root.querySelector("[data-suite-passkey]")?.addEventListener("click", () => void submitOAuth("passkey"));
  bindAuth(root);
}

/** The rows' Share buttons, bound again when search or sort redraws the rows. */
export function bindCopyButtons(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-suite-copy]").forEach((button) => {
    button.addEventListener("click", () => void copyHere(button.dataset.suiteCopy ?? ""));
  });
  // A double-click opens every other row and tile, so on a job that is not here yet it fetches the job, then opens it.
  root.querySelectorAll<HTMLElement>("[data-elsewhere-job]").forEach((row) => {
    row.addEventListener("dblclick", (event) => {
      if (event.target instanceof Element && event.target.closest("button, a, input")) return;
      void copyHere(row.dataset.elsewhereJob ?? "", true);
    });
  });
}

export function bindShareButtons(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-suite-share]").forEach((button) => {
    button.addEventListener("click", () => {
      const plot = hooks?.plots().find((each) => each.path === button.dataset.suiteShare);
      if (!plot) return;
      const name = (plot.projectName ?? plot.name.replace(/\.plt$/i, "")) || plot.name;
      openShareDialog(plot.path, name, plot.share?.suite?.projectId ?? "");
    });
  });
}

/** Bind the sign-in card: its links to the other forms, what is typed (kept through a paint), and its buttons. */
function bindAuth(root: ParentNode): void {
  void bindTurnstile(root.querySelector<HTMLElement>("[data-suite-captcha]"));
  if (dialog?.kind !== "sign-in") return;
  const card = root.querySelector<HTMLElement>(".suite-auth");
  if (!card) return;
  const kept = dialog.fields ?? EMPTY_AUTH_FIELDS;
  card.querySelectorAll<HTMLInputElement>("input[type=password]").forEach((field) => {
    field.value = field.dataset.suiteField === "confirm" ? kept.confirm : kept.password;
  });
  card.addEventListener("input", (event) => {
    if (dialog?.kind !== "sign-in" || !(event.target instanceof HTMLInputElement)) return;
    const box = event.target;
    // The app's code is six numbers, and the sixth sends it.
    const digits = box.dataset.suiteField === "code" && !dialog.lost;
    if (digits) box.value = box.value.replace(/\D/g, "").slice(0, 6);
    const which = box.dataset.suiteField as "email" | Exclude<keyof AuthFields, "agreed"> | undefined;
    if (which === "email") dialog.email = box.value;
    else if (which) dialog.fields = { ...EMPTY_AUTH_FIELDS, ...dialog.fields, [which]: box.value };
    else if ("suiteAgree" in box.dataset) dialog.fields = { ...EMPTY_AUTH_FIELDS, ...dialog.fields, agreed: box.checked };
    const rules = card.querySelector<HTMLElement>("[data-suite-password-rules]");
    if (rules && dialog.fields) rules.innerHTML = passwordRulesHtml(dialog.fields.password, { email: dialog.email, firstName: dialog.fields.first, lastName: dialog.fields.last });
    if (digits && box.value.length === 6) void submitCode();
  });
  card.querySelector("[data-suite-lost]")?.addEventListener("click", () => {
    if (dialog?.kind === "sign-in" && !dialog.busy) openAuthForm("code", dialog.email, { lost: !dialog.lost });
  });
  card.querySelector("[data-suite-other-account]")?.addEventListener("click", () => {
    const asked = dialog;
    if (asked?.kind === "sign-in" && !asked.busy) void leaveSecondStep().then(() => { if (dialog === asked) openAuthForm("login", ""); });
  });
  card.querySelectorAll<HTMLButtonElement>("[data-suite-auth]").forEach((button) => {
    button.addEventListener("click", () => {
      if (dialog?.kind !== "sign-in" || dialog.busy) return;
      openAuthForm(button.dataset.suiteAuth as AuthMode, "suiteOtherEmail" in button.dataset ? "" : dialog.email);
    });
  });
  card.querySelector("#suite-sign-in-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitAuth();
  });
  card.querySelector("[data-suite-resend]")?.addEventListener("click", () => void sendConfirmationAgain());
  tickResend();
}

/** Another form in the same card. A new password and the tick belong to one try, so they don't come along (Survey's setMode). */
function openAuthForm(mode: AuthMode, email: string, patch: Partial<AuthDialog> = {}): void {
  setDialog({ kind: "sign-in", mode, email, error: "", busy: false, ...patch });
}

let resendTick: ReturnType<typeof setTimeout> | undefined;

/** Count the wait after an email down on its button, in place. */
function tickResend(): void {
  clearTimeout(resendTick);
  if (dialog?.kind !== "sign-in" || dialog.busy || !dialog.sentAt || (dialog.mode !== "confirm" && dialog.mode !== "reset")) return;
  const button = document.querySelector<HTMLButtonElement>(".suite-auth [data-suite-resend], .suite-auth [data-suite-reset-send]");
  if (!button) return;
  const { label, off } = resendWords(dialog.mode, dialog.sentAt, false);
  button.textContent = label;
  button.disabled = off;
  if (off) resendTick = setTimeout(tickResend, 1000);
}

async function submitOAuth(provider: OAuthProvider | "passkey"): Promise<void> {
  if (dialog?.kind !== "sign-in" || dialog.busy) return;
  const { email, mode, fields } = dialog;
  setDialog({ ...dialog, busy: true, error: "", message: "", provider });
  try {
    saveOAuthIntent(window.sessionStorage, window.location.search, hooks?.openPath?.());
    const problem = provider === "passkey" ? await (await import("./passkey.ts")).leaveForPasskey() : await signInWithProvider(provider);
    if (problem) {
      clearOAuthIntent(window.sessionStorage);
      setDialog({ kind: "sign-in", mode, fields, email, busy: false, error: problem });
    }
  } catch {
    setDialog({ kind: "sign-in", mode, fields, email, busy: false, error: "Plot couldn’t prepare sign-in. Check that this tab can use browser storage." });
  }
}

export function showOAuthReturnError(href = window.location.href): void {
  const company = companyFailureIn(href, window.sessionStorage);
  if (company) return openAuthForm("sso", "", { error: company.message, fields: { ...EMPTY_AUTH_FIELDS, domain: company.domain } });
  setDialog({ kind: "sign-in", email: "", busy: false, error: "Sign-in didn’t finish. Please try again." });
}

/** The link in a "confirm your email" mail was opened too late, or twice. */
export function showExpiredLink(): void {
  if (suiteState().email) return;
  openAuthForm("login", "", { error: "That link has expired or was used already. Sign in, or create the account again to get a new link." });
}

/** Why the form can't go yet, in Survey's words, and the field to put right; null when it can. */
function authFormProblem(mode: AuthMode, email: string, fields: AuthFields): readonly [words: string, field: string] | null {
  if (mode === "sso") return companyDomainFrom(fields.domain) ? null : [COMPANY_DOMAIN_MISSING, "domain"];
  if (mode === "login") return email && fields.password ? null : ["Type your email and password.", email ? "password" : "email"];
  if (!isEmail(email)) return ["Enter a full email address, like name@example.com.", "email"];
  if (mode === "reset") return null;
  if (!fields.first.trim() || !fields.last.trim()) return ["Enter a first and last name.", fields.first.trim() ? "last" : "first"];
  if (!passwordMeetsRules(fields.password, { email, firstName: fields.first, lastName: fields.last })) return ["Password does not meet requirements", "password"];
  if (fields.password !== fields.confirm) return ["Passwords do not match", "confirm"];
  return fields.agreed ? null : ["Tick the box to agree to the Terms of Service and Privacy Policy.", "agree"];
}

/** Say what is wrong in the card as it stands: a paint would draw a fresh "I'm human" check over a finished one. */
function sayInAuth(words: string, field = ""): void {
  if (dialog?.kind !== "sign-in") return;
  dialog.error = words;
  dialog.message = "";
  const card = document.querySelector<HTMLElement>(".suite-auth");
  if (!card) return;
  card.querySelector(".suite-auth-message")?.remove();
  let box = card.querySelector<HTMLElement>(".suite-auth-error");
  if (!box) {
    box = document.createElement("p");
    box.className = "suite-auth-error";
    box.id = "suite-sign-in-error";
    box.setAttribute("role", "alert");
    card.querySelector(".suite-auth-sub")?.after(box);
  }
  box.textContent = words;
  card.querySelectorAll("[aria-invalid]").forEach((each) => each.removeAttribute("aria-invalid"));
  const wrong = field === "agree" ? card.querySelector<HTMLElement>("[data-suite-agree]") : card.querySelector<HTMLElement>(`[data-suite-field="${field}"]`);
  wrong?.setAttribute("aria-invalid", "true");
  wrong?.setAttribute("aria-describedby", "suite-sign-in-error");
  wrong?.focus();
  card.scrollTop = 0;
}

/** The code from the authenticator app, or the recovery code: Survey's SecondStepForm. */
async function submitCode(): Promise<void> {
  if (dialog?.kind !== "sign-in" || dialog.busy || !hooks) return;
  const { email, lost } = dialog;
  const code = document.querySelector<HTMLInputElement>('.suite-auth [data-suite-field="code"]')?.value ?? "";
  if (!lost && code.length !== 6) return sayInAuth("Enter the 6 numbers from your authenticator app.", "code");
  if (lost && !code.trim()) return sayInAuth("Enter your recovery code.", "code");
  // Dropped in another window, or run out: there is no sign-in left to finish.
  if (!waitsForCode()) return openAuthForm("login", email);
  const sent = (dialog = { ...dialog, fields: { ...EMPTY_AUTH_FIELDS, code }, busy: true, error: "" });
  hooks.paint();
  focusAuth(sent);
  const problem = await (lost ? enterRecoveryCode(code) : proveSecondStep(code));
  if (dialog !== sent) return;
  if (problem) openAuthForm("code", email, { lost, error: problem });
  else signedInNow(email);
}

async function submitAuth(): Promise<void> {
  if (dialog?.kind !== "sign-in" || dialog.busy || !hooks) return;
  if (dialog.mode === "code") return submitCode();
  const card = document.querySelector<HTMLElement>(".suite-auth");
  // A password manager can fill a field without an input event: read them all as they stand.
  const value = (which: string, kept: string) => card?.querySelector<HTMLInputElement>(`[data-suite-field="${which}"]`)?.value ?? kept;
  const mode = dialog.mode ?? "login";
  const was = { ...EMPTY_AUTH_FIELDS, ...dialog.fields };
  const fields: AuthFields = { first: value("first", was.first), last: value("last", was.last), password: value("password", was.password), confirm: value("confirm", was.confirm), domain: value("domain", was.domain), code: "", agreed: card?.querySelector<HTMLInputElement>("[data-suite-agree]")?.checked ?? was.agreed };
  const email = value("email", dialog.email).trim();
  const sentAt = dialog.sentAt ?? 0;
  if (mode === "confirm" || (mode === "reset" && resendWaitSeconds(sentAt) > 0)) return;
  const stay = (error: string, patch: Partial<AuthDialog> = {}) => setDialog({ kind: "sign-in", mode, email, fields, error, busy: false, sentAt, ...patch });
  const problem = authFormProblem(mode, email, fields);
  if (problem) return sayInAuth(...problem);
  const captcha = turnstileResponse();
  if (siteKey && !captcha && !turnstileBroken()) return sayInAuth("Please complete the \"I'm human\" check below, then try again.");

  const sent = (dialog = { kind: "sign-in", mode, email, fields, error: "", busy: true, sentAt } as AuthDialog);
  hooks.paint();
  focusAuth(sent);
  /** False once he shut the card, or went to another form: the answer has nowhere to show. */
  const waiting = () => dialog === sent;

  if (mode === "sso") {
    saveOAuthIntent(window.sessionStorage, window.location.search, hooks.openPath?.());
    const domain = companyDomainFrom(fields.domain);
    const answer = await signInWithCompany(domain, captcha);
    if (answer === null) return;
    clearOAuthIntent(window.sessionStorage);
    if (waiting()) stay(answer);
    return;
  }
  if (mode === "reset") {
    const answer = await sendResetLink(email, captcha);
    if (!waiting()) return;
    if (answer) stay(answer);
    else stay("", { message: "If this account exists, check your email for a reset link.", sentAt: Date.now() });
    return;
  }
  if (mode === "signup") {
    const answer = await signUp({ email, password: fields.password, firstName: fields.first, lastName: fields.last, captchaToken: captcha });
    if (!waiting()) return;
    if ("problem" in answer) stay(answer.problem);
    else if (answer.signedIn) signedInNow(email);
    else openAuthForm("confirm", email, { sentAt: Date.now() });
    return;
  }
  const answer = await signIn(email, fields.password, captcha);
  if (!waiting()) return;
  if (answer === null) signedInNow(email);
  else if (typeof answer === "string") stay(answer);
  else if ("code" in answer) openAuthForm("code", email);
  else if ("unconfirmed" in answer) openAuthForm("confirm", email, { fields, error: answer.unconfirmed });
  else openAuthForm("sso", email, { fields: { ...EMPTY_AUTH_FIELDS, domain: answer.domain }, error: answer.sso === "required" ? companyRequiredWords(answer.domain) : companyOfferWords(answer.domain) });
}

function signedInNow(email: string): void {
  setDialog(null);
  hooks?.status(`Signed in as ${suiteState().email ?? email}.`, "ok");
}

async function sendConfirmationAgain(): Promise<void> {
  if (dialog?.kind !== "sign-in" || dialog.busy || dialog.mode !== "confirm") return;
  const { email } = dialog;
  const sent = (dialog = { ...dialog, busy: true, error: "", message: "" });
  hooks?.paint();
  focusAuth(sent);
  const problem = await resendConfirmation(email);
  if (dialog !== sent) return;
  openAuthForm("confirm", email, problem ? { error: problem } : { message: "Confirmation email sent! Check your inbox.", sentAt: Date.now() });
}

/** Put a job in a Project, or take it out (""). Why it couldn't, or null. */
async function shareIn(path: string, choice: string): Promise<string | null> {
  if (!hooks) return "Plot is still starting. Try again.";
  const plot = hooks.plots().find((each) => each.path === path);
  const before = plot?.share?.suite ?? null;
  if ((before?.projectId ?? "") === choice) return null;
  const project = suiteState().projects.find((each) => each.id === choice);
  if (choice && !canEdit(project)) return "You can't edit in that Project. Pick another.";
  const link: SuiteLink | null = project ? { jobId: jobIdFor({ id: plot?.share?.projectId ?? "", suite: before ?? undefined }), projectId: project.id, projectName: project.name } : null;
  const problem = await writeLink(path, link);
  if (problem) return problem;
  // Taken out: off Survey's list now. Put in: the fresh list below sends it.
  if (!link && before && suiteState().online) await removeJob(before.jobId);
  await hooks.refreshPlots();
  return null;
}

/**
 * Put a document kept here into a Kal Voe project, or (null) take it out to this device. The fresh list that
 * follows sends it. Throws the reason it can't.
 */
export async function putInProject(path: string, projectId: string | null): Promise<void> {
  const plot = hooks?.plots().find((each) => each.path === path);
  if (!plot) throw new Error("It is no longer on this device.");
  const before = plot.share?.suite ?? null;
  if ((before?.projectId ?? null) === projectId) return;
  const { projects, jobs, online } = suiteState();
  const project = projects.find((each) => each.id === projectId);
  if (projectId && !canEdit(project)) throw new Error("You can view that project, not add to it.");
  const there = before ? jobs.find((each) => each.id === before.jobId) : undefined;
  if (before && !projectId) {
    if (there && there.canManage === false) throw new Error("Only the project's owner or the person who shared it can take it out of its project. Copy it instead.");
    if (!online) throw new Error("You're offline. Connect and try again.");
    const problem = there ? await removeJob(before.jobId) : null;
    if (problem) throw new Error(problem);
  }
  const problem = await writeLink(path, project ? { jobId: jobIdFor({ id: plot.share?.projectId ?? "", suite: before ?? undefined }), projectId: project.id, projectName: project.name } : null);
  if (problem) throw new Error(problem);
}

/** Jobs given a row of their own this session: a second refusal is a real one. */
const gaveOwnRow = new Set<string>();

/** Put this copy under a new row id. False for a job that was up before: that one was moved out of his reach. */
async function takeOwnRow(path: string): Promise<boolean> {
  const link = hooks?.plots().find((each) => each.path === path)?.share?.suite;
  if (!link || gaveOwnRow.has(path) || knownSaves().has(link.jobId)) return false;
  gaveOwnRow.add(path);
  if (await writeLink(path, { ...link, jobId: crypto.randomUUID() })) return false;
  await hooks?.refreshPlots();
  return true;
}

async function writeLink(path: string, link: SuiteLink | null): Promise<string | null> {
  try {
    const reply = await fetch("/api/plots/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, link }) });
    const body = (await reply.json().catch(() => ({}))) as { error?: string; revision?: string };
    if (reply.ok) {
      // The open job takes its new Project now: its save dot said "on this device only" until the next edit.
      if (body.revision && hooks?.openPath?.() === path) void hooks.follow?.(path, body.revision);
      return null;
    }
    return body.error ?? "Plot can't change where this job is shared.";
  } catch {
    return "Plot can't reach its local server.";
  }
}

/** New Project's "Share in" pick, when signed in with a Project to edit in. */
export function createShareHtml(): string {
  const suite = suiteState();
  const editable = suite.projects.filter(canEdit);
  if (!suite.email || editable.length === 0) return "";
  const esc = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
  const options = editable.map((project) => `<option value="${esc(project.id)}"${project.id === createChoice ? " selected" : ""}>${esc(project.name)}</option>`).join("");
  return `
          <div><span class="home-dialog-label" aria-hidden="true">Share in</span>${homeSelectHtml(`<select id="create-share"><option value="">Not shared, only on this device</option>${options}</select>`, "Share in")}
            <p class="home-dialog-hint">Everyone in that project sees this document in their Plot.</p>
          </div>`;
}

/** The link a new job gets from New Project's pick, or none. */
export function createShareLink(project: { readonly id: string }): SuiteLink | null {
  const choice = createChoice;
  const picked = suiteState().projects.find((each) => each.id === choice);
  return picked && canEdit(picked) ? { jobId: jobIdFor(project), projectId: picked.id, projectName: picked.name } : null;
}

/** A new document starts in its Home project when the account can edit it. */
export function resetCreateShare(projectId: string | null): void {
  const { email, projects } = suiteState();
  const project = email ? projects.find((entry) => entry.id === projectId && canEdit(entry)) : undefined;
  createChoice = project?.id ?? "";
}
