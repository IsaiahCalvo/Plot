/**
 * Words for a job file (.plt) that will not open (docs/ui/writing-rules.md).
 *
 * Each check that reads a .plt names the part that is wrong with `damaged()`:
 * "A Layer on one Sheet is damaged." Open then adds the file name and what
 * you can do: open the latest backup (the job's `.plot-backups` folder), or
 * open an older copy when there is none. The check's own words stay in
 * the error's `detail` for agents and the `plot` command line.
 */

/** "<part> is damaged." with an optional reason: "<part> is damaged: <why>." */
export function damaged(part: string, why?: string): string {
  return `${part} is damaged${why ? `: ${why}` : ""}.`;
}

/** The plural: "The Layers are damaged." */
export function damagedAll(parts: string, why?: string): string {
  return `${parts} are damaged${why ? `: ${why}` : ""}.`;
}

/** A newer Plot wrote the file. */
export function newerFile(version: string): string {
  return `A newer Plot saved this file (file version ${version}).`;
}

/** The file is not a Plot job file at all. */
export const NOT_A_PLOT_FILE = "This is not a Plot job file.";

const DAMAGED_PART = /\b(is|are) damaged(\.|:)/;
const NEWER = /file version (\S+?)\)/;

/** True when the message came from `damaged()` or `damagedAll()`. */
export function isDamagedPart(message: string): boolean {
  return DAMAGED_PART.test(message);
}

/** The newer file version a message names, if it is one. */
export function newerVersionIn(message: string): string | null {
  return /newer Plot/.test(message) ? (NEWER.exec(message)?.[1] ?? null) : null;
}

/** What you can do when a file has a good backup: the Open button that restores it. */
export const BACKUP_ADVICE = "Open it, then choose Open the latest backup.";

/** What you can do when there is no backup to fall back on. */
export const NO_BACKUP_ADVICE = "There is no backup of it yet. Open an older copy of the file if you have one.";

/** What you can do when a newer Plot saved it. */
export const UPDATE_ADVICE = "Update Plot or refresh the page, then open it again.";

/**
 * Why a file will not open: the answer first, then which part.
 * "Plot can't open Lobby.plt. A Layer on one Sheet is damaged."
 */
export function openFailure(fileName: string, error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const version = newerVersionIn(message);
  if (version) return `Plot can't open ${fileName}. ${newerFile(version)}`;
  if (message === NOT_A_PLOT_FILE) return `Plot can't open ${fileName}. It is not a Plot job file.`;
  if (isDamagedPart(message)) return `Plot can't open ${fileName}. ${message}`;
  return `Plot can't open ${fileName}. Part of the file is damaged or missing.`;
}

/** The tip on a damaged file in the Open list: why, then what to do. */
export function openFailureTip(reason: string, hasBackup: boolean): string {
  if (newerVersionIn(reason)) return `${reason} ${UPDATE_ADVICE}`;
  return `${reason} ${hasBackup ? BACKUP_ADVICE : NO_BACKUP_ADVICE}`;
}

/** The check's own words, kept for agents when they differ from what the user sees. */
export function technicalDetail(error: unknown): string | null {
  if (!(error instanceof Error) || !error.message) return null;
  return error.message;
}
