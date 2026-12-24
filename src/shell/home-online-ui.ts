/**
 * Home's actions on documents kept online (KAL-1001): lock and unlock, keep
 * one on this device or let that copy go, bring one here when an action needs
 * its file, and tell the server what went to Archive. main.ts hands over the
 * few things only it can do.
 */
import { parsePlotValue, type PlotDocument } from "../document/model.ts";
import { changeJobState, downloadJobFile, suiteState } from "../suite/suite-account.ts";
import { copyHere } from "../suite/suite-main.ts";
import type { LandingPlot } from "../sheet/chrome-ui.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { openHomeDialog } from "./home-dialog.ts";
import { docName } from "./home-docs.ts";
import { dropLock, LOCK_LABEL_MAX, lockId, mirrorServerLocks, putLock } from "./home-locks.ts";
import { archiveSends, keepKnownArchived, queueArchiveSend, remoteId, safeToRemoveCopy } from "./home-online.ts";
import { showHomeToast } from "./home-toast.ts";
import { followLock } from "./save-guard.ts";

type Hooks = {
  plot(path: string): LandingPlot | undefined;
  render(): void;
  /** Take a file off this device, leaving its online row. */
  removeHere(path: string): Promise<void>;
};
let hooks: Hooks | null = null;

/** Online documents coming down to be kept here. */
export const makingOffline = new Set<string>();

export function installHomeOnline(input: Hooks): void {
  hooks = input;
}

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

/* -- An online document's file, for a picture, a copy or a download -- */

let lastRead: { key: string; document: Promise<PlotDocument> } | null = null;

/** Read an online document without keeping it here. The last one read is held, so its picture and its copy are one download. */
export function readOnline(jobId: string): Promise<PlotDocument> {
  const key = `${jobId}:${suiteState().jobs.find((job) => job.id === jobId)?.fileKey ?? ""}`;
  if (lastRead?.key === key) return lastRead.document;
  const document = downloadJobFile(jobId).then((got) => {
    if ("problem" in got) throw new Error(got.problem);
    return parsePlotValue(JSON.parse(got.text));
  });
  lastRead = { key, document };
  document.catch(() => { if (lastRead?.key === key) lastRead = null; });
  return document;
}

/** The path on this device of a document an action needs here; an online one comes down first. Throws the reason it can't. */
export async function bringHere(path: string): Promise<string> {
  const id = remoteId(path);
  if (!id) return path;
  const here = await copyHere(id, false, true);
  if (!here) throw new Error("Plot can't keep it on this device.");
  return here;
}

/* -- Keep on this device -- */

export async function toggleOffline(path: string): Promise<void> {
  const plot = hooks?.plot(path);
  if (!plot || !hooks) return;
  const name = docName(plot);
  const id = remoteId(path);
  if (!id) {
    if (!safeToRemoveCopy(plot, suiteState().jobs)) {
      showHomeToast({ text: `This device has changes to ${name} that aren't online yet. Try again once they are sent.`, kind: "error" });
      return;
    }
    try {
      await hooks.removeHere(path);
      showHomeToast({ text: `${name} is no longer kept on this device` });
    } catch (error) {
      showHomeToast({ text: failureWords(`Plot couldn't remove ${name} from this device`, error), kind: "error" });
    }
    return;
  }
  if (makingOffline.has(id)) return;
  makingOffline.add(id);
  hooks.render();
  try {
    await bringHere(path);
    showHomeToast({ text: `${name} is available offline on this device` });
  } catch (error) {
    showHomeToast({ text: failureWords("Plot couldn't keep this document on this device", error), kind: "error" });
  } finally {
    makingOffline.delete(id);
    hooks.render();
  }
}

/* -- Lock and unlock -- */

