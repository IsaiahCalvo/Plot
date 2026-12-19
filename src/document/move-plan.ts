import type { Device } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import { geomBox, scaleShapeAbout, translateShape, type Point, type Shape } from "./shapes.ts";
import { nudgeUnderlayPlacement } from "./underlay.ts";

/**
 * Move plan. The Viewport's contents are one drawing: the architect's
 * Underlay and every Device, Shape and Marker put on it. Moving the plan
 * slides all of it together, the way Rayon, AutoCAD and Bluebeam move a
 * view's contents, so nothing is stranded off its room.
 *
 * A locked Layer stays put. That is the one control, the same lock the
 * Layers panel shows (layers.ts): lock the Underlay to keep the PDF still
 * and slide the work over it, or lock the work and slide a replaced plan
 * under it until the two line up.
 *
 * A picture he put on the Sheet (a key plan, a photo) is the page's, not the
 * plan's: it and what he drew on it (its frame, its hatch, its "KEY PLAN"
 * words) stay where they are when the plan under them moves or grows
 * (St Leos B03, Nov 10: Resize plan by 2 doubled the key plan's frame and
 * pushed it off the Sheet). Plot's own north arrow, key plan and bar scale
 * are laid out from the Viewport and never moved.
 *
 * Positions are Viewport inches. Nothing is clamped to the frame here: a
 * plan slid half out keeps its Devices on their rooms, and sliding it back
 * puts every one of them exactly where it was. What it pushes out of the
 * frame shows in the Markups list (frame-keep.ts).
 */

/** How far past a picture's edge its own words and frame may sit, inches. */
const PICTURE_REACH_IN = 0.35;

/** The Shapes that are a picture on the page and what is drawn on it: these stay put under Move plan and Resize plan. */
export function pagePictureShapes(sheet: Pick<Sheet, "shapes">): ReadonlySet<string> {
  const pictures = sheet.shapes.filter((shape) => shape.geom.kind === "image").map((shape) => geomBox(shape.geom));
  if (pictures.length === 0) return new Set();
  const on = (shape: Shape): boolean => {
    if (shape.geom.kind === "image") return true;
    const box = geomBox(shape.geom);
    const mid = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
    return pictures.some((p) => mid.xIn >= p.xIn - PICTURE_REACH_IN && mid.xIn <= p.xIn + p.widthIn + PICTURE_REACH_IN && mid.yIn >= p.yIn - PICTURE_REACH_IN && mid.yIn <= p.yIn + p.heightIn + PICTURE_REACH_IN);
  };
  return new Set(sheet.shapes.filter(on).map((shape) => shape.id));
}

/** True when at least one Layer inside the Viewport would move. */
export function planCanMove(sheet: Sheet, devices: readonly Device[]): boolean {
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const underlay = sheet.viewport.underlay;
  return (
    Boolean(underlay && free(underlay.layerId)) ||
    sheet.shapes.some((shape) => free(shape.layerId)) ||
    sheet.markers.some((marker) => free(marker.layerId)) ||
    devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && free(device.layerId))
  );
}

export function movePlanContents(input: {
  sheet: Sheet;
  devices: readonly Device[];
  dxIn: number;
  dyIn: number;
}): { sheet: Sheet; devices: Device[] } {
  const { sheet, dxIn, dyIn } = input;
  if (!Number.isFinite(dxIn) || !Number.isFinite(dyIn)) {
    throw new Error("Move the plan by a real distance");
  }
  if (!planCanMove(sheet, input.devices)) {
    throw new Error("Every Layer in this Viewport is locked");
  }
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const pictures = pagePictureShapes(sheet);
  const devices = input.devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id || !free(device.layerId)) {
      return device;
    }
    const from = device.movedFrom ? { movedFrom: { xIn: device.movedFrom.xIn + dxIn, yIn: device.movedFrom.yIn + dyIn } } : {};
    return { ...device, placement: { ...place, xIn: place.xIn + dxIn, yIn: place.yIn + dyIn }, ...from };
  });
  const underlay = sheet.viewport.underlay;
  const movedUnderlay =
    underlay && free(underlay.layerId)
      ? nudgeUnderlayPlacement(underlay, underlay.placement.xIn + dxIn, underlay.placement.yIn + dyIn)
      : underlay;
  return {
    devices,
    sheet: {
      ...sheet,
      viewport: { ...sheet.viewport, underlay: movedUnderlay },
      shapes: sheet.shapes.map((shape) => (free(shape.layerId) && !pictures.has(shape.id) ? translateShape(shape, dxIn, dyIn) : shape)),
      markers: sheet.markers.map((marker) => (free(marker.layerId) ? { ...marker, xIn: marker.xIn + dxIn, yIn: marker.yIn + dyIn } : marker)),
      ...(sheet.pathways
        ? {
            pathways: sheet.pathways.map((pathway) =>
              free(pathway.layerId) ? { ...pathway, points: pathway.points.map((point) => ({ xIn: point.xIn + dxIn, yIn: point.yIn + dyIn })) } : pathway,
            ),
          }
        : {}),
    },
  };
}

