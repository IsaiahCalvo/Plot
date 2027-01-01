import { activityOf, mergeActivity, type ActivityEvent } from "../document/activity.ts";
import type { HistoryStep } from "../document/history.ts";
import type { PlotDocument } from "../document/model.ts";
import { suiteState } from "../suite/suite-account.ts";
import { markWord } from "./markups-panel.ts";

/**
 * The lines this visit added to the open job's History. They sit beside the
 * document, not in it, so Undo (which puts an older document back) never takes
 * one away; each save writes them into the job.
 */
let mine: readonly ActivityEvent[] = [];

/** Another job is on the desk: its lines are the ones in its file. */
export function startActivity(): void {
  mine = [];
}

export function noteActivity(step: HistoryStep, sheetId: string | null): void {
  mine = [...mine, activityOf({ ...step, by: suiteState().name ?? null, at: Date.now(), sheetId, id: crypto.randomUUID(), wordOf: markWord })];
}

/** Every line, oldest first: the file's and this visit's. */
export function activityLines(document: PlotDocument): readonly ActivityEvent[] {
  return mergeActivity(document.activity ?? [], mine);
}

export function withActivity(document: PlotDocument): PlotDocument {
  const activity = activityLines(document);
  return activity === (document.activity ?? activity) && (document.activity || activity.length === 0) ? document : { ...document, activity };
}