/** Survey's question (LockDocumentModal): a label is his choice; empty locks with none, Cancel answers null. */
function askLockLabel(): Promise<string | null> {
  return new Promise((resolve) => {
    let answer: string | null = null;
    const dialog = openHomeDialog({
      title: "Lock this document?",
      message: "It becomes read-only for everyone.",
      form: true,
      bodyHtml: `<label class="home-dialog-label" for="home-lock-label">Optional label</label><input id="home-lock-label" class="home-dialog-field" data-kind="name" maxlength="${LOCK_LABEL_MAX}" placeholder="e.g. Final v1" autocomplete="off" spellcheck="false" autofocus />`,
      footerHtml: '<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary">Lock document</button>',
      onClose: () => resolve(answer),
    });
    dialog.card.querySelector("[data-home-dialog-cancel]")!.addEventListener("click", () => dialog.close());
    dialog.card.addEventListener("submit", (event) => {
      event.preventDefault();
      answer = dialog.card.querySelector<HTMLInputElement>("#home-lock-label")!.value.replace(/\s+/g, " ").trim();
      dialog.close();
    });
  });
}

export async function toggleLock(path: string): Promise<void> {
  const plot = hooks?.plot(path);
  if (!plot || !hooks) return;
  const jobId = plot.remote?.id ?? plot.share?.suite?.jobId ?? null;
  const unlock = Boolean(plot.facts?.lock);
  if (jobId && offline()) {
    showHomeToast({ text: `You're offline. Connect to ${unlock ? "unlock" : "lock"} a shared document.`, kind: "error" });
    return;
  }
  const label = unlock ? "" : await askLockLabel();
  if (label === null) return;
  const name = docName(plot);
  try {
    if (jobId) await changeJobState(unlock ? "unlock" : "lock", jobId, label);
    else {
      const id = lockId({ id: plot.share?.projectId });
      if (unlock) dropLock(id);
      else putLock(id, { at: new Date().toISOString(), by: "you", ...(label ? { label } : {}) });
      followLock();
    }
    hooks.render();
    showHomeToast({ text: unlock ? `Unlocked "${name}"` : `Locked "${name}"` });
  } catch (error) {
    showHomeToast({ text: failureWords(`Plot couldn't ${unlock ? "unlock" : "lock"} this document`, error), kind: "error" });
  }
}

/* -- Archive of shared documents -- */

let sending = false;
/** Tell the server what was archived or restored here; what has no connection waits for the next time the lists are read. */
export async function sendArchive(): Promise<void> {
  if (sending || !suiteState().online || suiteState().archivedJobs === undefined) return;
  sending = true;
  try {
    for (const [jobId, archive] of Object.entries(archiveSends())) {
      try {
        const there = suiteState().archivedJobs?.some((job) => job.id === jobId) ?? false;
        if (there !== archive) await changeJobState(archive ? "archive" : "restore", jobId);
        if (archiveSends()[jobId] === archive) queueArchiveSend(jobId, null);
      } catch (error) {
        const why = error instanceof Error ? error.message : "";
        if (!why.startsWith("Only the person")) return;
        // Refused for good (his role changed): the row goes back where the server has it, and says so.
        queueArchiveSend(jobId, null);
        showHomeToast({ text: failureWords(archive ? "Plot couldn't move this document to Archive" : "Plot couldn't restore this document", error), kind: "error" });
      }
    }
  } finally {
    sending = false;
    hooks?.render();
  }
}

/** Each time the account's lists are read: locks, Archive and what waits to be sent. */
export function followOnlineLists(): void {
  const suite = suiteState();
  if (!suite.online) return;
  const archived = suite.archivedJobs ?? [];
  if (mirrorServerLocks([...suite.jobs, ...archived], suite.userId)) followLock();
  if (suite.archivedJobs) {
    keepKnownArchived(archived);
    void sendArchive();
  }
}

/** Delete forever of a shared document: it leaves Archive for everyone. Throws the reason. */
export async function forgetOnline(jobId: string): Promise<void> {
  if (offline()) throw new Error("You're offline. Connect and try again.");
  await sendArchive();
  await changeJobState("forget", jobId);
}
