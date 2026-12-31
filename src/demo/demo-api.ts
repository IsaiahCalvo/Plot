/**
 * The hosted demo and the live test site have no local Plot server, so this
 * answers the same `/api/*` calls inside the browser. Projects live in this
 * browser's storage (memory if storage is blocked), the sample jobs are seeded
 * on first visit (or after `?reset`), and Issue also shows the PDF on screen
 * because the host may block downloads.
 */
import { JOBS_CHANGED } from "../shell/tab-news.ts";
import { LOCKED_REFUSAL, lockId, lockOf } from "../shell/home-locks.ts";
import { APPEARANCE_KEY } from "../shell/appearance.ts";
import { notesLibraryRoute, type NotesLibraryStore } from "../document/notes-library-api.ts";
import { jobTemplatesRoute, JobTemplateError, type JobTemplateStore } from "../document/job-template-api.ts";
import { emptyNotesLibrary, NotesLibraryError, parseNotesLibrary } from "../document/notes-library.ts";
import { parseSuiteLink } from "../document/suite-link.ts";
import { surveyIdsOf, walkIdsOf } from "../document/walk-record.ts";
import { openFailure, openFailureTip } from "../document/file-errors.ts";
import { parsePlotValue, plotFileSize, serializePlot, type PlotDocument } from "../document/model.ts";
import { collectReferencedBlobIds, extractBlobsFromJobs, extractBlobsFromJson, hasJobText, jobText, leaveMissing, missingBlob, packDeduplicatedJson, unpackDeduplicatedJson } from "../document/blob-dedupe.ts";
import { renderDraftPdf, renderIssuePdf, type PrintScope } from "../document/print.ts";
import { inspectIssuePdf } from "../document/pdf-write.ts";
import { showIssuedPdf } from "./demo-preview.ts";
import { emptyTypicalsLibrary, parseTypicalsLibrary, savePartToLibrary, saveTypicalToLibrary, type TypicalsLibrary } from "../document/typicals-library.ts";
import { parseTypical } from "../document/typicals-parse.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { parseCableTypes } from "../document/cable-types.ts";
import { parseToolSettings } from "../document/tool-settings.ts";
import { createBackupWriter, whenIdle, type Backups } from "./demo-backups.ts";
import { noteUnkeptWork } from "../shell/keeps-nothing.ts";
import { askToKeep, openBigKeeps, type BigKeeps } from "./demo-idb.ts";
import { dropLeaving, keepLeaving, leavingToTake, readLeaving, type LeavingJob } from "./leaving-copy.ts";
import { saveState } from "../shell/contracts.ts";
import { inDesktopApp, placeWords } from "../shell/desktop-words.ts";
import { NO_LOCAL_APP } from "../shell/map-fetch.ts";
import { mapsOnWeb } from "../shell/map-web.ts";
import { copyJson, jsonBody, valueOfBody } from "../document/save-body.ts";

/** What a build seeds: each sample job by its `<job folder>/<file>.plt` path, and where the first visit opens. */
export type DemoOptions = {
  readonly seeds: Readonly<Record<string, unknown>>;
  readonly open: { readonly jobFolder: string; readonly openPath: string; readonly selectedSheetId: string };
  /** Storage key prefix, so two builds on one origin keep their own jobs. */
  readonly keyPrefix?: string;
  readonly jobsRoot?: string;
  readonly startAtHome?: boolean;
  /**
   * Which build of the samples these seeds are. When a browser kept samples
   * from another build, the new ones take their place and the old copies stay
   * beside them, named "(… keepOldAs)", so nothing he changed is lost.
   */
  readonly seedEdition?: { readonly id: string; readonly keepOldAs: string };
};

/** The seed edition this browser last took (`DemoOptions.seedEdition`), or null. */
export function storedSeedEdition(prefix: string): string | null {
  try {
    return localStorage.getItem(`${prefix}.seed-edition`);
  } catch {
    return null;
  }
}

let options: DemoOptions = { seeds: {}, open: { jobFolder: "", openPath: "", selectedSheetId: "B1" } };
const key = (name: string): string => `${options.keyPrefix ?? "plot.demo"}.${name}`;
let LIBRARY_KEY = "plot.demo.typicals-library.v1";

/** The demo's Typicals library lives in this browser, as its jobs do. */
function readLibrary(): TypicalsLibrary {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    return raw ? parseTypicalsLibrary(raw) : emptyTypicalsLibrary();
  } catch {
    return emptyTypicalsLibrary();
  }
}

let NOTES_KEY = "plot.demo.notes-library.v1";

/** The demo's notes library lives in this browser, as its Typicals library does. */
const notesStore: NotesLibraryStore = {
  read() {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      return raw ? parseNotesLibrary(raw) : emptyNotesLibrary();
    } catch {
      return emptyNotesLibrary();
    }
  },
  write(library) {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(library));
    } catch {
      throw new NotesLibraryError("This browser keeps no storage, so Plot can't save the notes library");
    }
  },
};

let TOOLS_KEY = "plot.demo.tool-settings.v1";

