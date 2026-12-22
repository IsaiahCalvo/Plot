import { degrees, PDFDocument } from "pdf-lib";
import { turnedTagAt, type Device } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import { rotateShapeAbout, turnPoint, type Point } from "./shapes.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes, type Underlay } from "./underlay.ts";
import { shownPlacement } from "./underlay-clip.ts";

/**
 * Rotate plan 90° (Davion gap 24). A long strip of a plan, a mezzanine 1045 x
 * 295 pt, fills a tenth of a landscape sheet north up; turned a quarter it
 * spans the sheet at twice the scale. AutoCAD turns an xref or PDF underlay
 * (ROTATE, or the underlay's Rotation property) and Bluebeam turns a page
 * (Rotate Pages); the drawing on it turns with it.
 *
 * Plot turns the page itself, by its /Rotate entry, which pdf.js, the
 * printed PDF and the plan's words all read already (gap 3: rotated
 * architect PDFs read fine). Everything drawn on the plan turns with it
 * about the middle of the part that shows: Devices, Shapes, Markers, runs,
 * the north arrow, camera headings and the enlarged plans' views. A Device
 * standing upright stays upright, as Schneider's symbols do; one he turned
 * keeps its turn against the plan. Locked Layers stay put, as Move plan
 * leaves them.
 */

export type PlanTurn = 90 | -90;

/**
 * Why the plan cannot turn, in his words, or null when it can. The desk turns a picture plan too (`pictures`): it has
 * the browser's canvas to turn the pixels (sheet/turn-plan-ui.ts). The command line has --by for those.
 */
export function planTurnRefusal(sheet: Sheet, pictures = false): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return "This Page has no floor plan to rotate. Place one first.";
  if (!pictures && underlay.source.kind !== "pdf") return "Rotate plan turns a PDF floor plan. Turn the picture before you place it.";
  if (isLayerLocked(sheet.layerStates, underlay.layerId)) return "The floor plan's Layer is locked. Unlock it to rotate the plan.";
  return null;
}

/** The page's bytes with its /Rotate turned a quarter (clockwise for 90). */
export async function turnedPdfBytes(underlay: Underlay, deg: PlanTurn): Promise<string> {
  const doc = await PDFDocument.load(decodeUnderlayBytes(underlay.source.bytesBase64), { updateMetadata: false });
  const index = Math.min(Math.max(1, Math.round(underlay.source.page || 1)), doc.getPageCount()) - 1;
  const page = doc.getPage(index);
  const now = page.getRotation().angle;
  page.setRotation(degrees((((now + deg) % 360) + 360) % 360));
  return encodeUnderlayBytes(await doc.save({ useObjectStreams: false }));
}

const norm = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

/** The Underlay turned a quarter about `about`: its box, its page size and its crop. */
function turnUnderlay(underlay: Underlay, deg: PlanTurn, about: Point, bytesBase64: string): Underlay {
  const p = underlay.placement;
  // The box's corner that lands top-left: the bottom-left for a clockwise turn, the top-right for the other way.
  const corner = deg === 90 ? { xIn: p.xIn, yIn: p.yIn + p.heightIn } : { xIn: p.xIn + p.widthIn, yIn: p.yIn };
  const at = turnPoint(corner, deg, about);
  const { width: W, height: H } = underlay.source;
  const c = underlay.clip;
  const clip = c
    ? deg === 90
      ? { x0: H - c.y1, y0: c.x0, x1: H - c.y0, y1: c.x1 }
      : { x0: c.y0, y0: W - c.x1, x1: c.y1, y1: W - c.x0 }
    : undefined;
  return {
    ...underlay,
    source: { ...underlay.source, bytesBase64, width: H, height: W },
    placement: { xIn: at.xIn, yIn: at.yIn, widthIn: p.heightIn, heightIn: p.widthIn },
    // The traced building's axis (trace.ts) is held 0 to under 90, so a quarter turn leaves it as it is.
    ...(clip ? { clip } : {}),
  };
}

/**
 * The Sheet and Devices with the plan turned a quarter. `bytesBase64` is the
 * page turned by `turnedPdfBytes`; `isCamera` says which Devices aim (their
 * heading turns too, even while it is the default).
 */
