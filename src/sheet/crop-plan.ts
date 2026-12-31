import { blocksEdits } from "../shell/save-guard.ts";
import type { Point } from "../document/geom.ts";
import { isLayerLocked } from "../document/layers.ts";
import { trimClip, trimWorthIt } from "../document/ink-box.ts";
import { clipFromPoints, cornersTouchPlan, normalizeClip } from "../document/underlay-clip.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { armTool } from "../shell/contracts.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { editDesk, repaint, say, send } from "./edit-command.ts";
import { editSession } from "./edit-state.ts";

/**
 * Crop plan, AutoCAD's XCLIP / PDFCLIP with its Rectangular boundary: two
 * corners, and the floor plan outside them hides at once. The page keeps its
 * place and size, so nothing on the plan moves; only a clip-path changes on
 * the desk (desk-underlay.ts). Remove crop is XCLIP's Delete.
 */

/** Why the plan cannot be cropped now, or null when it can. */
export function cropPlanBlocked(): string | null {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!d || !underlay) return "Place a floor plan first";
  if (isLayerLocked(d.sheet.layerStates, underlay.layerId)) return "The floor plan is locked. Unlock it to crop it.";
  return null;
}

/** Arms Crop plan, or says why it can't. */
export function startCropPlan(): void {
  const blocked = cropPlanBlocked();
  if (blocked) {
    say(blocked, "error");
    return;
  }
  armTool.peek()?.("cropplan");
}

function startOver(text: string): void {
  const s = editSession();
  if (s) {
    s.points = [];
    s.cursor = null;
  }
  say(text, "error");
  repaint();
}

/** The second corner: crop to the window, one undo step, and back to Select in the same paint. */
export function cropPlanTo(a: Point, b: Point): void {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!d || !underlay) {
    startOver("Place a floor plan first");
    return;
  }
  if (!cornersTouchPlan(underlay, a, b)) {
    startOver("Pick corners on the floor plan");
    return;
  }
  const clip = clipFromPoints(underlay, a, b);
  try {
    if (!normalizeClip(clip, underlay.source)) {
      startOver("That window holds the whole page. Pick a smaller one.");
      return;
    }
  } catch (error) {
    startOver(error instanceof Error ? error.message : "Pick two corners farther apart");
    return;
  }
  send({ type: "setUnderlayClip", sheetId: d.sheet.id, clip }, "Plan cropped. Remove crop shows it all again.", true);
}

/**
 * Trim margins (ink-box.ts): Crop plan set to where the drawing is on the page, with a little paper round it, so a
 * scan's blank border or a photo's table edge drops away in one step. Any crop it had is replaced.
 */
export async function trimMargins(): Promise<void> {
  if (blocksEdits()) return;
  const blocked = cropPlanBlocked();
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (blocked || !d || !underlay) {
    say(blocked ?? "Place a floor plan first", "error");
    return;
  }
  say("Finding the drawing on the page…");
  // Loaded when pressed: it draws the page with pdf.js.
  let share: Awaited<ReturnType<typeof import("./underlay-measure.ts").inkShareOfUnderlay>>;
  try {
    share = await (await import("./underlay-measure.ts")).inkShareOfUnderlay(underlay);
  } catch (error) {
    say(failureWords("Plot can't read the floor plan", error), "error");
    return;
  }
  if (editDesk()?.sheet.id !== d.sheet.id) return say("");
  if (!share) {
    say("Plot can't find a drawing on that page. Use Crop plan and pick two corners.", "error");
    return;
  }
  const clip = trimClip(share, underlay.source);
  if (!clip || !trimWorthIt(clip, underlay.source)) {
    say("The drawing fills the page: there are no margins to trim.");
    return;
  }
  send({ type: "setUnderlayClip", sheetId: d.sheet.id, clip }, "Margins trimmed. Remove crop shows the whole page again.", false);
}

/** Remove crop: the whole page shows again. */
export function removeCrop(): void {
  const d = editDesk();
  const underlay = d?.sheet.viewport.underlay;
  if (!d || !underlay?.clip) {
    say("The floor plan has no crop");
    return;
  }
  send({ type: "clearUnderlayClip", sheetId: d.sheet.id }, "Crop removed. The whole page shows.", false);
}

let installed = false;

/** Remove crop on the command line and Search (Crop plan comes with the tools, alias XC). */
export function installCropPlan(): void {
  if (installed) return;
  installed = true;
  registerCommand({
    id: "trim-margins",
    label: "Trim margins",
    icon: "trimMargins",
    alias: null,
    words: "trim margins white space blank border crop to drawing content auto crop scan photo floor plan underlay",
    run: () => void trimMargins(),
    enabled: () => Boolean(editDesk()?.sheet.viewport.underlay),
  });
  registerCommand({
    id: "remove-crop",
    label: "Remove crop",
    icon: "uncrop",
    alias: null,
    words: "uncrop unclip xclip clip pdfclip delete boundary floor plan underlay whole page",
    run: removeCrop,
    enabled: () => Boolean(editDesk()?.sheet.viewport.underlay?.clip),
  });
}
