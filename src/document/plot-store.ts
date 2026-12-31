/**
 * Safe writes for the job file (critique 5, findings 1, 2, 4 and 9).
 *
 * - Every save names the revision it was based on. A save whose base is not
 *   the file on disk is refused, never written over another window's work
 *   (Survey's rule: a stale write is refused, the newer copy wins until the
 *   person chooses).
 * - The write goes to a temporary file that is renamed over the old one, so a
 *   crash mid-save leaves the old file whole.
 * - Before a save replaces the file, the old one is kept in a hidden
 *   `.plot-backups/<name>/` folder next to it: the last few saves plus one a day.
 * - A file that will not parse is reported by name, with its newest good backup.
 */
import { createHash, randomBytes } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from "node:fs";
import path from "node:path";
import { parsePlot, serializePlot, type PlotDocument } from "./model.ts";
import type { PlotShareFacts } from "./plot-share.ts";
import { surveyIdsOf, walkIdsOf } from "./walk-record.ts";
import { PATCHING_TITLE, patchingExcelIdsOf, patchingTableOf, patchingXlsxPathFor, snapshotPatching, type PatchingCopyRow } from "./patching.ts";
import { excelHoldsEdits, workbookRows } from "./patching-sidecar.ts";
import { writeXlsxSheet } from "./xlsx.ts";
import { autoRoomsFor, planRoomsStillTrue, roomsOfEntries, withAutoLocations, type PlanRoomEntries } from "./auto-location.ts";
import { openFailure, openFailureTip, technicalDetail } from "./file-errors.ts";
import { attachmentsIn, attachmentsOut } from "./attachment-store.ts";

export const BACKUP_FOLDER = ".plot-backups";

export type Revision = { revision: string; modifiedAt: string };
export type BackupInfo = { file: string; savedAt: string };

export type SaveRefusal = "stale" | "missing" | "exists";

/** A save Plot would not make, because it would throw away someone's work. */
export class PlotSaveRefused extends Error {
  readonly code: SaveRefusal;
  readonly current: Revision | null;
  constructor(code: SaveRefusal, message: string, current: Revision | null = null) {
    super(message);
    this.code = code;
    this.current = current;
  }
}

/** A job file that will not open, with the newest backup that will. */
export class PlotDamaged extends Error {
  readonly code = "damaged";
  readonly fileName: string;
  readonly backup: BackupInfo | null;
  /** The file check's own words, for agents and the command line. */
  readonly detail: string | null;
  constructor(fileName: string, message: string, backup: BackupInfo | null, detail: string | null = null) {
    super(message);
    this.fileName = fileName;
    this.backup = backup;
    this.detail = detail;
  }
}

export function revisionOf(text: string | Buffer): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

export function readRevision(filePath: string): Revision | null {
  if (!existsSync(filePath)) {
    return null;
  }
  const bytes = readFileSync(filePath);
  return { revision: revisionOf(bytes), modifiedAt: statSync(filePath).mtime.toISOString() };
}

/**
 * Write next to the target, flush, then rename over it: the old file stays whole until the new one is.
 * `last` has the final say, right before the rename: when it throws, nothing changes.
 */
export function writeFileAtomic(filePath: string, data: string | Uint8Array, last?: () => void): void {
  mkdirSync(path.dirname(filePath), { recursive: true });
  const temp = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${randomBytes(4).toString("hex")}.tmp`);
  const fd = openSync(temp, "w");
  try {
    const bytes = typeof data === "string" ? Buffer.from(data, "utf8") : data;
    let at = 0;
    while (at < bytes.length) {
      at += writeSync(fd, bytes, at, bytes.length - at);
    }
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  try {
    last?.();
    renameSync(temp, filePath);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

export function backupFolderFor(filePath: string): string {
  return path.join(path.dirname(filePath), BACKUP_FOLDER, path.basename(filePath).replace(/\.plt$/i, ""));
}

const BACKUP_NAME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z(?:-\d+)?\.plt$/;

function stampFor(date: Date): string {
  return date.toISOString().replace(/:/g, "-").replace(".", "-");
}

function savedAtOf(file: string): string | null {
  const m = BACKUP_NAME.exec(file);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.${m[7]}Z` : null;
}

