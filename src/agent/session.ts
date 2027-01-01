import { mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { applyAction, applyActionsHoldingAll, applyActionsHoldingSchedules, parsePlot, PlotDocumentError, serializePlot, type PlotAction, type PlotDocument } from "../document/model.ts";
import { newProjectDocument } from "../document/new-project.ts";
import { isNightly } from "../document/nightly.ts";
import { NO_COMPANY } from "../document/template.ts";
import { historyLabel, nameTheStep } from "../document/history.ts";
import { assertSafeRelativeName, plotFileName, resolveUnderRoot } from "../document/jobs-root.ts";
import { listPlotsInJobFolder } from "../document/files.ts";
import { readPlot, readRevision, writePlot } from "../document/plot-store.ts";
import { speakerWireSteps } from "../document/paging-wire-step.ts";
import { masterStationFollowSteps } from "../document/master-station-cable.ts";
import { stationDataCableSteps } from "../document/station-data-cable.ts";
import { ampLineSteps } from "../document/paging-amp-lines.ts";
import { routesLost } from "../document/backbone-route-check.ts";
import { putOffPlan } from "../document/off-plan.ts";
import { keepStep, readJournal, recordStep, stepDocument, writeJournal } from "./journal.ts";
import { changesBetween, type Changes } from "./changes.ts";

/**
 * The command layer's one write path. A job is opened from the jobs root,
 * each action goes through `applyAction` (the same door every desk edit goes
 * through, `src/main.ts` applyTracked), the step is named the way the desk's
 * History names it, and the file is written with the revision it was read
 * at, so a save the desk made in between is never written over.
 */

export class AgentError extends Error {
  readonly name = "AgentError";
}

export type OpenJob = { root: string; path: string; relative: string; document: PlotDocument; revision: string };

/** "Job/Job.plt", a job folder holding one PLT, or an absolute path inside the jobs root. */
export function resolveJob(root: string, ref: string): string {
  const trimmed = ref.trim();
  if (!trimmed) throw new AgentError("Name a job: a job folder, or Folder/File.plt");
  const target = resolveUnderRoot(root, trimmed);
  if (trimmed.toLowerCase().endsWith(".plt")) return target;
  let plots: string[];
  try {
    if (!statSync(target).isDirectory()) throw new Error("not a folder");
    plots = listPlotsInJobFolder({ folder: target });
  } catch {
    const folders = readdirSync(root, { withFileTypes: true }).filter((entry) => !entry.name.startsWith(".") && !entry.isFile()).map((entry) => entry.name);
    throw new AgentError(`There is no job folder "${trimmed}". The jobs root has: ${folders.join(", ") || "nothing yet"}.`);
  }
  if (plots.length === 1) return plots[0]!;
  if (plots.length === 0) throw new AgentError(`${trimmed} has no PLT yet. Make one with: plot job new "${trimmed}" --name "Project name"`);
  throw new AgentError(`${trimmed} holds ${plots.length} PLTs. Name one: ${plots.map((p) => path.relative(root, p)).join(", ")}`);
}

/**
 * Jobs this process has read, by file, with the file's time and size: one command opens its job three or four times
 * (device add read a 6 MB job four times, 15 of its 40 s; blind test 6 job 03). A file whose time or size moved is read
 * again. Documents are never changed in place, so one parse serves every read.
 */
const opened = new Map<string, { readonly stamp: string; readonly document: PlotDocument; readonly revision: string }>();

function stampOf(file: string): string | null {
  try {
    const stat = statSync(file);
    return `${stat.mtimeMs}|${stat.size}`;
  } catch {
    return null;
  }
}

export function openJob(root: string, ref: string): OpenJob {
  const file = resolveJob(root, ref);
  const stamp = stampOf(file);
  const kept = stamp ? opened.get(file) : undefined;
  if (kept && kept.stamp === stamp) return { root, path: file, relative: path.relative(root, file), document: kept.document, revision: kept.revision };
  const read = readPlot(file);
  if (stamp) opened.set(file, { stamp, document: read.document, revision: read.revision });
  return { root, path: file, relative: path.relative(root, file), document: read.document, revision: read.revision };
}

/**
 * Whose firm a new job's title block names. Main Plot is for any company, so a job starts with none (issue 851),
 * as the desk's Blank document does; Eastern DataComm's comes with the Plot Nightly or when asked for by name.
 */
export type NewJobCompany = "edc" | "none";

export function newJob(root: string, input: { folder: string; name: string; now?: Date; systemsDescription?: string; jobNumber?: string; company?: NewJobCompany }): OpenJob {
  const folder = assertSafeRelativeName(input.folder, "Job folder");
  const company = input.company ?? (isNightly() ? "edc" : "none");
  let document: PlotDocument;
  try {
    // The desk's New Project, word for word: front Sheets, B01, default Typicals.
    document = newProjectDocument({ name: input.name, now: input.now, systemsDescription: input.systemsDescription, jobNumber: input.jobNumber, ...(company === "none" ? { company: NO_COMPANY } : {}) });
  } catch (error) {
    throw new AgentError(error instanceof Error ? error.message : "That project name will not work");
  }
  const file = resolveUnderRoot(root, path.join(folder, plotFileName(document.project.name)));
  mkdirSync(path.dirname(file), { recursive: true });
  const saved = writePlot({ document, path: file, create: true });
  return { root, path: file, relative: path.relative(root, file), document, revision: saved.revision };
}

export type StepResult = {
  readonly job: string;
  readonly label: string;
  readonly changed: boolean;
  readonly revision: string;
  readonly changes: Changes;
  readonly dryRun?: boolean;
  /** The job's Excel holds edits the job lacks, so the save left it as it was (plot-store writePatchingSidecar). */
  readonly excel?: string;
  /** What the step changed that he may not have meant: a backbone that lost its drawn route (backbone-route-check.ts), a Device put off its plan (off-plan.ts). */
  readonly warnings?: readonly string[];
};

export const EXCEL_KEPT = "Your job Excel has edits Plot lacks, so Plot left it as it is. To take them, apply the job's Excel in the Patching Schedule, or run plot patching apply <job>.";

/** An action, or a function that reads the document so far (a Device the step before made) and gives the next actions. */
export type Step = PlotAction | ((document: PlotDocument) => readonly PlotAction[]);

/** Apply actions in order as one undo step, then save. Nothing is written when any action fails. */
export function applySteps(job: OpenJob, steps: readonly Step[], options: { label?: string; dryRun?: boolean; now?: Date; holdPages?: boolean } = {}): StepResult & { document: PlotDocument } {
  if (steps.length === 0) throw new AgentError("Give at least one action");
  const before = job.document;
  let next = before;
  const names: string[] = [];
  const actions: PlotAction[] = [];
  let apply = (current: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document: current, action, now: options.now });
  const run = (action: PlotAction, index: number): void => {
    actions.push(action);
    try {
      const after = apply(next, action);
      const plain = historyLabel(action);
      if (plain) names.push(nameTheStep(plain, action, next, after));
      next = after;
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      const which = steps.length > 1 || index > 0 ? ` (action ${index + 1}, ${action.type})` : "";
      throw new AgentError(`Plot did not make that change${which}: ${why}`);
    }
  };
  const all = (): PlotDocument => {
    for (const step of steps) {
      if (typeof step === "function") step(next).forEach((action) => run(action, actions.length));
      else run(step, actions.length);
    }
    // A zone whose line fails Bogen's loss chart steps up its speaker wire in the same undo step (paging-wire-step.ts).
    // An amplifier listing more zones than its V18 draws gets the four-output V18 when they fit (paging-amp-lines.ts).
    if (next !== before) for (const action of ampLineSteps(next)) next = apply(next, action);
    if (next !== before) for (const action of speakerWireSteps(next)) next = apply(next, action);
    // A master station follows its door station between CAT 6 and CAT 6A (master-station-cable.ts).
    if (next !== before) for (const action of masterStationFollowSteps(before, next)) next = apply(next, action);
    // An intercom station rides the cable the job's cameras ride (station-data-cable.ts).
    if (next !== before) for (const action of stationDataCableSteps(before, next)) next = apply(next, action);
    return next;
  };
  if (steps.length > 1 || typeof steps[0] === "function") {
    // Many actions: the schedule pages are laid out once, at the end (Watchung, gap S29-12).
    next = (options.holdPages ? applyActionsHoldingAll : applyActionsHoldingSchedules)(before, (held) => {
      apply = (current, action) => held(current, action, options.now);
      return all();
    });
  } else all();
  const label = options.label ?? (names.length === 1 ? names[0]! : names.length ? `${names[0]}, then ${names.length - 1} more ${names.length === 2 ? "edit" : "edits"}` : actions[0]!.type);
  const changes = changesBetween(before, next);
  // A step that leaves the saved file as it was (a north arrow turned to where it points) saves no empty undo step (CLI-E2E-2).
  const changed = next !== before && savedForm(next) !== savedForm(before);
  const lost = changed ? [...routesLost(before, next), ...putOffPlan(before, next)] : [];
  const warned = lost.length ? { warnings: lost } : {};
  if (!changed || options.dryRun) {
    return { job: job.relative, label, changed, revision: job.revision, changes, document: next, ...warned, ...(options.dryRun ? { dryRun: true } : {}) };
  }
  // Saved as the file reads back, so an undo that writes the step before gives the very bytes, and the revision, that step saved (bughunt 5).
  const stored = parsePlot(serializePlot(next));
  const saved = writePlot({ document: stored, path: job.path, baseRevision: job.revision });
  recordStep(job.path, { label, at: new Date().toISOString(), document: before, revision: saved.revision });
  job.document = stored;
  job.revision = saved.revision;
  return { job: job.relative, label, changed, revision: saved.revision, changes, document: next, ...warned, ...(saved.patchingExcelKept ? { excel: EXCEL_KEPT } : {}) };
}

