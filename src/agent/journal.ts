import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import type { PlotDocument } from "../document/model.ts";
import { parsePlot } from "../document/model.ts";
import { writeFileAtomic } from "../document/plot-store.ts";

/**
 * Undo and redo for steps taken from the command line. The desk keeps its
 * history in memory; a command runs once and exits, so its steps are kept
 * beside the PLT in `.plot-history/`, one whole document per step (the same
 * model as the desk's history: `docs/research/survey-draw-and-scroll.md` §9).
 * Each step remembers the file revision it wrote, so an undo never throws away
 * an edit the desk saved in between.
 *
 * Kept lean (Saddle River, Kent Place, Hillsdale: the old single-file journal
 * held 20 whole jobs with their plan PDFs, grew past 500 MB and every write
 * failed "Invalid string length"):
 * - `<file>.json` is a small list of the steps, read on every command;
 * - `<file>.steps/<id>.json` holds one step's document, read only to undo or redo it;
 * - `<file>.blobs/<sha256>` holds each plan or picture once, however many
 *   steps and Sheets use it; a step names it as `plot-blob:<sha256>`.
 */

export const JOURNAL_FOLDER = ".plot-history";
export const JOURNAL_LIMIT = 20;
/** Underlay and picture bytes this long or longer go to the blob folder. */
const BLOB_MIN = 1024;
const BLOB_REF = "plot-blob:";
/** A step list this big is an old single-file journal, which is dropped unread. */
const INDEX_MAX_BYTES = 4 * 1024 * 1024;

export type JournalStep = {
  readonly label: string;
  readonly at: string;
  /** The file revision this step left on disk. */
  readonly revision: string;
  /** The step's document file in the steps folder. */
  readonly file: string;
  /** The blobs that document names. */
  readonly blobs: readonly string[];
};

export type Journal = { readonly kind: "plot-agent-history"; readonly version: 2; past: JournalStep[]; future: JournalStep[] };

export function journalPathFor(plotPath: string): string {
  return path.join(path.dirname(plotPath), JOURNAL_FOLDER, `${path.basename(plotPath)}.json`);
}

function stepsFolderFor(plotPath: string): string {
  return journalPathFor(plotPath).replace(/\.json$/, ".steps");
}

function blobsFolderFor(plotPath: string): string {
  return journalPathFor(plotPath).replace(/\.json$/, ".blobs");
}

function lastPathFor(plotPath: string): string {
  return journalPathFor(plotPath).replace(/\.json$/, ".last.json");
}

/** Every file the command-line history keeps for this PLT (a rename starts it again). */
export function journalFilesFor(plotPath: string): string[] {
  return [journalPathFor(plotPath), lastPathFor(plotPath), stepsFolderFor(plotPath), blobsFolderFor(plotPath)];
}

export function clearJournal(plotPath: string): void {
  for (const file of journalFilesFor(plotPath)) rmSync(file, { recursive: true, force: true });
}

function emptyJournal(): Journal {
  return { kind: "plot-agent-history", version: 2, past: [], future: [] };
}

function isStep(value: unknown): value is JournalStep {
  const step = value as JournalStep;
  return (
    typeof step === "object" &&
    step !== null &&
    typeof step.label === "string" &&
    typeof step.at === "string" &&
    typeof step.revision === "string" &&
    typeof step.file === "string" &&
    Array.isArray(step.blobs)
  );
}

export function readJournal(plotPath: string): Journal {
  const file = journalPathFor(plotPath);
  try {
    if (!existsSync(file) || statSync(file).size > INDEX_MAX_BYTES) return emptyJournal();
    const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<Journal>;
    // An old single-file journal (version 1) loses its undo steps: it held whole jobs and was the bloat.
    if (raw.version !== 2 || !Array.isArray(raw.past) || !Array.isArray(raw.future)) return emptyJournal();
    return { kind: "plot-agent-history", version: 2, past: raw.past.filter(isStep), future: raw.future.filter(isStep) };
  } catch {
    // A damaged journal loses the undo steps, never the job.
    return emptyJournal();
  }
}