/** Backups of this job file, newest first. */
export function listBackups(filePath: string): BackupInfo[] {
  const folder = backupFolderFor(filePath);
  if (!existsSync(folder)) {
    return [];
  }
  return readdirSync(folder)
    .map((file) => ({ file, savedAt: savedAtOf(file) }))
    .filter((item): item is BackupInfo => item.savedAt !== null)
    .sort((a, b) => (a.file < b.file ? 1 : a.file > b.file ? -1 : 0));
}

export type BackupPolicy = {
  /** No new backup when the newest is younger than this. Autosave writes every few seconds. */
  minIntervalMs: number;
  /** The newest backups always kept. */
  keepRecent: number;
  /** One backup a day is kept for this many days. */
  keepDays: number;
  /** Never more than this many files in one job's backup folder. */
  maxTotal: number;
};

export const DEFAULT_BACKUP_POLICY: BackupPolicy = { minIntervalMs: 2 * 60_000, keepRecent: 10, keepDays: 14, maxTotal: 30 };

/** Delete backups past the policy: the newest few, then the newest of each day, under a cap. */
export function pruneBackups(filePath: string, policy: BackupPolicy = DEFAULT_BACKUP_POLICY, now = new Date()): string[] {
  const all = listBackups(filePath);
  const keep = new Set(all.slice(0, policy.keepRecent).map((item) => item.file));
  const days = new Set<string>();
  const oldest = now.getTime() - policy.keepDays * 86_400_000;
  for (const item of all) {
    const day = item.savedAt.slice(0, 10);
    if (!days.has(day) && Date.parse(item.savedAt) >= oldest) {
      days.add(day);
      keep.add(item.file);
    }
  }
  const kept = all.filter((item) => keep.has(item.file)).slice(0, policy.maxTotal).map((item) => item.file);
  const removed = all.map((item) => item.file).filter((file) => !kept.includes(file));
  for (const file of removed) {
    rmSync(path.join(backupFolderFor(filePath), file), { force: true });
  }
  return removed;
}

/** Keep the file about to be replaced, unless a backup was taken a moment ago. */
export function backupBeforeWrite(filePath: string, policy: BackupPolicy = DEFAULT_BACKUP_POLICY, now = new Date()): string | null {
  if (!existsSync(filePath)) {
    return null;
  }
  const newest = listBackups(filePath)[0];
  if (newest && now.getTime() - Date.parse(newest.savedAt) < policy.minIntervalMs) {
    return null;
  }
  const folder = backupFolderFor(filePath);
  mkdirSync(folder, { recursive: true });
  let file = `${stampFor(now)}.plt`;
  for (let n = 1; existsSync(path.join(folder, file)); n += 1) {
    file = `${stampFor(now)}-${n}.plt`;
  }
  copyFileSync(filePath, path.join(folder, file));
  pruneBackups(filePath, policy, now);
  return file;
}

/** The newest backup that opens, if any. */
export function latestGoodBackup(filePath: string): BackupInfo | null {
  for (const item of listBackups(filePath)) {
    try {
      parsePlot(readFileSync(path.join(backupFolderFor(filePath), item.file), "utf8"));
      return item;
    } catch {
      // Keep looking: an older copy may be whole.
    }
  }
  return null;
}

/** Why a file will not open, in words Isaiah can act on (src/document/file-errors.ts). */
export function damageReason(fileName: string, error: unknown): string {
  return openFailure(fileName, error);
}

export type SavedPlot = { path: string; revision: string; modifiedAt: string; backup: string | null; /** The job's Excel held edits the job lacks, so it was left as it was. */ patchingExcelKept?: true };

/**
 * Write the job file and its Excel sidecar. `baseRevision` is the file this
 * document was built on; when the file on disk is no longer that one the save
 * is refused. `create` refuses to replace a file that already exists.
 */
/**
 * Another file in the same folder whose name differs only by case. Windows and
 * OneDrive treat "maple street school.plt" and "Maple Street School.plt" as one
 * file, so Plot refuses the second on every system (round 7 review).
 */
export function caseTwinOf(filePath: string): string | null {
  const want = path.basename(filePath);
  let names: string[];
  try {
    names = readdirSync(path.dirname(filePath));
  } catch {
    return null;
  }
  return names.find((name) => name !== want && name.toLowerCase() === want.toLowerCase()) ?? null;
}

