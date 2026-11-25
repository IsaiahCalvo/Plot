import type { NamedRing } from "../document/camera-gaps.ts";
import type { PlanBuildings } from "../document/enclosure-ups-hint.ts";
import { closetSpotsOf, type Closet } from "../document/links/types.ts";
import type { PlotDocument } from "../document/model.ts";
import { planPlaces, type PlanWord } from "../document/plan-places.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { readPdfText } from "./plan-text.ts";

/**
 * The words on a Sheet's PDF plan, each run's box in Viewport inches, AutoCAD SHX words too (plan-text.ts reads them from
 * the hidden notes AutoCAD keeps): what `plan text --job --sheet` prints as `at`. Empty for a picture plan, no plan, or a
 * file Plot can't read.
 */
export async function sheetPlanWords(sheet: Sheet): Promise<PlanWord[]> {
  const underlay = sheet.viewport?.underlay;
  if (!underlay || underlay.source.kind !== "pdf" || !(underlay.source.width > 0)) return [];
  try {
    const [page] = await readPdfText(decodeUnderlayBytes(underlay.source.bytesBase64), [Math.max(1, underlay.source.page)]);
    const place = underlay.placement;
    const k = place.widthIn / underlay.source.width;
    return (page?.lines ?? []).map((line) => ({
      text: line.text,
      x0: place.xIn + (line.cx - line.w / 2) * k,
      y0: place.yIn + (line.cy - line.size / 2) * k,
      x1: place.xIn + (line.cx + line.w / 2) * k,
      y1: place.yIn + (line.cy + line.size / 2) * k,
    }));
  } catch {
    return [];
  }
}

/** The buildings the plan's words name on each Sheet an outdoor enclosure is spotted on (enclosure-ups-hint.ts). */
export async function enclosurePlanBuildings(doc: PlotDocument): Promise<PlanBuildings> {
  const ids = new Set((doc.closets ?? []).filter((one: Closet) => one.kind === "outdoor").flatMap((one: Closet) => closetSpotsOf(one).map((spot) => spot.sheetId)));
  const out = new Map<string, NamedRing[]>();
  for (const sheet of allSheets(doc)) {
    if (!ids.has(sheet.id)) continue;
    const found = planPlaces(await sheetPlanWords(sheet), ["building"]);
    if (found.length) out.set(sheet.id, found);
  }
  return out;
}
