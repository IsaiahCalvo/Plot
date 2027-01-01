import type { PlotAction, PlotDocument } from "../document/model.ts";
import { FEET_PER_M, offsetLatLon, type LatLon } from "../document/map-geo.ts";
import { footprintBox, frameWithoutMap, insideView, mapScaleFor, mapWidthForBuilding, ringToViewport, shiftFootprint, type GroundFrame } from "../document/map-place.ts";
import { longestSideDeg, mapFileName, mapSource, type Footprint, type MapSourceId } from "../document/map-sources.ts";
import { pageScaleOf } from "../document/scale.ts";
import { findSheet, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { normalizeAxisDeg, sheetAxisDeg } from "../document/trace.ts";
import { TRACE_STROKE } from "../sheet/draw-ui.ts";
import { currentDocument, selectItems } from "./contracts.ts";
import { fetchMapPicture, fetchOutline, findPlace } from "./map-fetch.ts";
import { panelAction } from "./selection-panel.ts";

/**
 * Map background and starter outline, run in order: find the place, get the
 * building's outline from OpenStreetMap, put the map picture under the Sheet
 * at a standard scale with the building in the middle, then drop the outline
 * on it in black, ready to fix by hand.
 */
export type MapRequest = {
  readonly place: string;
  readonly background: MapSourceId | "none";
  readonly widthFt: number;
  readonly outline: boolean;
};

function sheetNow(sheetId: string): Sheet {
  const document: PlotDocument | null | undefined = currentDocument.peek()?.();
  const sheet = document ? findSheet(document, sheetId) : undefined;
  if (!sheet) throw new Error("Open a Page first.");
  return sheet;
}

function act(action: PlotAction, done: string): void {
  const send = panelAction.peek();
  if (!send) throw new Error("Open a job first.");
  const why = send(action, done, true);
  if (typeof why === "string") throw new Error(why);
}

/** Puts the map picture under the Sheet, snapped to a site scale; returns how meters land on it. */
async function placeMap(sheetId: string, background: MapSourceId, at: LatLon, widthM: number, view: { w: number; h: number }, step: (text: string) => void): Promise<GroundFrame> {
  const source = mapSource(background);
  if (!source) throw new Error("Pick a background from the list.");
  step(`Getting the ${source.label.charAt(0).toLowerCase()}${source.label.slice(1)}. This can take a minute.`);
  const picture = await fetchMapPicture(source, at, widthM, (widthM * view.h) / view.w);
  const { plan } = picture;
  act(
    { type: "placeUnderlay", sheetId, fileName: mapFileName(source), mimeType: picture.mimeType, bytesBase64: picture.bytesBase64, sourceWidth: plan.widthPx, sourceHeight: plan.heightPx, tone: "color" },
    "Map placed",
  );
  const groundM = plan.widthPx * plan.mpp;
  const placed = sheetNow(sheetId).viewport.underlay!.placement;
  const y = placed.yIn + placed.heightIn / 2;
  const scale = mapScaleFor(view.w, groundM);
  act(
    {
      type: "calibrateDrawingScale",
      sheetId,
      a: { xIn: placed.xIn, yIn: y },
      b: { xIn: placed.xIn + placed.widthIn, yIn: y },
      length: `${(groundM * FEET_PER_M).toFixed(2)}'`,
      apply: { kind: "thisPage" },
      ...(scale ? { snapTo: scale.paperInPerWorldIn } : {}),
    },
    scale ? `Map placed at ${scale.label}` : "Map placed",
  );
  const place = sheetNow(sheetId).viewport.underlay!.placement;
  return { centerIn: { xIn: place.xIn + place.widthIn / 2, yIn: place.yIn + place.heightIn / 2 }, inPerM: place.widthIn / groundM };
}

function dropOutline(sheetId: string, building: Footprint, frame: GroundFrame, view: { w: number; h: number }): string[] {
  const outer = ringToViewport(building.outer, frame);
  if (!insideView(outer, view)) {
    throw new Error("The building runs past the edge of the Viewport. Make the map wider, then try again.");
  }
  const sheet = sheetNow(sheetId);
  const axis = sheet.viewport.underlay && sheetAxisDeg(sheet) === null ? normalizeAxisDeg(longestSideDeg(building.outer)) : undefined;
  act({ type: "drawPolygon", sheetId, points: outer, stroke: TRACE_STROKE, source: "osm", ...(axis !== undefined ? { traceAxisDeg: axis } : {}) }, "Outline added");
  const ids = [sheetNow(sheetId).shapes.at(-1)!.id];
  for (const inner of building.inners) {
    const points = ringToViewport(inner, frame);
    if (points.length >= 3 && insideView(points, view)) {
      act({ type: "drawPolygon", sheetId, points, stroke: TRACE_STROKE }, "Courtyard added");
      ids.push(sheetNow(sheetId).shapes.at(-1)!.id);
    }
  }
  return ids;
}

export async function runMapRequest(sheetId: string, request: MapRequest, step: (text: string) => void): Promise<string> {
  const view = viewportBoxInches(sheetNow(sheetId));
  step("Finding the place…");
  let at: LatLon = await findPlace(request.place);
  let building: Footprint | null = null;
  let outlineTrouble = "";
  if (request.outline) {
    step("Getting the building outline from OpenStreetMap…");
    try {
      building = (await fetchOutline(at))[0] ?? null;
    } catch (why) {
      // With a map still to place, place it and say why there is no outline.
      if (request.background === "none") throw why;
      outlineTrouble = why instanceof Error ? why.message : "OpenStreetMap did not answer.";
    }
  }
  let frame: GroundFrame | null = null;
  let widthM = request.widthFt / FEET_PER_M;
  if (request.background !== "none") {
    if (building) {
      // Center the map on the building, and widen it when the building is bigger.
      const box = footprintBox(building);
      at = offsetLatLon(at, box.mid.x, box.mid.y);
      building = shiftFootprint(building, box.mid.x, box.mid.y);
      widthM = mapWidthForBuilding(widthM, building, view);
    }
    frame = await placeMap(sheetId, request.background, at, widthM, view, step);
  }
  const scale = sheetNow(sheetId).viewport.underlay ? pageScaleOf(sheetNow(sheetId).viewport.underlay!) : null;
  const wider = widthM * FEET_PER_M > request.widthFt + 1 ? `, ${Math.round(widthM * FEET_PER_M)} ft wide to fit the building` : "";
  const placedWords = frame ? `Map placed${scale ? ` at ${scale.label}` : ""}${wider}.` : "";
  if (!request.outline) {
    return placedWords;
  }
  if (outlineTrouble) {
    return `${placedWords} No outline: ${outlineTrouble}`;
  }
  if (!building) {
    return `${placedWords} OpenStreetMap has no building outline here. Trace it instead.`.trim();
  }
  const ids = dropOutline(sheetId, building, frame ?? frameWithoutMap(view, building, scale?.paperInPerWorldIn ?? null), view);
  selectItems.peek()?.(ids.map((id) => ({ kind: "shape" as const, id })));
  const fix = frame ? "Check it against the photo and fix any corner by hand." : "Line it up with your photo: Match 2 points, in the right panel.";
  return `${placedWords} Outline from OpenStreetMap added. ${fix}`.trim();
}