export function writePlot(input: {
  document: PlotDocument;
  path: string;
  baseRevision?: string | null;
  create?: boolean;
  policy?: BackupPolicy;
  now?: Date;
}): SavedPlot {
  const filePath = input.path;
  const name = path.basename(filePath);
  const stale = (now: Revision) => new PlotSaveRefused("stale", `${name} changed in another window since this one last saved.`, now);
  const current = readRevision(filePath);
  // The twin first: a Mac's disk, like Windows, finds Gym.plt when asked for gym.plt.
  const twin = input.create ? caseTwinOf(filePath) : null;
  if (twin) {
    throw new PlotSaveRefused("exists", `${twin} already exists in this job folder. Windows counts names that differ only by capitals as the same file, so pick another name.`);
  }
  if (input.create && current) {
    throw new PlotSaveRefused("exists", `${name} already exists in this job folder. Pick another name.`, current);
  }
  if (!input.create && typeof input.baseRevision === "string") {
    if (!current) {
      throw new PlotSaveRefused("missing", `${name} is no longer in the job folder. Someone moved, renamed or deleted it outside Plot.`);
    }
    if (current.revision !== input.baseRevision) throw stale(current);
  }
  // Attached PDFs go beside the job file, named in it, never copied in (attachment-store.ts).
  mkdirSync(path.dirname(filePath), { recursive: true });
  const text = serializePlot(attachmentsOut(input.document, path.dirname(filePath)));
  const backup = current ? backupBeforeWrite(filePath, input.policy, input.now) : null;
  // A big job takes a moment to write out. The command line or another Plot can save the same file in
  // that moment, so the file is looked at once more before this one lands on it.
  writeFileAtomic(filePath, text, () => {
    if (input.create || typeof input.baseRevision !== "string") return;
    const now = readRevision(filePath);
    if (now && now.revision !== input.baseRevision) throw stale(now);
  });
  const kept = writePatchingSidecar(filePath, input.document);
  return { path: filePath, revision: revisionOf(text), modifiedAt: statSync(filePath).mtime.toISOString(), backup, ...(kept ? { patchingExcelKept: true as const } : {}) };
}

/** Where Plot notes the rows it last wrote to the job's Excel, beside the job's backups. */
function patchingRecordFor(filePath: string): string {
  return path.join(backupFolderFor(filePath), "patching-excel-written.json");
}

/** The rooms read off the plans at the last write of the job's Excel, or null. */
function keptPlanRooms(filePath: string): PlanRoomEntries | null {
  try {
    const record = patchingRecordFor(filePath);
    const kept = existsSync(record) ? (JSON.parse(readFileSync(record, "utf8")) as { planRooms?: PlanRoomEntries }).planRooms : undefined;
    return kept && typeof kept === "object" ? kept : null;
  } catch {
    return null;
  }
}

/** The kept plan rooms that still hold for this document: what a save writes with no fresh reading. */
export function patchingPlanRooms(filePath: string, document: PlotDocument): Record<string, { at: string; room: string }> {
  return planRoomsStillTrue(document, keptPlanRooms(filePath));
}

/** The job's Excel rows as they print: each blank Location its room, a Zone ahead of the plan's own words. */
function sidecarTable(document: PlotDocument, plan: PlanRoomEntries): string[][] {
  return patchingTableOf(withAutoLocations(document, autoRoomsFor(document, roomsOfEntries(plan))));
}

/**
 * Jobs whose Excel a save wrote with the rooms it had kept. The reader that can open a PDF
 * (agent/patching-rooms.ts) looks at each once the command or the save is done, and writes the Excel
 * again when a Device sits somewhere the kept rooms do not cover.
 */
export const patchingWrites = new Map<string, PlotDocument>();

/**
 * Write the job's Excel unless it holds edits the job lacks (patching-sidecar.ts). True when Plot kept
 * his file: the save tells him to apply it. `plan` is a fresh reading of the rooms on the PDF plans;
 * without one the rooms kept from the last reading stand in where the Device has not moved.
 */