/**
 * Set Scale with a snap resizes the plan about `pivot` by `k`; everything drawn on the plan goes with it
 * (S3, Manchester: 22 Devices were left off their doors). Positions scale about the pivot; what is drawn
 * to the plan's size (walls, zones, lines, rooms) scales too, while symbols, words and arrowheads keep
 * their paper size and only move, as Devices do. Locked Layers stay put, as Move plan leaves them.
 */
export function scalePlanContents(input: { sheet: Sheet; devices: readonly Device[]; k: number; pivot: Point }): { sheet: Sheet; devices: Device[] } {
  const { sheet, k, pivot } = input;
  if (!(k > 0) || !Number.isFinite(k)) throw new Error("Scale the plan by a real amount");
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const at = (point: Point): Point => ({ xIn: pivot.xIn + (point.xIn - pivot.xIn) * k, yIn: pivot.yIn + (point.yIn - pivot.yIn) * k });
  const pictures = pagePictureShapes(sheet);
  const devices = input.devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id || !free(device.layerId)) return device;
    // The real spot is on the plan and scales with it; the symbol keeps its paper offset no further than that.
    const spot = device.symbolAt ? { symbolAt: { ...device.symbolAt, dxIn: device.symbolAt.dxIn * k, dyIn: device.symbolAt.dyIn * k } } : {};
    const moved = at(place);
    return { ...device, ...spot, placement: { ...place, xIn: moved.xIn, yIn: moved.yIn }, ...(device.movedFrom ? { movedFrom: { ...device.movedFrom, ...at(device.movedFrom) } } : {}) };
  });
  const shape = (item: Shape): Shape => {
    const geom = item.geom;
    if (geom.kind === "text" || geom.kind === "symbol" || geom.kind === "image") {
      const box = geomBox(geom);
      const middle = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
      const to = at(middle);
      return translateShape(item, to.xIn - middle.xIn, to.yIn - middle.yIn);
    }
    if (geom.kind === "callout") {
      // The words keep their size; the whole callout slides so its tip stays on the same spot of the plan.
      const to = at(geom.tip);
      return translateShape(item, to.xIn - geom.tip.xIn, to.yIn - geom.tip.yIn);
    }
    const scaled = scaleShapeAbout(item, k, pivot);
    return geom.kind === "arrow" && scaled.geom.kind === "arrow" ? { ...scaled, geom: { ...scaled.geom, heads: geom.heads } } : scaled;
  };
  const enlarged = sheet.enlargedPlans?.map((view) => {
    const center = at({ xIn: view.centerXIn, yIn: view.centerYIn });
    return { ...view, centerXIn: center.xIn, centerYIn: center.yIn };
  });
  return {
    devices,
    sheet: {
      ...sheet,
      shapes: sheet.shapes.map((item) => (free(item.layerId) && !pictures.has(item.id) ? shape(item) : item)),
      markers: sheet.markers.map((marker) => (free(marker.layerId) ? { ...marker, ...at(marker) } : marker)),
      ...(sheet.pathways ? { pathways: sheet.pathways.map((run) => (free(run.layerId) ? { ...run, points: run.points.map(at) } : run)) } : {}),
      ...(enlarged ? { enlargedPlans: enlarged } : {}),
    },
  };
}
