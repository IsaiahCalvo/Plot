import { isTextEntryTarget } from "../document/history.ts";
import { currentDrawSession, resetDrawSession, type DrawCommit } from "./draw-ui.ts";

/**
 * Critique 4, finding 10: Rayon's Text and AutoCAD's single-line text are one
 * click, then type. Plot's Text box wanted a second corner first, so a click
 * followed by typing sent the words to the command line with the spaces eaten.
 * Now, once the first corner is down, the first letter opens the editor there
 * with a 2 in wide box that grows down as he types; a second click or a drag
 * still sets the width. A Callout starts typing after its tip and first corner.
 *
 * The listener goes on at import, ahead of the command line's, and the desk
 * hands in how to open the editor each time it binds.
 */

const DEFAULT_WIDTH_IN = 2;
const DEFAULT_HEIGHT_IN = 0.3;

export const textTypeStart: { open: ((commit: DrawCommit, first: string) => void) | null } = { open: null };

function onKey(event: KeyboardEvent): void {
  const session = currentDrawSession();
  if (!session || !textTypeStart.open || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (event.key.length !== 1 || isTextEntryTarget(event.target)) return;
  const pts = session.points;
  let commit: DrawCommit | null = null;
  if (session.tool === "text" && pts.length === 1) {
    const a = pts[0]!;
    commit = { type: "drawText", a, b: { xIn: a.xIn + DEFAULT_WIDTH_IN, yIn: a.yIn + DEFAULT_HEIGHT_IN }, stroke: session.stroke };
  } else if (session.tool === "callout" && pts.length === 2) {
    const a = pts[1]!;
    commit = { type: "drawCallout", tip: pts[0]!, a, b: { xIn: a.xIn + DEFAULT_WIDTH_IN, yIn: a.yIn + DEFAULT_HEIGHT_IN }, stroke: session.stroke };
  }
  if (!commit) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  resetDrawSession();
  textTypeStart.open(commit, event.key);
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotTextTypeStart) {
    marks.__plotTextTypeStart = true;
    window.addEventListener("keydown", onKey, true);
  }
}
