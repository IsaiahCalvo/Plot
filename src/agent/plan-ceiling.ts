import type { PlotDocument } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { planCeiling, planRoomCeiling } from "../document/paging-speaker-default.ts";
import { readPdfText } from "./plan-text.ts";

export type PlanCeiling = ReturnType<typeof planCeiling>;

/** A plan's ceiling words, and whether its legend lists both a lay-in and a round ceiling speaker. */
export type PlanSpeakerCeiling = ReturnType<typeof planRoomCeiling>;

/**
 * The ceiling each named Sheet's PDF plan names in its own words (legend, finish schedule, reflected ceiling text),
 * read once a Sheet. A Sheet with no PDF plan, or one Node cannot read, is left out: Plot knows nothing of its ceiling.
 */
export async function planCeilings(doc: PlotDocument, sheetIds: readonly string[]): Promise<Map<string, PlanSpeakerCeiling>> {
  const out = new Map<string, PlanSpeakerCeiling>();
  for (const id of new Set(sheetIds)) {
    const underlay = allSheets(doc).find((sheet) => sheet.id === id)?.viewport.underlay;
    if (!underlay || underlay.source.kind !== "pdf") continue;
    try {
      const [page] = await readPdfText(decodeUnderlayBytes(underlay.source.bytesBase64), [Math.max(1, underlay.source.page)]);
      if (page) out.set(id, planRoomCeiling(page.lines.map((line) => line.text)));
    } catch {
      // An unreadable plan names no ceiling; the speaker keeps its Block's Typical.
    }
  }
  return out;
}
