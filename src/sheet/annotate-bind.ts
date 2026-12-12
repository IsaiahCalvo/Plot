import { viewportBoxInches } from "../document/sheet.ts";
import { chromeState } from "../shell/chrome-state.ts";
import { armTool } from "../shell/contracts.ts";
import { annotate, annotateModes, resetAnnotate } from "./annotate-state.ts";
import { parseTypedLength } from "./canvas-feedback.ts";
import { decimalFractions } from "../document/dimension-format.ts";
import { draftDimension } from "./dimension-draft.ts";
import { sheetScale } from "./dimension-svg.ts";
import { commitDimension, liveAnnotate, repaintAnnotate, sendAnnotate } from "./dimension-ui.ts";
import { finishMeasure, keepMeasureAction } from "./measure-ui.ts";

/** Done, Enter or Space: keep what is placed, close what is running, then go back to Select. */
export function finishAnnotate(): void {
  const l = liveAnnotate();
  if (!l) {
    return;
  }
  if (l.tool === "measure") {
    if (finishMeasure()) {
      repaintAnnotate();
      return;
    }
    resetAnnotate(l.sheet.id);
    armTool.peek()?.("select");
    return;
  }
  if (annotate.step === "place" && !annotate.chainLine) {
    const geom = draftDimension(annotate.cursor);
    if (geom) {
      const leaves = chromeState().drawRepeat === "once" && annotateModes.chain === "single";
      commitDimension(geom);
      if (leaves) {
        return;
      }
    }
  }
  resetAnnotate(l.sheet.id);
  armTool.peek()?.("select");
}

/** The typed pill: a Distance sets the end point, an Offset places the Dimension. */
export function commitTyped(raw: string): boolean {
  const l = liveAnnotate();
  const length = l ? parseTypedLength(decimalFractions(raw), sheetScale(l.sheet)) : null;
  if (!l || length === null || !annotate.a) {
    return false;
  }
  if (annotate.step === "end") {
    const toward = annotate.cursor ?? { xIn: annotate.a.xIn + 1, yIn: annotate.a.yIn };
    let dx = toward.xIn - annotate.a.xIn;
    let dy = toward.yIn - annotate.a.yIn;
    if (annotateModes.orient === "linear") {
      [dx, dy] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
    }
    const len = Math.hypot(dx, dy) || 1;
    annotate.b = { xIn: annotate.a.xIn + (dx / len) * length, yIn: annotate.a.yIn + (dy / len) * length };
    annotate.bLink = null;
    annotate.step = "place";
    repaintAnnotate();
    return true;
  }
  if (annotate.step === "place") {
    const geom = draftDimension(annotate.cursor, length);
    if (geom) {
      commitDimension(geom);
      return true;
    }
  }
  return false;
}

export function keepMeasure(): void {
  const l = liveAnnotate();
  const action = l ? keepMeasureAction(l.sheet) : null;
  if (!l || !action || action.type !== "drawText") {
    return;
  }
  const view = viewportBoxInches(l.sheet);
  const origin = {
    xIn: Math.min(Math.max(action.origin.xIn, 0), Math.max(0, view.w - (action.widthIn ?? 1))),
    yIn: Math.min(Math.max(action.origin.yIn, 0), Math.max(0, view.h - (action.heightIn ?? 0.3))),
  };
  resetAnnotate(l.sheet.id);
  sendAnnotate({ ...action, origin }, "Measurement kept as text");
}