export function writePatchingSidecar(filePath: string, document: PlotDocument, plan?: PlanRoomEntries): boolean {
  const target = patchingXlsxPathFor(filePath);
  const rooms = plan ?? patchingPlanRooms(filePath, document);
  if (!plan) patchingWrites.set(filePath, document);
  const table = sidecarTable(document, rooms);
  const record = patchingRecordFor(filePath);
  mkdirSync(path.dirname(record), { recursive: true });
  if (holdsEdits(filePath, table, patchingTableOf(document, "typed"))) {
    // His file stays; the reading is still kept, so the next save does not read the plans again.
    if (plan) {
      let last: Record<string, unknown> = {};
      try {
        last = JSON.parse(readFileSync(record, "utf8")) as Record<string, unknown>;
      } catch {
        last = {};
      }
      if (Array.isArray(last.rows)) writeFileAtomic(record, JSON.stringify({ ...last, planRooms: rooms }));
    }
    return true;
  }
  const copies = snapshotPatching(document, autoRoomsFor(document, roomsOfEntries(rooms)));
  const nextRecord = JSON.stringify({ rows: table, ids: patchingExcelIdsOf(document, table), planRooms: rooms, copies });
  if (existsSync(target) && existsSync(record)) {
    try {
      if (readFileSync(record, "utf8") === nextRecord) return false;
    } catch {
      // Unreadable record: write fresh workbook and record below.
    }
  }
  writeFileAtomic(target, writeXlsxSheet({ sheetName: PATCHING_TITLE, rows: table }));
  // Each tag's Device too: a delete that closes the gap renumbers tags while his workbook keeps the old ones (bughunt 30).
  // The cells as written are the last copy his edits are weighed against (bughunt nov17): without them a cell Plot
  // filled (a port Land all gave, a room) read as changed in Plot too, and his first edit to it stopped Apply.
  writeFileAtomic(record, nextRecord);
  return false;
}

/** The job's Excel cells as Plot last wrote them, the base copy Apply weighs his edits against; null for an older record. */
export function patchingExcelCopies(filePath: string): PatchingCopyRow[] | null {
  try {
    const record = patchingRecordFor(filePath);
    const copies = existsSync(record) ? (JSON.parse(readFileSync(record, "utf8")) as { copies?: PatchingCopyRow[] }).copies : undefined;
    return Array.isArray(copies) ? copies : null;
  } catch {
    return null;
  }
}

/** Each tag's Device in the job's Excel as Plot last wrote it, or null for a record from before bughunt 30. */
export function patchingExcelIds(filePath: string): Record<string, string> | null {
  try {
    const record = patchingRecordFor(filePath);
    const ids = existsSync(record) ? (JSON.parse(readFileSync(record, "utf8")) as { ids?: Record<string, string> }).ids : undefined;
    return ids && typeof ids === "object" ? ids : null;
  } catch {
    return null;
  }
}

function holdsEdits(filePath: string, table: readonly (readonly string[])[], typed: readonly (readonly string[])[]): boolean {
  const target = patchingXlsxPathFor(filePath);
  if (!existsSync(target)) return false;
  const record = patchingRecordFor(filePath);
  let last: string[][] | null = null;
  try {
    last = existsSync(record) ? (JSON.parse(readFileSync(record, "utf8")) as { rows: string[][] }).rows : null;
  } catch {
    last = null;
  }
  return excelHoldsEdits(readFileSync(target), last, table, typed);
}

/**
 * After he applies the job's Excel, the workbook he applied counts as seen (bughunt 9). A row Plot could
 * not import (a tag with no Block he chose not to add) or a cell he kept as Plot had it would otherwise
 * hold the workbook forever: every save left it alone and said "Your job Excel has edits Plot lacks", and
 * Plot's own edits never reached it. The applied workbook goes to the job's backups as
 * "applied-<time> ...xlsx", so nothing in it is lost, and the next save writes it from the job. `stamp` is
 * the revision of the bytes he applied: a workbook changed in Excel since then is left alone.
 */
export function acknowledgePatchingExcel(filePath: string, stamp: string, now?: Date): boolean {
  const target = patchingXlsxPathFor(filePath);
  if (!existsSync(target)) return false;
  const bytes = readFileSync(target);
  if (revisionOf(bytes) !== stamp) return false;
  const rows = workbookRows(bytes);
  if (!rows) return false;
  const folder = backupFolderFor(filePath);
  mkdirSync(folder, { recursive: true });
  copyFileSync(target, path.join(folder, `applied-${stampFor(now ?? new Date())} ${path.basename(target)}`));
  const ids = patchingExcelIds(filePath);
  const planRooms = keptPlanRooms(filePath);
  writeFileAtomic(patchingRecordFor(filePath), JSON.stringify({ rows, ...(ids ? { ids } : {}), ...(planRooms ? { planRooms } : {}) }));
  return true;
}