export function turnPlanContents(input: { sheet: Sheet; devices: readonly Device[]; deg: PlanTurn; bytesBase64: string; isCamera?: (device: Device) => boolean }): { sheet: Sheet; devices: Device[] } {
  const { sheet, deg } = input;
  const refusal = planTurnRefusal(sheet, true);
  if (refusal) throw new Error(refusal);
  const underlay = sheet.viewport.underlay!;
  const shown = shownPlacement(underlay);
  const about = { xIn: shown.xIn + shown.widthIn / 2, yIn: shown.yIn + shown.heightIn / 2 };
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const turn = (point: Point): Point => turnPoint(point, deg, about);
  const devices = input.devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id || !free(device.layerId)) return device;
    const at = turn(place);
    const aims = device.view?.headingDeg !== undefined || input.isCamera?.(device);
    return {
      ...device,
      placement: { ...place, xIn: at.xIn, yIn: at.yIn },
      ...(device.rotationDeg !== undefined ? { rotationDeg: norm(device.rotationDeg + deg) } : {}),
      ...(aims ? { view: { ...device.view, headingDeg: norm((device.view?.headingDeg ?? 0) + deg) } } : {}),
      ...(device.movedFrom ? { movedFrom: { ...device.movedFrom, ...turn(device.movedFrom) } } : {}),
      ...(device.symbolAt ? { symbolAt: { ...device.symbolAt, ...(deg === 90 ? { dxIn: -device.symbolAt.dyIn, dyIn: device.symbolAt.dxIn } : { dxIn: device.symbolAt.dyIn, dyIn: -device.symbolAt.dxIn }) } } : {}),
      // A tag he set beside its symbol stays on the same side of it as the plan turns.
      ...(device.tagAt ? { tagAt: turnedTagAt(device.tagAt, (v) => (deg === 90 ? { dxIn: -v.dyIn, dyIn: v.dxIn } : { dxIn: v.dyIn, dyIn: -v.dxIn })) } : {}),
      ...(device.tagKept ? { tagKept: { ...device.tagKept, ...(deg === 90 ? { dxIn: -device.tagKept.dyIn, dyIn: device.tagKept.dxIn } : { dxIn: device.tagKept.dyIn, dyIn: -device.tagKept.dxIn }) } } : {}),
    };
  });
  const enlarged = sheet.enlargedPlans?.map((view) => {
    const center = turn({ xIn: view.centerXIn, yIn: view.centerYIn });
    // The view shows the same rooms the same way up: its content turns back by the plan's turn.
    const rotationDeg = norm((view.rotationDeg ?? 0) - deg);
    const { rotationDeg: _old, ...rest } = view;
    return { ...rest, centerXIn: center.xIn, centerYIn: center.yIn, ...(rotationDeg ? { rotationDeg } : {}) };
  });
  return {
    devices,
    sheet: {
      ...sheet,
      viewport: { ...sheet.viewport, underlay: turnUnderlay(underlay, deg, about, input.bytesBase64) },
      shapes: sheet.shapes.map((shape) => (free(shape.layerId) ? rotateShapeAbout(shape, deg, about) : shape)),
      markers: sheet.markers.map((marker) => (free(marker.layerId) ? { ...marker, ...turn(marker) } : marker)),
      ...(sheet.pathways ? { pathways: sheet.pathways.map((run) => (free(run.layerId) ? { ...run, points: run.points.map(turn) } : run)) } : {}),
      // The north arrow points where north went (absent reads 0, straight up: plan-furniture.ts).
      north: { ...sheet.north, deg: norm((sheet.north?.deg ?? 0) + deg) },
      ...(enlarged ? { enlargedPlans: enlarged } : {}),
    },
  };
}

/**
 * How much larger the plan could print turned a quarter: the scale that fits
 * the Viewport turned over the one that fits it now. 1 or less: turning does
 * not help. Used for the hint on the plan's card.
 */
export function turnFitGain(sheet: Sheet, view: { w: number; h: number }): number {
  const underlay = sheet.viewport.underlay;
  if (!underlay || !(view.w > 0) || !(view.h > 0)) return 1;
  const shown = shownPlacement(underlay);
  const { widthIn: w, heightIn: h } = shown;
  if (!(w > 0) || !(h > 0)) return 1;
  const now = Math.min(view.w / w, view.h / h);
  const turned = Math.min(view.w / h, view.h / w);
  return turned / now;
}
