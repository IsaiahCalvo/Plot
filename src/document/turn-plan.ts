import { loadBroughtPdf } from "./pdf-unlock.ts";
import { degrees } from "pdf-lib";
import { turnedTagAt, type Device } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import { largestFittingScale } from "./printed-scale.ts";
import { pageScaleOf, standardScales } from "./scale.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { rotateShapeAbout, shapeBox, turnPoint, type Box, type Point } from "./shapes.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes, planTurnedOf, type PlaceUnderlayInput, type Underlay, type UnderlayPageScale } from "./underlay.ts";
import { sameUnderlayShape } from "./underlay-carry.ts";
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

function pageOf(doc: Awaited<ReturnType<typeof loadBroughtPdf>>, page: number | undefined): ReturnType<typeof doc.getPage> {
  return doc.getPage(Math.min(Math.max(1, Math.round(page || 1)), doc.getPageCount()) - 1);
}

/** The page's bytes with its /Rotate turned (clockwise for 90). */
export async function turnedPdfBytes(underlay: { readonly source: { readonly bytesBase64: string; readonly page?: number } }, deg: number): Promise<string> {
  const doc = await loadBroughtPdf(decodeUnderlayBytes(underlay.source.bytesBase64));
  const page = pageOf(doc, underlay.source.page);
  const now = page.getRotation().angle;
  page.setRotation(degrees((((now + deg) % 360) + 360) % 360));
  return encodeUnderlayBytes(await doc.save({ useObjectStreams: false }));
}

const norm = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

async function pageAngle(source: { readonly bytesBase64: string; readonly page?: number }): Promise<number> {
  return norm(pageOf(await loadBroughtPdf(decodeUnderlayBytes(source.bytesBase64)), source.page).getRotation().angle);
}

/**
 * He turned a plan and marked it up, then the architect's next issue came, the way up the first one had. Replace
 * floor plan put it in lying the other way, and every Device stood off its room. AutoCAD keeps the turn of an
 * underlay when its file changes; so does this: the new page turned as the old one is, or as it came when it already
 * stands that way (the turned page exported and brought back). `turnPicture` turns a picture's pixels, on the desk only.
 */
export async function turnLikeOld(
  old: Underlay | null | undefined,
  next: PlaceUnderlayInput,
  turnPicture?: (source: { readonly bytesBase64: string; readonly mimeType: string }, deg: number) => Promise<string>,
): Promise<PlaceUnderlayInput> {
  const turned = old?.source.turned;
  if (!old || !turned) return next;
  const size = { width: next.sourceWidth, height: next.sourceHeight };
  const across = { width: size.height, height: size.width };
  const pdf = next.mimeType === "application/pdf" || /\.pdf$/i.test(next.fileName);
  const quarter = turned !== 180;
  let turn = false;
  // It stands as the old one does already: the turned page exported and brought back, or placed again.
  let stands = false;
  if (quarter && !sameUnderlayShape(size, across)) {
    turn = sameUnderlayShape(old.source, across);
    stands = sameUnderlayShape(old.source, size);
  } else if (pdf && old.source.kind === "pdf" && sameUnderlayShape(old.source, size)) {
    // Half a turn, or a square page: the size says nothing, so the page's own /Rotate does.
    const [was, now] = [await pageAngle(old.source), await pageAngle(next)];
    turn = now === norm(was - turned);
    stands = now === was;
  } else if (!pdf && old.source.kind !== "pdf" && sameUnderlayShape(old.source, size)) {
    // A picture has no /Rotate to read. Only the very picture on the page (or its scan, before Clean scan) stands as it does.
    stands = [old.source.bytesBase64, old.source.asScanned?.bytesBase64].includes(next.bytesBase64);
    turn = !stands;
  }
  if (stands) return { ...next, turned };
  if (!turn || (!pdf && !turnPicture)) return next;
  const bytesBase64 = pdf ? await turnedPdfBytes({ source: next }, turned) : await turnPicture!(next, turned);
  return { ...next, bytesBase64, turned, ...(quarter ? { sourceWidth: size.height, sourceHeight: size.width } : {}) };
}

/** The Underlay turned a quarter about `about`: its box, its page size and its crop. */
function turnUnderlay(underlay: Underlay, deg: PlanTurn, about: Point, bytesBase64: string, scanBase64?: string): Underlay {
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
  const { turned: was, asScanned, ...source } = underlay.source;
  // The two points a scale was set on turn with the page: left as they were, the length between them was read off the wrong side.
  const uv = (at: { readonly u: number; readonly v: number }) => (deg === 90 ? { u: 1 - at.v, v: at.u } : { u: at.v, v: 1 - at.u });
  const pageScales = underlay.pageScales.map((scale): UnderlayPageScale => (scale.page === source.page ? { ...scale, a: uv(scale.a), b: uv(scale.b) } : scale));
  return {
    ...underlay,
    source: {
      ...source,
      bytesBase64,
      width: H,
      height: W,
      ...(asScanned ? { asScanned: scanBase64 ? { ...asScanned, bytesBase64: scanBase64 } : asScanned } : {}),
      ...planTurnedOf(norm((was ?? 0) + deg)),
      ...(source.levelled ? { levelled: { ...source.levelled, ...uv(source.levelled) } } : {}),
    },
    pageScales,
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
export function turnPlanContents(input: { sheet: Sheet; devices: readonly Device[]; deg: PlanTurn; bytesBase64: string; scanBase64?: string; isCamera?: (device: Device) => boolean }): { sheet: Sheet; devices: Device[] } {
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
      viewport: { ...sheet.viewport, underlay: turnUnderlay(underlay, deg, about, input.bytesBase64, input.scanBase64) },
      shapes: sheet.shapes.map((shape) => (free(shape.layerId) ? rotateShapeAbout(shape, deg, about) : shape)),
      markers: sheet.markers.map((marker) => (free(marker.layerId) ? { ...marker, ...turn(marker) } : marker)),
      ...(sheet.pathways ? { pathways: sheet.pathways.map((run) => (free(run.layerId) ? { ...run, points: run.points.map(turn) } : run)) } : {}),
      // The north arrow points where north went (absent reads 0, straight up: plan-furniture.ts).
      north: { ...sheet.north, deg: norm((sheet.north?.deg ?? 0) + deg) },
      ...(enlarged ? { enlargedPlans: enlarged } : {}),
    },
  };
}

