import { planTurnRefusal, turnedPdfBytes, type PlanTurn } from "../document/turn-plan.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import { keepKeysOn } from "../shell/keep-keys.ts";

/**
 * Rotate plan 90° on the desk (Davion gap 24, turn-plan.ts): the plan's
 * right-click menu and the Floor plan section of More. The page turns by its
 * /Rotate entry (pdf-lib), then one undo step turns it and everything on it.
 */

let busy = false;

/** Why the plan on the open Sheet cannot turn, or null. */
export function turnPlanBlocked(): string | null {
  const d = editDesk();
  return d ? planTurnRefusal(d.sheet) : "Open a Sheet first";
}

export async function turnPlan(deg: PlanTurn): Promise<void> {
  const d = editDesk();
  const blocked = turnPlanBlocked();
  if (!d || blocked) {
    editHost.peek()?.say(blocked ?? "Open a Sheet first", "error");
    return;
  }
  if (busy) return;
  busy = true;
  const sheetId = d.sheet.id;
  const underlay = d.sheet.viewport.underlay!;
  try {
    const bytesBase64 = await turnedPdfBytes(underlay, deg);
    // He may have changed Sheets or replaced the plan while the page turned: then nothing happens.
    const now = editDesk();
    if (!now || now.sheet.id !== sheetId || now.sheet.viewport.underlay?.source.bytesBase64 !== underlay.source.bytesBase64) return;
    editHost.peek()?.run({ type: "turnPlan", sheetId, deg, bytesBase64 }, deg === 90 ? "Rotated the plan 90° right" : "Rotated the plan 90° left");
  } catch {
    editHost.peek()?.say("Plot couldn't turn this PDF page. Turn it in the PDF and replace the plan.", "error");
  } finally {
    busy = false;
  }
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-turn-plan]:not(:disabled)") : null;
  if (!target) return;
  event.preventDefault();
  // Pressed by key, the button keeps the keys through the turn's paint, so Enter again turns it again:
  // they went to the plan, and a second Enter did nothing (round four, fault 92). The page turns a moment
  // after the press, so the watch runs longer than a plain button's.
  if (event.detail === 0) keepKeysOn(`[data-turn-plan="${CSS.escape(target.dataset.turnPlan ?? "")}"]`, 400);
  void turnPlan(target.dataset.turnPlan === "-90" ? -90 : 90);
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotTurnPlan) {
    marks.__plotTurnPlan = true;
    window.addEventListener("click", onClick);
  }
}