/** His paint per tool and Tool sets, kept in this browser as the demo's jobs are. */
function readToolSettings(): unknown {
  try {
    const raw = localStorage.getItem(TOOLS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

let STORE_KEY = "plot.demo.plots.v2";
/** Each job's revision, so two demo tabs refuse each other's stale saves as the server does. */
let REVS_KEY = "plot.demo.revisions.v2";
/** The last few saves of each job, as the server's `.plot-backups` folder. */
let BACKUPS_KEY = "plot.demo.backups.v2";
const BACKUPS_KEPT = 3;
const SESSION_KEY = "plot.session.v1";
/** The job this browser last opened or saved, so a new tab opens it, as a desktop app reopens its last file. */
let LAST_KEY = "plot.demo.last-open.v1";

function noteLastOpen(path: unknown): void {
  try {
    if (typeof path === "string" && path) localStorage.setItem(LAST_KEY, path);
  } catch {
    // Storage blocked: a new tab opens the sample, as before.
  }
}

function lastOpen(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}
const JOB = (): string => options.open.jobFolder;

type Store = Record<string, PlotDocument>;
type Revs = Record<string, string>;
let memory: Store | null = null;
let seenRevs = "";
let memoryRevs: Revs = {};
/** The revisions as storage held them when this tab last read or wrote them: anything else there is another tab's save. */
let storedRevs: string | null = null;
/** Jobs this tab saved, moved or removed since its last write. Every other job in storage is left as another tab wrote it. */
let changed = new Set<string>();
/** Jobs this tab can't read, such as one a newer Plot saved in another tab. They go back to storage as they are. */
let unreadable: Store = {};
/** Ones a backup took the place of, under their new names, until this tab has written them. */
let setAside: Store = {};

/**
 * A stored job, brought up to date. One with a plan or a photo this browser doesn't hold won't open, and only that one:
 * a missing plan used to hide every job here (2026-12-29).
 */
function readJob(value: unknown): PlotDocument {
  const id = missingBlob(value);
  if (id) throw new Error(`Missing stored plan blob: ${id}`);
  return parsePlotValue(value);
}

/**
 * Jobs read and checked, their pages not laid out by today's rules yet. Home needs only their names, and the pages of
 * every job here were worked out before it showed: 200 to 500 ms for each 24-page job (KAL-1016).
 */
const unlaid = new WeakSet<PlotDocument>();

function readForHome(value: unknown): PlotDocument {
  const id = missingBlob(value);
  if (id) throw new Error(`Missing stored plan blob: ${id}`);
  const document = parsePlotValue(value, false, "not-yet");
  unlaid.add(document);
  return document;
}

/** A sample as this browser's own job: with the build's id, two people who shared it would share one row online. */
function ownSample(seed: unknown): PlotDocument {
  const read = readForHome(seed);
  const own = { ...read, project: { ...read.project, id: crypto.randomUUID() } };
  unlaid.delete(read);
  unlaid.add(own);
  return own;
}

/** The job to open, download or share, its pages laid out. One that can't be goes to the jobs that won't open. */
function jobToOpen(store: Store, path: string): PlotDocument | undefined {
  const document = store[path];
  if (!document || !unlaid.has(document)) return document;
  try {
    return (store[path] = parsePlotValue(document));
  } catch {
    unreadable[path] = document;
    delete store[path];
    return undefined;
  }
}

/** A job here that won't open: why, in words, and its newest backup that does open. Null when there is no such job. */
function unopenable(path: string): { reason: string; backup: { file: string; savedAt: string } | null } | null {
  if (!Object.hasOwn(unreadable, path)) return null;
  let reason = "";
  try {
    readJob(unreadable[path]);
    return null;
  } catch (error) {
    reason = openFailure(path.split("/")[1] ?? path, error);
  }
  const good = (readBackups()[path] ?? []).find((item) => {
    try {
      readJob(item.document);
      return true;
    } catch {
      return false;
    }
  });
  return { reason, backup: good ? { file: good.file, savedAt: good.savedAt } : null };
}

/** True when a job of this name is here, one that won't open too: a new job never takes its place. */
function taken(store: Store, path: string): boolean {
  return Boolean(store[path]) || Object.hasOwn(unreadable, path);
}

function readRevs(): Revs {
  // This tab saved last and has not written it yet: its memory is the newest copy.
  if (unwritten || revsPending) return memoryRevs;
  try {
    const raw = localStorage.getItem(REVS_KEY) ?? "{}";
    // An old one of ours that a full store would not take the new one over is not another tab's save.
    if (raw !== seenRevs && raw !== refusedRevs) {
      // Another tab saved: read its store again before answering.
      seenRevs = raw;
      storedRevs = raw;
      memory = null;
      memoryRevs = JSON.parse(raw) as Revs;
    }
  } catch {
    // Storage blocked: this tab's memory is the only copy.
  }
  return memoryRevs;
}

function writeRevs(revs: Revs): void {
  memoryRevs = revs;
  seenRevs = JSON.stringify(revs);
  noteUnwritten();
}

/** True while the page is closing or reloading: nothing that waits for the browser finishes now. */
let leaving = false;

/**
 * A save keeps the jobs in memory and writes them to browser storage when the
 * browser is idle, or before the page goes away. Writing copies every job
 * (2.8 MB with a placed plan PDF), 60 ms, and it ran inside each typed cell's
 * Enter and each undo (2026-10-21). The store goes down before the revisions,
 * so another tab that sees a new revision reads the jobs that go with it.
 */
let unwritten = false;
let revsPending = false;

function noteUnwritten(): void {
  if (unwritten) return;
  unwritten = true;
  whenIdle(() => writeStore());
}

/** Jobs saved here whose write to IndexedDB is not known to have landed. */
const notDown = new Set<string>();
/** A closing page has little time and localStorage little room: a file longer than this stays behind. */
const LEAVING_FILES_MAX = 1_500_000;
const leavingKey = (): string => key("leaving.v1");

/** The page goes away with a write still on its way: the jobs it carries go to localStorage as well (leaving-copy.ts). */
function keepWhatIsNotDown(): void {
  if (!big.hasBlobPool || !memory || notDown.size === 0) return;
  const lookup = big.getBlob ? (id: string) => big.getBlob!(id) : undefined;
  const jobs: Record<string, LeavingJob> = {};
  for (const path of notDown) {
    const document = memory[path];
    if (!document) {
      jobs[path] = { rev: null, text: null };
      continue;
    }
    const { json: text, blobs } = jobText(document, lookup);
    big.putBlobs?.(blobs);
    const files = big.blobsOnWay?.(collectReferencedBlobIds(text)) ?? new Map<string, string>();
    const long = [...files.values()].reduce((sum, file) => sum + file.length, 0);
    if (long > LEAVING_FILES_MAX) continue;
    jobs[path] = { rev: memoryRevs[path] ?? null, text, ...(files.size > 0 ? { files: Object.fromEntries(files) } : {}) };
  }
  keepLeaving(localStorage, leavingKey(), jobs);
}

/** Lays the jobs a closing page left over `store`, where they are the newest save. They count as this tab's own until they are down. */
function takeLeft(store: Store, revs: Revs, revsAreKept: boolean): void {
  if (!big.hasBlobPool) return;
  for (const [path, job] of leavingToTake(readLeaving(localStorage, leavingKey()), revsAreKept ? revs : null)) {
    if (changed.has(path)) continue;
    if (job.text === null) delete store[path];
    else {
      try {
        big.putBlobs?.(new Map(Object.entries(job.files ?? {})));
        store[path] = readForHome(unpackDeduplicatedJson(job.text, big.getBlob ? (id) => big.getBlob!(id) : undefined, leaveMissing));
        delete unreadable[path];
        if (job.rev !== null) revs[path] = job.rev;
      } catch {
        // A copy that won't read leaves the last save in its place.
        continue;
      }
    }
    changed.add(path);
    notDown.add(path);
  }
}

/** Put these jobs in the store (null takes one out) with their revisions, and note them as this tab's own. */
function putJobs(jobs: Record<string, { document: PlotDocument; revision: string } | null>): void {
  const store: Store = { ...(memory ?? load()) };
  const revs: Revs = { ...memoryRevs };
  for (const [path, job] of Object.entries(jobs)) {
    if (job) {
      store[path] = job.document;
      revs[path] = job.revision;
    } else {
      delete store[path];
      delete revs[path];
    }
    changed.add(path);
    notDown.add(path);
  }
  persist(store);
  writeRevs(revs);
  noteUnkeptWork();
}

function writeDeduplicatedKeep(storageKey: string, value: unknown): void {
  if (big.hasBlobPool && big.putBlobs) {
    const lookup = big.getBlob ? (id: string) => big.getBlob!(id) : undefined;
    const { json, blobs } = storageKey === STORE_KEY ? extractBlobsFromJobs(value as Store, lookup) : extractBlobsFromJson(value, lookup);
    big.putBlobs(blobs);
    big.setItem(storageKey, json);
  } else {
    big.setItem(storageKey, packDeduplicatedJson(value));
  }
}

function pruneOrphanBlobs(): void {
  if (!big.hasBlobPool || !big.pruneBlobs) return;
  const live = collectReferencedBlobIds(big.getItem(STORE_KEY), big.getItem(BACKUPS_KEY));
  big.pruneBlobs(live);
}

export async function settleDemoWrites(): Promise<void> {
  await writing;
  await big.settled();
}

const LOCK_WAIT_MS = 3000;
let writing: Promise<void> = Promise.resolve();
let waitingToWrite = false;

/**
 * All the jobs sit under one key, so a tab that wrote its own copy put back an
 * old copy of whatever another tab had just saved: two tabs on two jobs lost
 * one job's edits (KAL-977). Tabs now write one at a time (Web Locks), and a
 * tab that finds a save it has not read takes it in first, under its own jobs.
 * A closing page has no time to wait, so it writes what it holds at once.
 */
export function writeStore(now = leaving): void {
  if (now) keepWhatIsNotDown();
  if (!unwritten) return;
  const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  if (now || !locks) {
    void putDown();
    return;
  }
  if (waitingToWrite) return;
  waitingToWrite = true;
  const write = async (): Promise<void> => {
    await takeOtherTabsSaves();
    waitingToWrite = false;
    await putDown();
  };
  writing = writing
    .then(() => locks.request(`${STORE_KEY}.write`, { signal: AbortSignal.timeout(LOCK_WAIT_MS) }, write))
    .catch(() => {
      // Another tab held on too long (a stopped page): this tab's save still goes down.
      waitingToWrite = false;
      return putDown();
    });
}

/** Read the jobs another tab saved since this tab last looked, and lay this tab's own changed jobs over them. */
async function takeOtherTabsSaves(): Promise<void> {
  try {
    const raw = localStorage.getItem(REVS_KEY);
    if (raw === null || raw === storedRevs || !unwritten) return;
    await big.settled();
    await big.refresh(STORE_KEY);
    const kept = big.getItem(STORE_KEY);
    if (!kept || !unwritten || !memory) return;
    const store = unpackDeduplicatedJson<Store>(kept, big.getBlob ? (id) => big.getBlob!(id) : undefined, leaveMissing);
    const revs = JSON.parse(raw) as Revs;
    unreadable = {};
    for (const [path, document] of Object.entries(store)) {
      try {
        store[path] = readForHome(document);
      } catch {
        unreadable[path] = document;
        delete store[path];
      }
    }
    Object.assign(unreadable, setAside);
    const own = [...changed];
    takeLeft(store, revs, true);
    for (const path of own) {
      if (memory[path]) store[path] = memory[path]!;
      else delete store[path];
      if (memoryRevs[path]) revs[path] = memoryRevs[path]!;
      else delete revs[path];
    }
    memory = store;
    memoryRevs = revs;
    seenRevs = JSON.stringify(revs);
    storedRevs = raw;
  } catch {
    // Storage blocked: this tab's memory is the only copy.
  }
}

/** Writes the jobs this tab holds, then their revisions. Resolves when both are down. */
function putDown(): Promise<void> {
  if (!unwritten) return Promise.resolve();
  unwritten = false;
  const mine = changed;
  changed = new Set();
  try {
    for (const path of mine) delete unreadable[path];
    if (memory) writeDeduplicatedKeep(STORE_KEY, { ...unreadable, ...memory });
    setAside = {};
  } catch {
    // Storage full or blocked: keep working from memory for this visit.
  }
  // The revisions go down once the jobs are written, so another tab that sees them reads the jobs that go with them.
  // Two writes can be in flight (a quick second nudge): only the newest puts its revisions down, and this
  // tab trusts its memory until every one has landed. An older write that finished first used to put the
  // older revision down and clear the flag, so the next save read it back as another tab's and said
  // "changed in another window" (2026-11-02, two arrow nudges on a wall box, then Add a Sheet).
  const revs = seenRevs;
  const landing = new Map([...notDown].map((path) => [path, memory?.[path] ? (memoryRevs[path] ?? null) : null]));
  // A closing page never hears that its jobs landed. Their write is already on its way, so the revisions go
  // too: without them another open tab would keep its older copy and write that over this save. A first
  // save still sends its plan files ahead of the jobs, so there the revisions wait as usual.
  if (leaving) {
    try {
      if (localStorage.getItem(REVS_KEY) !== null) {
        localStorage.setItem(REVS_KEY, revs);
        storedRevs = revs;
      }
    } catch {
      // Kept in memory.
    }
  }
  const gen = (revsGen += 1);
  revsInFlight += 1;
  revsPending = true;
  return big.settled().then(() => {
    revsInFlight -= 1;
    // Not written (no room): these stay this tab's own for the next try.
    if (failed.has("jobs")) for (const path of mine) changed.add(path);
    const allDown = !failed.has("jobs") && gen === revsGen && !unwritten;
    if (gen === revsGen) {
      try {
        localStorage.setItem(REVS_KEY, revs);
        storedRevs = revs;
        refusedRevs = null;
      } catch {
        // Kept in memory.
        refusedRevs = localStorageRevs();
      }
    }
    if (allDown) {
      notDown.clear();
      dropLeaving(localStorage, leavingKey(), landing, JSON.parse(revs) as Revs);
    }
    if (!unwritten && revsInFlight === 0) revsPending = false;
  });
}
let revsGen = 0;
let revsInFlight = 0;
/** What the store still held when it would not take this tab's newest revisions. */
let refusedRevs: string | null = null;

function localStorageRevs(): string | null {
  try {
    return localStorage.getItem(REVS_KEY) ?? "{}";
  } catch {
    return null;
  }
}

function nextRev(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Backups are written when the browser is idle, not inside the save (demo-backups.ts). */
/** The jobs and their backups, in IndexedDB (demo-idb.ts); localStorage until `installDemoApi` opens them. */
let big: BigKeeps = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: (k) => localStorage.removeItem(k),
  refresh: async () => undefined,
  settled: async () => undefined,
};
const backups = createBackupWriter({ storageKey: () => BACKUPS_KEY, kept: BACKUPS_KEPT, storage: () => big });

function readBackups(): Backups {
  return backups.read();
}

function keepBackup(path: string, document: PlotDocument): void {
  backups.keep(path, document);
}

function load(): Store {
  readRevs();
  if (memory) return memory;
  let fresh = false;
  try {
    const raw = big.getItem(STORE_KEY);
    fresh = raw === null;
    memory = raw ? unpackDeduplicatedJson<Store>(raw, big.getBlob ? (id) => big.getBlob!(id) : undefined, leaveMissing) : {};
  } catch {
    fresh = true;
    memory = {};
  }
  unreadable = {};
  // A job saved by an older demo is brought up to date the way the server
  // brings up an old .plt, so a new field (Typicals, Cable Types) is never missing.
  for (const [path, document] of Object.entries(memory)) {
    try {
      memory[path] = readForHome(document);
    } catch {
      unreadable[path] = document;
      delete memory[path];
    }
  }
  takeLeft(memory, memoryRevs, localStorageRevs() !== "{}");
  if (notDown.size > 0) writeRevs(memoryRevs);
  // The samples go in on the first visit only, so a renamed or changed sample stays as he left it.
  if (fresh) {
    for (const [path, seed] of Object.entries(options.seeds)) memory[path] ??= ownSample(seed);
  } else {
    takeNewSeeds(memory);
  }
  markSeedEdition();
  whenIdle(readyTexts);
  return memory;
}

/** Writes each job out as text between his moves, a few at a time, so the first save has only its own job to write. */
function readyTexts(): void {
  if (!big.hasBlobPool) return;
  const until = performance.now() + 12;
  for (const document of Object.values(memory ?? {})) {
    if (hasJobText(document)) continue;
    if (performance.now() > until) {
      whenIdle(readyTexts);
      return;
    }
    jobText(document, big.getBlob ? (id) => big.getBlob!(id) : undefined);
  }
}

/** Samples from another build give way to this build's; each old copy stays, renamed (2026-10-04, 11x17 samples). */
function takeNewSeeds(store: Store): void {
  const edition = options.seedEdition;
  if (!edition || Object.keys(options.seeds).length === 0 || storedSeedEdition(options.keyPrefix ?? "plot.demo") === edition.id) return;
  for (const [path, seed] of Object.entries(options.seeds)) {
    const old = store[path];
    if (old) {
      const folder = path.split("/")[0]!;
      let name = `${folder} (${edition.keepOldAs})`;
      for (let n = 2; Object.keys(store).some((p) => p.split("/")[0] === name); n += 1) name = `${folder} (${edition.keepOldAs} ${n})`;
      const kept = { ...old, project: { ...old.project, name } };
      if (unlaid.has(old)) unlaid.add(kept);
      store[`${name}/${name}.plt`] = kept;
      changed.add(`${name}/${name}.plt`);
    }
    store[path] = ownSample(seed);
    changed.add(path);
  }
  persist(store);
}

function markSeedEdition(): void {
  if (!options.seedEdition || Object.keys(options.seeds).length === 0) return;
  try {
    localStorage.setItem(key("seed-edition"), options.seedEdition.id);
  } catch {
    // Storage blocked: the samples come in again next visit, which is fine.
  }
}

function persist(store: Store): void {
  memory = store;
  noteUnwritten();
}

/**
 * Start at the job this browser last had open, unless this tab already had a
 * Project open. A new tab used to open the Sample School every time, where a
 * click meant for his own job (Place floor plan) changed the sample (full job
 * walk, 2026-10-21). With no last job, the demo job; a sample that did not
 * load, or one he renamed, gives way to the first job this browser keeps;
 * with none, the Projects page shows (bughunt 11).
 */
function seedSession(): void {
  try {
    if (!sessionStorage.getItem(SESSION_KEY)) {
      const paths = Object.keys(load());
      const last = lastOpen();
      const openPath = last && paths.includes(last) ? last : paths.includes(options.open.openPath) ? options.open.openPath : paths[0];
      if (!openPath) return;
      const open = openPath === options.open.openPath ? options.open : { jobFolder: openPath.split("/")[0], openPath };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(open));
    }
  } catch {
    // A blocked sessionStorage just means the landing page shows first.
  }
}

function fileNameFor(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "Untitled";
  return `${safe}.plt`;
}

function json(status: number, body: unknown): Response {
  const error = (body as { error?: unknown } | null)?.error;
  const value = typeof error === "string" ? { ...(body as object), error: placeWords(error) } : body;
  const response = new Response(jsonBody(value), { status, headers: { "Content-Type": "application/json" } });
  if (!(body as { document?: unknown } | null)?.document) return response;
  // A whole job is handed over as it is: written out, a big one is past the longest text a browser can hold.
  const copy = copyJson(value);
  return Object.defineProperty(response, "json", { value: async () => copy });
}

function folders(store: Store): string[] {
  return [...new Set([...Object.keys(store), ...Object.keys(unreadable)].map((p) => p.split("/")[0]!))].sort();
}

/** The demo's job templates live in this browser, as its jobs do (job-template-api.ts). */
const templateStore: JobTemplateStore = {
  list() {
    return Object.entries(readTemplates()).map(([name, row]) => {
      let document: PlotDocument | null = null;
      try {
        document = parsePlotValue(row.document);
      } catch {
        // A damaged one is left out of the list.
      }
      return { name, document, savedAt: row.savedAt };
    });
  },
  read(name) {
    const row = readTemplates()[name];
    return row ? parsePlotValue(row.document) : null;
  },
  create(name, document) {
    writeTemplates({ ...readTemplates(), [name]: { document, savedAt: new Date().toISOString() } });
  },
  remove(name) {
    const all = readTemplates();
    if (!all[name]) return false;
    delete all[name];
    writeTemplates(all);
    return true;
  },
};

function readTemplates(): Record<string, { document: unknown; savedAt: string }> {
  try {
    const raw = localStorage.getItem(key("job-templates.v1"));
    return raw ? (JSON.parse(raw) as Record<string, { document: unknown; savedAt: string }>) : {};
  } catch {
    return {};
  }
}

function writeTemplates(all: Record<string, { document: unknown; savedAt: string }>): void {
  try {
    localStorage.setItem(key("job-templates.v1"), JSON.stringify(all));
  } catch {
    throw new JobTemplateError("This browser has no room left, so Plot can't save the job template.");
  }
}

async function body(init?: RequestInit): Promise<Record<string, unknown>> {
  // Taken from the value the body was made of: reading it back takes a moment a closing page does not have, and a job
  // with more plan in it than one text can hold comes back empty.
  if (init?.body instanceof Blob) {
    const value = valueOfBody(init.body);
    if (value) return copyJson(value) as Record<string, unknown>;
  }
  const raw = init?.body instanceof Blob ? await init.body.text() : init?.body;
  return raw ? (JSON.parse(String(raw)) as Record<string, unknown>) : {};
}

/** Each demo job's file size by path, kept until it is saved again (Home's Size column). */
const demoSizes = new Map<string, { key: string; bytes: number }>();
let sizesRead = false;

/** The sizes worked out in earlier visits: each start wrote every job out to weigh it, a second for some hundred jobs (KAL-1016). */
function readSizes(): void {
  if (sizesRead) return;
  sizesRead = true;
  try {
    const kept = JSON.parse(localStorage.getItem(key("sizes.v1")) ?? "{}") as Record<string, unknown>;
    for (const [path, item] of Object.entries(kept)) {
      if (Array.isArray(item) && typeof item[0] === "string" && typeof item[1] === "number") demoSizes.set(path, { key: item[0], bytes: item[1] });
    }
  } catch {
    // Not kept, or not to be read: each size is worked out again.
  }
}

function keepSizes(store: Store): void {
  whenIdle(() => {
    for (const path of demoSizes.keys()) if (!store[path]) demoSizes.delete(path);
    try {
      localStorage.setItem(key("sizes.v1"), JSON.stringify(Object.fromEntries([...demoSizes].map(([path, item]) => [path, [item.key, item.bytes]]))));
    } catch {
      // No room: worked out again next visit.
    }
  });
}

async function handle(url: string, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  readRevs();
  // Another tab saved: read its jobs again before answering.
  if (!memory) await big.refresh(STORE_KEY);
  const store = load();
  if (method === "GET" && url === "/api/jobs-root") return json(200, { jobsRoot: options.jobsRoot ?? "Demo (saved in this browser)" });
  if (method === "GET" && url === "/api/jobs") return json(200, { jobFolders: folders(store) });
  // Plot Nightly's company labor rates, kept in this browser.
  if (method === "GET" && url === "/api/labor-rates") {
    try {
      return json(200, { rates: JSON.parse(localStorage.getItem(key("labor-rates.v1")) ?? "{}") as unknown });
    } catch {
      return json(200, { rates: {} });
    }
  }
  if (method === "POST" && url === "/api/labor-rates") {
    try {
      localStorage.setItem(key("labor-rates.v1"), JSON.stringify((await body(init)).rates ?? {}));
    } catch {
      return json(400, { error: "This browser keeps no storage, so Plot can't save the company rates" });
    }
    return json(200, { ok: true });
  }
  if (method === "GET" && url === "/api/tool-settings") return json(200, { settings: parseToolSettings(readToolSettings()) });
  if (method === "POST" && url === "/api/tool-settings") {
    const settings = parseToolSettings((await body(init)).settings);
    try {
      localStorage.setItem(TOOLS_KEY, JSON.stringify(settings));
    } catch {
      return json(400, { error: "This browser keeps no storage, so Plot can't save your tool settings" });
    }
    return json(200, { settings });
  }
  const templates = await jobTemplatesRoute(method, url, () => body(init), templateStore);
  if (templates) return json(templates.status, templates.body);
  const notes = await notesLibraryRoute(method, url, () => body(init), notesStore);
  if (notes) return json(notes.status, notes.body);
  if (method === "GET" && url === "/api/typicals-library") return json(200, { library: readLibrary() });
  if (method === "POST" && (url === "/api/typicals-library/save" || url === "/api/typicals-library/save-part")) {
    const b = await body(init);
    const part = url.endsWith("save-part") ? parseWiring({ context: {}, parts: [b.part] })?.parts[0] : undefined;
    if (url.endsWith("save-part") && (!part || typeof b.name !== "string" || !b.name.trim())) return json(400, { error: "Plot needs a part and a name" });
    const library = part ? savePartToLibrary(readLibrary(), String(b.name), part) : saveTypicalToLibrary(readLibrary(), parseTypical(b.typical), parseCableTypes(b.cableTypes ?? []));
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    } catch {
      return json(400, { error: "This browser keeps no storage, so Plot can't save the library" });
    }
    return json(200, { library });
  }
  if (method === "GET" && url === "/api/plots") {
    const revs = readRevs();
    readSizes();
    let weighed = false;
    const sizeOf = (path: string, document: PlotDocument): number => {
      // The size of the file Download would give, worked out once per save.
      const key = `${revs[path] ?? "seed"}:${document.project.updatedAt}`;
      const known = demoSizes.get(path);
      if (known?.key === key) return known.bytes;
      const bytes = plotFileSize(document);
      demoSizes.set(path, { key, bytes });
      weighed = true;
      return bytes;
    };
    // One that won't open is listed with its reason, as the installed Plot lists it: it must never vanish without a word.
    const plots = [...Object.keys(store), ...Object.keys(unreadable)].sort().map((path) => {
      const [jobFolder, name] = path.split("/");
      const bad = store[path] ? null : unopenable(path);
      if (bad) {
        const text = JSON.stringify(unreadable[path]) ?? "";
        const stamp = (unreadable[path] as { project?: { updatedAt?: unknown } } | null)?.project?.updatedAt;
        return {
          name, path, jobFolder, projectName: null, bytes: new TextEncoder().encode(text).length,
          ...(typeof stamp === "string" ? { modifiedAt: stamp } : {}),
          damage: openFailureTip(bad.reason, bad.backup !== null), backup: bad.backup,
        };
      }
      const document = store[path]!;
      return {
        name, path, jobFolder, projectName: document.project.name, modifiedAt: document.project.updatedAt,
        // Home's Created column (KAL-907 round 4): when the job was made.
        createdAt: document.project.createdAt,
        bytes: sizeOf(path, document),
        share: {
          projectId: document.project.id,
          suite: document.project.suite ?? null,
          sheets: document.sections.reduce((count, section) => count + section.sheets.length, 0),
          devices: document.devices.length,
          revision: revs[path] ?? "seed",
          ...walkIdsOf(document),
          ...surveyIdsOf(document),
        },
      };
    });
    if (weighed) keepSizes(store);
    return json(200, { plots, canDelete: true });
  }
  if (method === "POST" && (url === "/api/plots/raw" || url === "/api/plots/share")) {
    const input = await body(init);
    if (typeof input.path !== "string" || !/\.plt$/i.test(input.path)) return json(400, { error: "Plot needs a PLT file." });
    const path = input.path;
    const document = jobToOpen(load(), path);
    if (!document) return json(404, { error: "That job is not saved in this browser." });
    if (url.endsWith("/raw")) {
      return new Response(serializePlot(document), { headers: { "Content-Type": "application/octet-stream" } });
    }
    const suite = input.link === null ? null : parseSuiteLink(input.link);
    if (input.link !== null && !suite) return json(400, { error: "That Project link is damaged. Pick the Project again." });
    if (isLocked(document)) return lockedReply();
    const { suite: _old, ...project } = document.project;
    const revision = nextRev();
    putJobs({ [path]: { document: { ...document, project: suite ? { ...project, suite } : project }, revision } });
    writeStore();
    await settleDemoWrites();
    if (failed.has("jobs")) return json(507, { error: NO_ROOM });
    return json(200, { path, revision, suite });
  }
  const jobPlots = /^\/api\/jobs\/([^/]+)\/plots$/.exec(url);
  if (method === "GET" && jobPlots) {
    const folder = decodeURIComponent(jobPlots[1] ?? "");
    const plots = Object.keys(store).filter((p) => p.startsWith(`${folder}/`)).map((p) => ({ name: p.split("/")[1], path: p }));
    return json(200, { plots });
  }
  if (method === "POST" && url === "/api/plots/delete") {
    const b = await body(init);
    const target = String(b.path ?? "");
    if (!target || !taken(store, target)) {
      return json(404, { error: "That job is not saved in this browser." });
    }
    const { [target]: _goneBackups, ...nextBackups } = readBackups();
    failed.delete("jobs");
    failed.delete("backups");
    delete unreadable[target];
    delete setAside[target];
    putJobs({ [target]: null });
    try {
      writeDeduplicatedKeep(BACKUPS_KEY, nextBackups);
    } catch { /* storage full or private mode */ }
    writeStore();
    // Once the jobs are down, so the files another tab's jobs use are counted.
    void settleDemoWrites().then(pruneOrphanBlobs);
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved && JSON.parse(saved)?.openPath === target) sessionStorage.removeItem(SESSION_KEY);
    } catch { /* private mode */ }
    return json(200, { deleted: target });
  }
  if (method === "POST" && url === "/api/plots/save") {
    const b = await body(init);
    // A lean save is the desk's own job, laid out: the desk keeps what it has and only asks for the save.
    const document = parsePlotValue(b.document, false, b.lean === true && b.fromShared !== true ? "as-they-are" : "work-out");
    const jobFolder = String(b.jobFolder ?? JOB()).trim() || JOB();
    const named = typeof b.fileName === "string" && b.fileName.trim() !== "";
    const fileName = named ? String(b.fileName).trim() : fileNameFor(document.project.name);
    const path = `${jobFolder}/${fileName}`;
    const revs = readRevs();
    if ((!named || b.create === true) && taken(store, path)) return json(409, { error: `${fileName} already exists in this job folder. Pick another name.`, code: "exists" });
    if (named && b.create !== true && typeof b.baseRevision === "string") {
      if (!store[path]) return json(409, { error: `${fileName} is no longer in the job folder. Someone moved, renamed or deleted it outside Plot.`, code: "missing" });
      if ((revs[path] ?? "seed") !== b.baseRevision) return json(409, { error: `${fileName} changed in another window since this one last saved.`, code: "stale" });
    }
    if (store[path] && isLocked(store[path]!)) return lockedReply();
    if (store[path]) keepBackup(path, store[path]!);
    // A shared document coming down is the online save itself, not a new one: it keeps that save's revision, so nothing goes back up.
    const revision = (b.create === true || b.fromShared === true) && typeof b.revision === "string" ? b.revision : nextRev();
    putJobs({ [path]: { document, revision } });
    noteLastOpen(path);
    if (leaving) writeStore();
    if (b.waitForCommit === true || failed.has("jobs")) {
      // An agent may reload as soon as the save replies. Wait for IndexedDB to commit.
      // After a failed write, wait so the desk can report the retry's result too.
      writeStore();
      await settleDemoWrites();
      if (failed.has("jobs")) {
        if (b.create === true && readRevs()[path] === revision) {
          putJobs({ [path]: null });
        }
        appTold = true;
        showSaveTrouble();
        return json(507, { error: `${NO_ROOM} ${MAKE_ROOM}` });
      }
    }
    return json(200, b.lean === true ? { path, revision } : { document, path, revision });
  }
  if (method === "POST" && url === "/api/plots/open") {
    const b = await body(init);
    const document = jobToOpen(store, String(b.path));
    const revision = readRevs()[String(b.path)] ?? "seed";
    const bad = document ? null : unopenable(String(b.path));
    if (bad) return json(422, { error: bad.reason, code: "damaged", backup: bad.backup });
    if (document) noteLastOpen(b.path);
    return document ? json(200, { document, path: b.path, revision }) : json(404, { error: "That job is not saved in this browser. Open another, or make a New Document." });
  }
  if (method === "POST" && url === "/api/plots/rename") {
    const b = await body(init);
    const from = String(b.path);
    const document = parsePlotValue(b.document);
    const to = `${from.split("/")[0]}/${fileNameFor(String(b.name))}`;
    const revs = readRevs();
    if (!store[from]) return json(409, { error: `${from.split("/")[1]} is not in this browser.`, code: "missing" });
    if (isLocked(store[from]!)) return lockedReply();
    if (typeof b.baseRevision === "string" && (revs[from] ?? "seed") !== b.baseRevision) return json(409, { error: "This job changed in another window since this one last saved.", code: "stale" });
    if (to !== from && taken(store, to)) return json(409, { error: `${to.split("/")[1]} already exists in this job folder. Pick another name.`, code: "exists" });
    const revision = nextRev();
    putJobs({ [from]: null, [to]: { document, revision } });
    return json(200, { document, path: to, revision });
  }
  if (method === "POST" && url === "/api/plots/backups") {
    const b = await body(init);
    return json(200, { backups: (readBackups()[String(b.path)] ?? []).map(({ file, savedAt }) => ({ file, savedAt })) });
  }
  if (method === "POST" && url === "/api/plots/restore-backup") {
    const b = await body(init);
    const found = (readBackups()[String(b.path)] ?? []).find((item) => item.file === b.backup);
    if (!found) return json(404, { error: "That is not one of this job's backups" });
    if (isLocked(found.document)) return lockedReply();
    const revision = nextRev();
    const path = String(b.path);
    let document: PlotDocument;
    try {
      document = parsePlotValue(found.document);
    } catch (error) {
      return json(422, { error: openFailure(path.split("/")[1] ?? path, error) });
    }
    // The job that wouldn't open is not thrown away: it stays in the list under a name of its own.
    let keptAs: string | undefined;
    if (Object.hasOwn(unreadable, path)) {
      const base = path.replace(/\.plt$/i, "");
      let kept = `${base} (won't open).plt`;
      for (let n = 2; taken(store, kept); n += 1) kept = `${base} (won't open ${n}).plt`;
      unreadable[kept] = setAside[kept] = unreadable[path]!;
      keptAs = kept.split("/")[1]!.replace(/\.plt$/i, "");
      delete unreadable[path];
    }
    putJobs({ [path]: { document, revision } });
    return json(200, { document, path: b.path, revision, ...(keptAs ? { keptAs } : {}) });
  }
  if (method === "POST" && url === "/api/plots/issue") {
    const b = await body(init);
    const document = parsePlotValue(b.document);
    const scope = (b.scope as PrintScope | undefined) ?? { kind: "all" };
    // The desk has just drawn this PDF and handed it to the browser as a download: show those bytes, not a second render.
    const bytes = lastPdf && Date.now() - lastPdf.at < 60_000 ? lastPdf.bytes : typeof b.draftSheetId === "string" && b.draftSheetId ? await renderDraftPdf(document, b.draftSheetId) : await renderIssuePdf(document, scope);
    lastPdf = null;
    const inspection = inspectIssuePdf(bytes);
    const name = typeof b.fileName === "string" && b.fileName ? b.fileName : `${document.project.name}.pdf`;
    shown = { bytes, name };
    void showIssuedPdf(bytes, name);
    return json(200, { path: `${name} (shown on screen)`, pageCount: inspection.pageCount, mediaBoxes: inspection.mediaBoxes });
  }
  if (url.startsWith("/api/plots/patching-xlsx")) return json(404, { error: "Plot keeps no job Excel file here. Use Import Excel instead." });
  // The makers' art is licensed for EDC's drawings only, so the browser build carries none: racks show plain faces.
  if (method === "GET" && url === "/api/vendor-art") return json(200, { dir: null, bundles: [], errors: [], leftOut: true });
  if (method === "GET" && url.startsWith("/api/agent/revision")) {
    const path = new URL(url, "http://plot").searchParams.get("path") ?? "";
    return json(200, { revision: store[path] ? (readRevs()[path] ?? "seed") : null, label: null });
  }
  // Maps go through the local app on his computer (src/node/map-api.ts); this site has none.
  if (url.startsWith("/api/map/")) return json(503, { error: NO_LOCAL_APP });
  return json(404, { error: "Plot can't find that" });
}