/** The file's contents with its last-edited time left out: what a step really changed. */
function savedForm(document: PlotDocument): string {
  return serializePlot({ ...document, project: { ...document.project, updatedAt: "" } });
}

function stale(job: OpenJob, revision: string): void {
  if (job.revision !== revision) {
    throw new AgentError(`${path.basename(job.path)} changed outside this command line since that step (the desk saved it). Undo it in the desk with Ctrl+Z instead.`);
  }
}

/** Take back the last command-line step. */
export function undoStep(job: OpenJob, options: { dryRun?: boolean } = {}): StepResult {
  const journal = readJournal(job.path);
  const step = journal.past.at(-1);
  if (!step) throw new AgentError("There is nothing to undo from the command line");
  stale(job, step.revision);
  const document = stepDocument(job.path, step);
  if (options.dryRun) return { job: job.relative, label: `Undo ${step.label}`, changed: true, revision: job.revision, changes: changesBetween(job.document, document), dryRun: true };
  const saved = writePlot({ document, path: job.path, baseRevision: job.revision });
  journal.past.pop();
  const at = new Date().toISOString();
  journal.future.unshift(keepStep(job.path, { label: step.label, at, document: job.document, revision: saved.revision }));
  writeJournal(job.path, journal, { revision: saved.revision, label: `Undo ${step.label}`, at });
  const changes = changesBetween(job.document, document);
  job.document = document;
  job.revision = saved.revision;
  return { job: job.relative, label: `Undo ${step.label}`, changed: true, revision: saved.revision, changes };
}

/** Put back the last step undone. */
export function redoStep(job: OpenJob, options: { dryRun?: boolean } = {}): StepResult {
  const journal = readJournal(job.path);
  const step = journal.future[0];
  if (!step) throw new AgentError("There is nothing to redo");
  stale(job, step.revision);
  const document = stepDocument(job.path, step);
  if (options.dryRun) return { job: job.relative, label: `Redo ${step.label}`, changed: true, revision: job.revision, changes: changesBetween(job.document, document), dryRun: true };
  const saved = writePlot({ document, path: job.path, baseRevision: job.revision });
  journal.future.shift();
  const at = new Date().toISOString();
  journal.past.push(keepStep(job.path, { label: step.label, at, document: job.document, revision: saved.revision }));
  writeJournal(job.path, journal, { revision: saved.revision, label: `Redo ${step.label}`, at });
  const changes = changesBetween(job.document, document);
  job.document = document;
  job.revision = saved.revision;
  return { job: job.relative, label: `Redo ${step.label}`, changed: true, revision: saved.revision, changes };
}

export function currentRevision(job: OpenJob): string | null {
  return readRevision(job.path)?.revision ?? null;
}

export { PlotDocumentError };
