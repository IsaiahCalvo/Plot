import type { NamedRing } from "../document/camera-gaps.ts";
import type { PlanBuildings } from "../document/enclosure-ups-hint.ts";
import { closetSpotsOf, type Closet } from "../document/links/types.ts";
import type { PlotDocument } from "../document/model.ts";
import { planPlaces, type PlanWord } from "../document/plan-places.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { readPdfDrawing, readPdfText } from "./plan-text.ts";
import { boundaryLayerKind, type LayerRun } from "../document/plan-boundary.ts";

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
      ...(line.angle ? { turned: true } : {}),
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

/**
 * The runs a Sheet's PDF plan draws on a property line, parcel, limit or fence layer (plan-boundary.ts), in Viewport
 * inches. Null for a plan that keeps no CAD layers (a picture, a flat PDF), so the caller says what to trace.
 */
export async function sheetBoundaryRuns(sheet: Sheet): Promise<{ layered: boolean; runs: LayerRun[] }> {
  const underlay = sheet.viewport?.underlay;
  if (!underlay || underlay.source.kind !== "pdf" || !(underlay.source.width > 0)) return { layered: false, runs: [] };
  try {
    const drawing = await readPdfDrawing(decodeUnderlayBytes(underlay.source.bytesBase64), Math.max(1, underlay.source.page), { layers: true });
    const place = underlay.placement;
    const k = place.widthIn / underlay.source.width;
    const layered = drawing.strokes.some((stroke) => stroke.layer);
    const runs = drawing.strokes.flatMap((stroke) => (stroke.layer && boundaryLayerKind(stroke.layer) ? [{ layer: stroke.layer, points: stroke.points.map(([x, y]) => ({ xIn: place.xIn + x * k, yIn: place.yIn + y * k })) }] : []));
    return { layered, runs };
  } catch {
    return { layered: false, runs: [] };
  }
}