/** A locked document takes no save, rename or new Project (KAL-1001), whichever tab asks. */
const isLocked = (document: PlotDocument): boolean => lockOf(lockId(document.project)) !== null;
const lockedReply = (): Response => json(423, { error: LOCKED_REFUSAL, code: "locked" });

/** The last PDF the desk handed the browser to download, and the last one shown. */
let lastPdf: { bytes: Uint8Array; at: number } | null = null;
let shown: { bytes: Uint8Array; name: string } | null = null;

function catchPdfDownloads(): void {
  const create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (object: Blob | MediaSource): string => {
    if (object instanceof Blob && object.type === "application/pdf") {
      void object.arrayBuffer().then((buffer) => {
        lastPdf = { bytes: new Uint8Array(buffer), at: Date.now() };
      });
    }
    return create(object);
  };
  // "Open PDF" asks the local server for the issued file; here it shows the last one again.
  const open = window.open.bind(window);
  window.open = (url?: string | URL, target?: string, features?: string): Window | null => {
    if (String(url ?? "").startsWith("/api/plots/pdf")) {
      if (shown) void showIssuedPdf(shown.bytes, shown.name);
      return null;
    }
    return open(url, target, features);
  };
}

/** `?reset` in the address starts over: the sample jobs come back as built, and this browser's saves are cleared. */
function resetIfAsked(): void {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("reset")) return;
  backups.clear();
  try {
    for (const name of [STORE_KEY, REVS_KEY, BACKUPS_KEY, LIBRARY_KEY, NOTES_KEY, TOOLS_KEY]) localStorage.removeItem(name);
    // The app's own keeps (the whole set view, recent colors) start over too; the seed edition and Appearance stay.
    for (const name of Object.keys(localStorage)) if (name.startsWith("plot.") && !name.endsWith(".seed-edition") && name !== APPEARANCE_KEY) localStorage.removeItem(name);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing kept, nothing to clear.
  }
  params.delete("reset");
  const rest = params.toString();
  history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
}

