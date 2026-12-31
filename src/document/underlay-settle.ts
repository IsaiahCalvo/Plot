import type { PlotAction, PlotDocument } from "./model.ts";
import { allSheets } from "./sheet.ts";
import type { Underlay } from "./underlay.ts";
import { settleUnmeasured, underlayDisplayOf, worthMeasuringAgain, type PlanMeasure } from "./underlay-display.ts";

/**
 * A job from before Contrast holds plans nobody measured: a gray line drawing
 * prints pale and an aerial prints as one flat gray until someone sets each
 * Sheet by hand. Opening the job measures them instead, once: these are the
 * steps that write each plan's settled display (underlay-display.ts
 * `settleUnmeasured`). A plan that is already marked gives no step, so a job
 * that has been through this costs nothing to open.
 *
 * `measure` draws the plan and reads its pixels: the desk's (sheet/underlay-
 * measure.ts) or the command line's (agent/plan-tone.ts). The same source on
 * several Sheets with the same crop is drawn once.
 */
export async function unmeasuredPlanSteps(document: PlotDocument, measure: (underlay: Underlay) => Promise<PlanMeasure | null | undefined>): Promise<PlotAction[]> {
  const steps: PlotAction[] = [];
  const seen = new Map<string, PlanMeasure | null>();
  for (const sheet of allSheets(document)) {
    const underlay = sheet.viewport.underlay;
    if (!underlay) continue;
    const display = underlayDisplayOf(underlay);
    if (display.measured && !worthMeasuringAgain(display)) continue;
    let found: PlanMeasure | null = null;
    // Color is left as he set it, so there is nothing to draw for it.
    if (display.tone === "faded") {
      const clip = underlay.clip;
      const key = `${underlay.source.bytesBase64.length}:${underlay.source.bytesBase64.slice(0, 96)}:${underlay.source.page}:${clip ? `${clip.x0},${clip.y0},${clip.x1},${clip.y1}` : ""}`;
      if (seen.has(key)) found = seen.get(key) ?? null;
      else {
        found = (await measure(underlay).catch(() => null)) ?? null;
        seen.set(key, found);
      }
    }
    const settled = settleUnmeasured(display, found);
    if (display.measured && (settled.levels ?? 0) === (display.levels ?? 0)) continue;
    steps.push({ type: "setUnderlayDisplay", sheetId: sheet.id, display: { tone: settled.tone, levels: settled.levels ?? 0, measured: true } });
  }
  return steps;
}