/** True when the job's Excel beside this PLT holds edits the job lacks: the desk shows Apply in the toolbar. */
export function patchingExcelHoldsEdits(filePath: string, document: PlotDocument): boolean {
  return holdsEdits(filePath, sidecarTable(document, patchingPlanRooms(filePath, document)), patchingTableOf(document, "typed"));
}

/** Open a job file, or say which file is damaged and which backup opens. */
export function readPlot(filePath: string): { document: PlotDocument } & Revision {
  const bytes = readFileSync(filePath);
  try {
    const document = attachmentsIn(parsePlot(bytes.toString("utf8")), path.dirname(filePath));
    return { document, revision: revisionOf(bytes), modifiedAt: statSync(filePath).mtime.toISOString() };
  } catch (error) {
    const name = path.basename(filePath);
    throw new PlotDamaged(name, damageReason(name, error), latestGoodBackup(filePath), technicalDetail(error));
  }
}

/** What the Open list says about one job file without opening it (critique 6, leftover a). */
export type PlotListing = {
  modifiedAt: string;
  /** When the job was made (its project's createdAt), for Home's Created column; absent when the file does not open. */
  createdAt?: string;
  /** The file's size in bytes, for Home's Size column. */
  bytes: number;
  projectName: string | null;
  /** Why it will not open and what to do, in words; null when it opens. */
  damage: string | null;
  /** The newest backup that opens, when the file itself does not. */
  backup: BackupInfo | null;
  /** What Survey's job list needs (KAL-580); absent when the file does not open. */
  share?: PlotShareFacts;
};

/** A listing is only read again when the file's time or size moved. */
const listingCache = new Map<string, { key: string; listing: PlotListing }>();

/**
 * Parse each file the way Open would, so a damaged one is marked in the list
 * instead of failing after he picks it. Cached by modified time and size, so
 * a list of big jobs is read once.
 */
export function inspectPlot(filePath: string): PlotListing {
  const stat = statSync(filePath);
  const key = `${stat.mtimeMs}:${stat.size}`;
  const cached = listingCache.get(filePath);
  if (cached?.key === key) {
    return cached.listing;
  }
  let listing: PlotListing;
  try {
    const text = readFileSync(filePath, "utf8");
    const document = parsePlot(text);
    const share: PlotShareFacts = {
      projectId: document.project.id,
      suite: document.project.suite ?? null,
      sheets: document.sections.reduce((count, section) => count + section.sheets.length, 0),
      devices: document.devices.length,
      revision: revisionOf(text),
      ...walkIdsOf(document),
      ...surveyIdsOf(document),
    };
    listing = { modifiedAt: stat.mtime.toISOString(), ...(document.project.createdAt ? { createdAt: document.project.createdAt } : {}), bytes: stat.size, projectName: document.project.name, damage: null, backup: null, share };
  } catch (error) {
    const name = path.basename(filePath);
    const backup = latestGoodBackup(filePath);
    listing = { modifiedAt: stat.mtime.toISOString(), bytes: stat.size, projectName: null, damage: openFailureTip(damageReason(name, error), backup !== null), backup };
  }
  listingCache.set(filePath, { key, listing });
  return listing;
}

/**
 * Put a backup back as the job file. The damaged file is not thrown away: it
 * is kept in the backup folder as `damaged-<time>.plt`.
 */
export function restoreBackup(input: { path: string; backup: string; now?: Date }): { document: PlotDocument } & Revision {
  const filePath = input.path;
  const file = path.basename(input.backup);
  if (file !== input.backup || savedAtOf(file) === null) {
    throw new Error("That is not one of this job's backups");
  }
  const source = path.join(backupFolderFor(filePath), file);
  const text = readFileSync(source, "utf8");
  const document = parsePlot(text);
  if (existsSync(filePath)) {
    copyFileSync(filePath, path.join(backupFolderFor(filePath), `damaged-${stampFor(input.now ?? new Date())}.plt`));
  }
  writeFileAtomic(filePath, text);
  writePatchingSidecar(filePath, document);
  return { document, revision: revisionOf(text), modifiedAt: statSync(filePath).mtime.toISOString() };
}

/**
 * Rename the job's Excel to match the new file name. A workbook already under the new name (left
 * from an older job of that name) goes to the backups, not the bin. When Excel holds the old file
 * open (Windows refuses the rename), it is copied and the old one stays.
 */
