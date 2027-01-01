import { annotateInProgress, resetAnnotate } from "./annotate-state.ts";
import { finishAnnotate } from "./annotate-bind.ts";
import { liveAnnotate, repaintAnnotate } from "./dimension-ui.ts";
import { undoMeasurePoint } from "./measure-ui.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * Keys while Dimension or Measure runs, taken before the app's own handlers:
 * Esc throws away what is half done (a second Esc leaves the command, as
 * everywhere else), Enter finishes, Backspace takes back the last Measure point.
 */

let installed = false;

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
}

export function installAnnotateKeys(): void {
  if (installed || typeof window === "undefined") {
    return;
  }
  installed = true;
  window.addEventListener(
    "keydown",
    (event) => {
      const l = liveAnnotate();
      if (!l || typing(event.target) || event.ctrlKey || event.metaKey || event.altKey || pressesButton(event)) {
        return;
      }
      if (event.key === "Escape" && annotateInProgress()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        resetAnnotate(l.sheet.id);
        repaintAnnotate();
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopImmediatePropagation();
        finishAnnotate();
        return;
      }
      if ((event.key === "Backspace" || event.key === "Delete") && l.tool === "measure" && undoMeasurePoint()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        repaintAnnotate();
      }
    },
    true,
  );
}
