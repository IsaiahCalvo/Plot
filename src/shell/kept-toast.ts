import type { PlotDocument } from "../document/model.ts";
import { keptWords } from "../document/generated-keep.ts";
import { historyFacts, showStatus } from "./contracts.ts";

/**
 * The desk's toast for a page Plot kept (generated-keep.ts): every step goes
 * through the one history, so one watcher says it for every edit, from the
 * plan, a card, the grid or the command bar, and again on Redo. It speaks
 * after the edit's own status, so "IDF 3 is gone. G06 had your notes, so
 * Plot kept it as a plain Sheet." is what stays on screen.
 */

let watching = false;
let seen: PlotDocument | null = null;

/** The words for a history change, or null: only a step forward (a new step or Redo) from what was on screen. */
export function keptStepWords(was: PlotDocument | null, previous: PlotDocument | null, current: PlotDocument | null): string | null {
  if (!was || !current || current === was || previous !== was) return null;
  return keptWords(was, current);
}

export function watchKeptSheets(): void {
  if (watching) return;
  const facts = historyFacts.peek();
  if (!facts) return;
  watching = true;
  facts.onChange(() => {
    const timeline = historyFacts.peek()?.timeline() ?? [];
    const at = timeline.findIndex((entry) => entry.offset === 0);
    const current = at >= 0 ? timeline[at]!.document : null;
    const previous = at > 0 ? timeline[at - 1]!.document : null;
    const words = keptStepWords(seen, previous, current);
    seen = current;
    if (words && current) sayAfterTheStep(words, current);
  });
}

/**
 * Some edits set their own toast after an await (a Device delete says
 * "Deleted ACP-1-02" once it saves), so the words go up after the step and
 * again while the toast says something else, for a moment.
 */
function sayAfterTheStep(words: string, step: PlotDocument): void {
  for (const ms of [0, 300, 900, 1800]) {
    window.setTimeout(() => {
      // Not once he has moved on (another step, or Undo).
      if (seen !== step) return;
      const shown = document.querySelector(".toast")?.textContent ?? "";
      if (!shown.includes(words)) showStatus.peek()?.(words);
    }, ms);
  }
}