/** Store a document as a step: big bytes go to the blob folder once, the rest to its own step file. */
export function keepStep(plotPath: string, input: { label: string; at: string; revision: string; document: PlotDocument }): JournalStep {
  const blobs = blobsFolderFor(plotPath);
  const used = new Set<string>();
  const text = JSON.stringify(input.document, (key, value: unknown) => {
    if (key !== "bytesBase64" || typeof value !== "string" || value.length < BLOB_MIN) return value;
    const hash = createHash("sha256").update(value).digest("hex");
    if (!used.has(hash)) {
      used.add(hash);
      const blob = path.join(blobs, hash);
      if (!existsSync(blob)) {
        mkdirSync(blobs, { recursive: true });
        writeFileAtomic(blob, value);
      }
    }
    return `${BLOB_REF}${hash}`;
  });
  const steps = stepsFolderFor(plotPath);
  mkdirSync(steps, { recursive: true });
  const file = `${randomUUID()}.json`;
  writeFileAtomic(path.join(steps, file), text);
  return { label: input.label, at: input.at, revision: input.revision, file, blobs: [...used] };
}

/** The document a step put back, its plans read back from the blob folder. */
export function stepDocument(plotPath: string, step: JournalStep): PlotDocument {
  const blobs = blobsFolderFor(plotPath);
  let text: string;
  try {
    text = readFileSync(path.join(stepsFolderFor(plotPath), path.basename(step.file)), "utf8");
  } catch {
    throw new Error(`The command-line history lost the step "${step.label}"`);
  }
  const cache = new Map<string, string>();
  const restored = text.replace(/"plot-blob:([0-9a-f]{64})"/g, (_match, hash: string) => {
    let bytes = cache.get(hash);
    if (bytes === undefined) {
      try {
        bytes = JSON.stringify(readFileSync(path.join(blobs, hash), "utf8"));
      } catch {
        throw new Error(`The command-line history lost a plan file the step "${step.label}" needs`);
      }
      cache.set(hash, bytes);
    }
    return bytes;
  });
  return parsePlot(restored);
}

/** What the command line last did to this file, when the file is still as it left it. */
export type LastStep = { readonly revision: string; readonly label: string; readonly at: string };

/** Save the step list, then drop step files and blobs no kept step names. */
export function writeJournal(plotPath: string, journal: Journal, last?: LastStep): void {
  const file = journalPathFor(plotPath);
  mkdirSync(path.dirname(file), { recursive: true });
  while (journal.past.length > JOURNAL_LIMIT) journal.past.shift();
  while (journal.future.length > JOURNAL_LIMIT) journal.future.pop();
  writeFileAtomic(file, JSON.stringify(journal));
  if (last) writeFileAtomic(lastPathFor(plotPath), JSON.stringify(last));
  const kept = [...journal.past, ...journal.future];
  sweep(stepsFolderFor(plotPath), new Set(kept.map((step) => path.basename(step.file))));
  sweep(blobsFolderFor(plotPath), new Set(kept.flatMap((step) => step.blobs)));
}

function sweep(folder: string, keep: ReadonlySet<string>): void {
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return;
  }
  // writeFileAtomic's own temp files are left alone; a crash leaves at most one.
  for (const name of names) if (!keep.has(name) && !name.includes(".tmp")) rmSync(path.join(folder, name), { force: true });
}

export function lastStepFor(plotPath: string, revision: string): LastStep | null {
  try {
    const last = JSON.parse(readFileSync(lastPathFor(plotPath), "utf8")) as LastStep;
    return last.revision === revision ? last : null;
  } catch {
    return null;
  }
}

/** A new step: the document before it, the revision after it. Redo is gone, as in the desk. */
export function recordStep(plotPath: string, input: { label: string; at: string; revision: string; document: PlotDocument }): void {
  const journal = readJournal(plotPath);
  journal.past.push(keepStep(plotPath, input));
  journal.future = [];
  writeJournal(plotPath, journal, { revision: input.revision, label: input.label, at: input.at });
}

export function journalTimeline(plotPath: string): { undo: string[]; redo: string[] } {
  const journal = readJournal(plotPath);
  return { undo: journal.past.map((step) => step.label).reverse(), redo: journal.future.map((step) => step.label) };
}
