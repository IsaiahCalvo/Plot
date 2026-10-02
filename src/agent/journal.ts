import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { PlotDocument } from "../document/model.ts";
import { parsePlot } from "../document/model.ts";
import { writeFileAtomic } from "../document/plot-store.ts";

/**
 * Undo and redo for steps taken from the command line. The desk keeps its
 * history in memory; a command runs once and exits, so its steps are kept
 * beside the PLT in `.plot-history/<file>.json`, one whole document per step
 * (the same model as the desk's history: `docs/research/survey-draw-and-scroll.md`
 * §9). Each step remembers the file revision it wrote, so an undo never
 * throws away an edit the desk saved in between.
 */

export const JOURNAL_FOLDER = ".plot-history";
export const JOURNAL_LIMIT = 20;

export type JournalStep = {
  readonly label: string;
  readonly at: string;
  /** The document to put back: before the step (undo) or after it (redo). */
  readonly document: PlotDocument;
  /** The file revision this step left on disk. */
  readonly revision: string;
};

export type Journal = { readonly kind: "plot-agent-history"; readonly version: 1; past: JournalStep[]; future: JournalStep[] };

export function journalPathFor(plotPath: string): string {
  return path.join(path.dirname(plotPath), JOURNAL_FOLDER, `${path.basename(plotPath)}.json`);
}

function revive(step: { label: string; at: string; document: unknown; revision: string }): JournalStep {
  return { ...step, document: parsePlot(JSON.stringify(step.document)) };
}

export function readJournal(plotPath: string): Journal {
  const file = journalPathFor(plotPath);
  if (!existsSync(file)) return { kind: "plot-agent-history", version: 1, past: [], future: [] };
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as Journal;
    return { kind: "plot-agent-history", version: 1, past: raw.past.map(revive), future: raw.future.map(revive) };
  } catch {
    // A damaged journal loses the undo steps, never the job.
    return { kind: "plot-agent-history", version: 1, past: [], future: [] };
  }
}

/** The last step's name and the revision it left, kept small so the desk can ask for it often. */
export type LastStep = { readonly revision: string; readonly label: string; readonly at: string };

function lastPathFor(plotPath: string): string {
  return journalPathFor(plotPath).replace(/\.json$/, ".last.json");
}

export function writeJournal(plotPath: string, journal: Journal, last?: LastStep): void {
  const file = journalPathFor(plotPath);
  mkdirSync(path.dirname(file), { recursive: true });
  while (journal.past.length > JOURNAL_LIMIT) journal.past.shift();
  while (journal.future.length > JOURNAL_LIMIT) journal.future.pop();
  writeFileAtomic(file, JSON.stringify(journal));
  if (last) writeFileAtomic(lastPathFor(plotPath), JSON.stringify(last));
}

/** What the command line last did to this file, when the file is still as it left it. */
export function lastStepFor(plotPath: string, revision: string): LastStep | null {
  try {
    const last = JSON.parse(readFileSync(lastPathFor(plotPath), "utf8")) as LastStep;
    return last.revision === revision ? last : null;
  } catch {
    return null;
  }
}

/** A new step: the document before it, the revision after it. Redo is gone, as in the desk. */
export function recordStep(plotPath: string, step: JournalStep): void {
  const journal = readJournal(plotPath);
  journal.past.push(step);
  journal.future = [];
  writeJournal(plotPath, journal, { revision: step.revision, label: step.label, at: step.at });
}

export function journalTimeline(plotPath: string): { undo: string[]; redo: string[] } {
  const journal = readJournal(plotPath);
  return { undo: journal.past.map((step) => step.label).reverse(), redo: journal.future.map((step) => step.label) };
}