function carryPatchingSidecar(from: string, to: string, caseOnly: boolean, now?: Date): void {
  const oldSidecar = patchingXlsxPathFor(from);
  const newSidecar = patchingXlsxPathFor(to);
  if (!existsSync(oldSidecar)) return;
  if (caseOnly) {
    renameSync(oldSidecar, `${oldSidecar}.renaming`);
    renameSync(`${oldSidecar}.renaming`, newSidecar);
    return;
  }
  if (existsSync(newSidecar)) {
    const folder = backupFolderFor(to);
    mkdirSync(folder, { recursive: true });
    renameSync(newSidecar, path.join(folder, `replaced-${stampFor(now ?? new Date())} ${path.basename(newSidecar)}`));
  }
  try {
    renameSync(oldSidecar, newSidecar);
  } catch {
    copyFileSync(oldSidecar, newSidecar);
  }
}

/**
 * Save the document under a new file name in the same job folder: the new file
 * is written whole before the old one goes; the backups and the job's Excel
 * move with it. Refused when the name is taken or the old file changed.
 */
export function renamePlot(input: {
  document: PlotDocument;
  from: string;
  to: string;
  baseRevision?: string | null;
  policy?: BackupPolicy;
  now?: Date;
}): SavedPlot {
  const { from, to } = input;
  if (path.resolve(from) === path.resolve(to)) {
    return writePlot({ document: input.document, path: from, baseRevision: input.baseRevision, policy: input.policy, now: input.now });
  }
  const caseOnly = path.resolve(from).toLowerCase() === path.resolve(to).toLowerCase();
  const current = readRevision(from);
  if (typeof input.baseRevision === "string") {
    if (!current) {
      throw new PlotSaveRefused("missing", `${path.basename(from)} is no longer in the job folder. Someone moved, renamed or deleted it outside Plot.`);
    }
    if (current.revision !== input.baseRevision) {
      throw new PlotSaveRefused("stale", `${path.basename(from)} changed in another window since this one last saved.`, current);
    }
  }
  // The twin first: a Mac's disk, like Windows, finds Gym.plt when asked for gym.plt.
  const twin = caseOnly ? null : caseTwinOf(to);
  if (twin && path.resolve(path.dirname(to), twin).toLowerCase() !== path.resolve(from).toLowerCase()) {
    throw new PlotSaveRefused("exists", `${twin} already exists in this job folder. Windows counts names that differ only by capitals as the same file, so pick another name.`);
  }
  if (!caseOnly && existsSync(to)) {
    throw new PlotSaveRefused("exists", `${path.basename(to)} already exists in this job folder. Pick another name.`, readRevision(to));
  }
  if (current) {
    backupBeforeWrite(from, { ...(input.policy ?? DEFAULT_BACKUP_POLICY), minIntervalMs: 0 }, input.now);
  }
  const oldBackups = backupFolderFor(from);
  const newBackups = backupFolderFor(to);
  if (existsSync(oldBackups) && (caseOnly || !existsSync(newBackups))) {
    renameSync(oldBackups, `${oldBackups}.moving`);
    renameSync(`${oldBackups}.moving`, newBackups);
  } else if (!caseOnly && existsSync(patchingRecordFor(from))) {
    // The new name already has a backups folder (an older job of that name), so the old one stays put. The note of
    // what Plot last wrote to the job's Excel still goes along: without it the save below took his workbook as
    // Plot's own and wrote over edits he had not applied (decisions audit 6).
    mkdirSync(newBackups, { recursive: true });
    copyFileSync(patchingRecordFor(from), patchingRecordFor(to));
  }
  if (caseOnly && current) {
    renameSync(from, `${from}.renaming`);
    renameSync(`${from}.renaming`, to);
  } else if (current) {
    // Move the file first, in one step, then write the new name into it: at no
    // moment are both names on disk (a reader saw both, and an undo racing a
    // redo could leave the pair behind).
    renameSync(from, to);
  }
  // The job's Excel moves with the file before the save, so the save's keep rule sees his workbook
  // under its new name: edits he has not applied stay (bughunt 8, left item 4). Never deleted.
  carryPatchingSidecar(from, to, caseOnly, input.now);
  const saved = writePlot({ document: input.document, path: to, policy: input.policy, now: input.now });
  if (!caseOnly) {
    rmSync(from, { force: true });
  }
  return saved;
}