type Placed = { readonly sheet: Sheet; readonly devices: readonly Device[] };

/** The box, centered on the plan, that holds the plan and every mark and Block that stands inside the page's frame. */
function reach(at: Placed, held: ReadonlySet<string>): { middle: Point; w: number; h: number } {
  const shown = shownPlacement(at.sheet.viewport.underlay!);
  const middle = { xIn: shown.xIn + shown.widthIn / 2, yIn: shown.yIn + shown.heightIn / 2 };
  let w = shown.widthIn;
  let h = shown.heightIn;
  for (const [id, box] of boxesOf(at)) {
    if (!held.has(id)) continue;
    w = Math.max(w, 2 * Math.abs(box.xIn - middle.xIn), 2 * Math.abs(box.xIn + box.widthIn - middle.xIn));
    h = Math.max(h, 2 * Math.abs(box.yIn - middle.yIn), 2 * Math.abs(box.yIn + box.heightIn - middle.yIn));
  }
  return { middle, w, h };
}

function boxesOf(at: Placed): [string, Box][] {
  return [
    ...at.sheet.shapes.map((shape): [string, Box] => [shape.id, shapeBox(shape)]),
    ...at.devices.flatMap((device): [string, Box][] =>
      device.placement.kind === "placed" && device.placement.sheetId === at.sheet.id ? [[device.id, { xIn: device.placement.xIn, yIn: device.placement.yIn, widthIn: 0, heightIn: 0 }]] : [],
    ),
  ];
}

/**
 * Rotate on the desk keeps the turned plan whole on its page. Survey turns the paper too; Plot's page keeps its
 * title block, so a wide plan turned upright ran off the top and the bottom, and the marks on it went with it.
 * The plan takes the largest standard scale that fits, or the largest size when it has no scale. A plan that
 * already filled its frame fills it again, so turning back gives the size it had. Null: it fits as it is.
 */
export function turnRefit(input: { before: Placed; after: Placed; paper: "half" | "arch-d" }): { k: number; about: Point; dxIn: number; dyIn: number } | null {
  const { before, after, paper } = input;
  const view = viewportBoxInches(after.sheet);
  if (!(view.w > 0) || !(view.h > 0)) return null;
  const inFrame = (box: Box): boolean => box.xIn >= -0.01 && box.yIn >= -0.01 && box.xIn + box.widthIn <= view.w + 0.01 && box.yIn + box.heightIn <= view.h + 0.01;
  const held = new Set(boxesOf(before).filter(([, box]) => inFrame(box)).map(([id]) => id));
  const scaleNow = pageScaleOf(before.sheet.viewport.underlay!)?.paperInPerWorldIn;
  const best = (at: Placed, size: { w: number; h: number }): number => {
    const fill = Math.min(view.w / size.w, view.h / size.h);
    const scale = pageScaleOf(at.sheet.viewport.underlay!)?.paperInPerWorldIn;
    // A plan placed to fill its frame, or with no scale, fills it again; one at a standard scale goes to another.
    const standard = Boolean(scaleNow) && (["architectural", "engineering"] as const).some((kind) => standardScales(kind, paper).some((one) => Math.abs(one.paperInPerWorldIn / scaleNow! - 1) < 0.005));
    if (!scale || !standard) return fill;
    const step = largestFittingScale({ pageWidthIn: size.w, pageHeightIn: size.h, native: scale, view, paper });
    return step ? step.paperInPerWorldIn / scale : fill;
  };
  const was = reach(before, held);
  const now = reach(after, held);
  const filled = Math.abs(best(before, was) - 1) < 0.02;
  const over = now.w > view.w + 0.01 || now.h > view.h + 0.01;
  const left = now.middle.xIn - now.w / 2;
  const top = now.middle.yIn - now.h / 2;
  const off = left < -0.01 || top < -0.01 || left + now.w > view.w + 0.01 || top + now.h > view.h + 0.01;
  if (!filled && !over && !off) return null;
  const k = filled || over ? best(after, now) : 1;
  return { k, about: now.middle, dxIn: view.w / 2 - now.middle.xIn, dyIn: view.h / 2 - now.middle.yIn };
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