/**
 * Says so on the page when a save cannot be written, instead of losing it
 * quietly: the backups used to be dropped without a word when the browser's
 * room ran out (2026-10-21). It goes away once a later save is written.
 */
const failed = new Set<"jobs" | "backups">();
/** A save answered Not saved: the app's own banner says it, with its retries, so ours steps aside. */
let appTold = false;

function showSaveTrouble(): void {
  let banner = window.document.querySelector<HTMLElement>("[data-save-trouble]");
  if (failed.size === 0 || (failed.has("jobs") && appTold)) {
    banner?.remove();
    return;
  }
  const words = failed.has("jobs")
    ? `${NO_ROOM} Your latest changes stay while this tab is open. ${MAKE_ROOM}, then make any change to save again.`
    : "This browser has no room left for backup copies of your jobs. Your jobs still save; only the backups stopped. Delete jobs you no longer need, or free up space on this computer.";
  if (!banner) {
    banner = window.document.createElement("div");
    banner.className = "load-banner";
    banner.setAttribute("role", "alert");
    banner.dataset.saveTrouble = "";
    const text = window.document.createElement("span");
    const close = window.document.createElement("button");
    close.type = "button";
    close.textContent = "OK";
    close.addEventListener("click", () => banner?.remove());
    banner.append(text, close);
    window.document.body.append(banner);
  }
  banner.querySelector("span")!.textContent = placeWords(words);
}

const NO_ROOM = "This browser has no room left to save your jobs.";
/** In a new tab: a job that isn't saved keeps him off Home, where jobs are deleted. */
const MAKE_ROOM = "Open Plot in a new tab and delete jobs you no longer need, or free up space on this computer";

function keepFailed(which: string): void {
  const jobs = which !== BACKUPS_KEY;
  failed.add(jobs ? "jobs" : "backups");
  // The save already answered Saved: the title's word turns to Not saved now.
  if (jobs) saveState.set("failed");
  showSaveTrouble();
}

function keepWritten(which: string): void {
  if (which !== BACKUPS_KEY) appTold = false;
  if (!failed.delete(which === BACKUPS_KEY ? "backups" : "jobs")) return;
  showSaveTrouble();
}

export async function installDemoApi(next: DemoOptions): Promise<void> {
  options = next;
  if (next.keyPrefix) {
    STORE_KEY = key("plots.v1");
    REVS_KEY = key("revisions.v1");
    BACKUPS_KEY = key("backups.v1");
    LIBRARY_KEY = key("typicals-library.v1");
    NOTES_KEY = key("notes-library.v1");
    TOOLS_KEY = key("tool-settings.v1");
    LAST_KEY = key("last-open.v1");
  }
  const reset = new URLSearchParams(window.location.search).has("reset");
  resetIfAsked();
  big = await openBigKeeps([STORE_KEY, BACKUPS_KEY], { fail: keepFailed, ok: keepWritten });
  if (reset) {
    big.removeItem(STORE_KEY);
    big.removeItem(BACKUPS_KEY);
    big.pruneBlobs?.(new Set());
  }
  askToKeep();
  // For walk scripts: the jobs as this tab holds them (they no longer sit in localStorage).
  // Another tab's save is down: a tab showing that job, or Home, reads it now.
  window.addEventListener("storage", (event) => { if (event.key === REVS_KEY) window.dispatchEvent(new Event(JOBS_CHANGED)); });
  (globalThis as { __plotSiteJobs?: () => Store }).__plotSiteJobs = () => load();
  // Runs before the desk's own `beforeunload`, which saves what he just did (#942).
  window.addEventListener("beforeunload", () => {
    leaving = true;
    // Stayed on the page: saves are read as usual again.
    window.setTimeout(() => {
      leaving = false;
    }, 0);
  });
  // A backup noted but not yet written goes down before the page does.
  window.addEventListener("pagehide", () => {
    leaving = true;
    writeStore(true);
    backups.flush();
  });
  // Back from the browser's own keep of the page: saves are read as usual again.
  window.addEventListener("pageshow", () => {
    leaving = false;
  });
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") writeStore();
  });
  if (!options.startAtHome) seedSession();
  catchPdfDownloads();
  mapsOnWeb.on = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url, window.location.href);
    const path = url.pathname + url.search;
    if (url.origin === window.location.origin && path.startsWith("/api/")) {
      try {
        return await handle(path, init);
      } catch (error) {
        return json(400, { error: error instanceof Error ? error.message : "Plot's server hit a problem" });
      }
    }
    return real(input, init);
  };
}
