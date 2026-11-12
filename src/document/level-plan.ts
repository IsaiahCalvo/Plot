import { concatTransformationMatrix, drawObject, PDFDocument, PDFName, PDFOperator, PDFOperatorNames, popGraphicsState, pushGraphicsState } from "pdf-lib";
import type { Device } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import { pagePictureShapes } from "./move-plan.ts";
import type { Sheet } from "./sheet.ts";
import { rotateShapeAbout, turnPoint, type Point, type Shape } from "./shapes.ts";
import { normalizeAxisDeg } from "./trace.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes, type Underlay } from "./underlay.ts";
import { shownPlacement } from "./underlay-clip.ts";
import { viewportBoxInches } from "./sheet.ts";

/**
 * Turn plan by any angle (hub, 2026-11-10, asked three times: Avon's scans, Calvary 10.2 degrees, St Leos about 6).
 * A scan photographed off square, or a building its architect drew at a tilt, is traced tilted; Shape rotate then
 * left camera headings, note markers and the north arrow behind. AutoCAD turns an xref with everything drawn on
 * it by ROTATE with a typed angle; this is that, for the plan and all that sits on it.
 *
 * The plan itself is baked: the part of the page that shows is drawn turned on a new one-page PDF just large
 * enough to hold it (a picture plan is set on a PDF page the same way, its pixels untouched). So every reader of
 * the plan (the desk, the print, the words on the page, a later crop or quarter turn) still sees a plain level
 * page, and nothing else in Plot has to learn about a tilted Underlay. The crop becomes the page.
 *
 * Everything on the plan turns about the middle of the part that shows in the Viewport: Devices keep
 * upright unless he turned them, camera headings and the north arrow turn, tags keep their side, a turned line
 * of Text turns, and locked Layers stay put.
 */

export type BakedPlan = { readonly bytesBase64: string; readonly width: number; readonly height: number };

const MOST_DEG = 180;

/** The angle as the model keeps it: above -180 to 180, to a hundredth; 0 is refused. */
export function levelTurnOf(deg: number): number {
  if (!Number.isFinite(deg)) throw new Error("Type the turn in degrees, like -6.2");
  const turn = ((((Math.round(deg * 100) / 100) % 360) + 540) % 360) - 180;
  const clean = turn === -MOST_DEG ? MOST_DEG : turn;
  if (clean === 0) throw new Error("Type a turn other than 0");
  return clean;
}

/** Why the plan cannot turn by a free angle, in his words, or null when it can. */
export function planLevelRefusal(sheet: Sheet): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return null;
  if (isLayerLocked(sheet.layerStates, underlay.layerId)) return "The floor plan's Layer is locked. Unlock it to turn the plan.";
  const mime = underlay.source.mimeType.toLowerCase();
  if (underlay.source.kind !== "pdf" && mime !== "image/png" && mime !== "image/jpeg" && mime !== "image/jpg") return "Turn plan works on a PDF, PNG or JPEG floor plan.";
  return null;
}

/** The part of the page that shows, in the page's own units from its top left. */
function shownPart(underlay: Underlay): { x0: number; y0: number; w: number; h: number } {
  const { width, height } = underlay.source;
  const c = underlay.clip;
  if (!c) return { x0: 0, y0: 0, w: width, h: height };
  const x0 = Math.max(0, Math.min(c.x0, c.x1));
  const y0 = Math.max(0, Math.min(c.y0, c.y1));
  return { x0, y0, w: Math.min(width, Math.max(c.x0, c.x1)) - x0, h: Math.min(height, Math.max(c.y0, c.y1)) - y0 };
}

/** The turned part's page size, and a point of the old page (its units, top left) on the new one. */
function turnedFrame(underlay: Underlay, deg: number): { width: number; height: number; onto: (x: number, y: number) => { x: number; y: number } } {
  const part = shownPart(underlay);
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const width = Math.abs(part.w * cos) + Math.abs(part.h * sin);
  const height = Math.abs(part.w * sin) + Math.abs(part.h * cos);
  const cx = part.x0 + part.w / 2;
  const cy = part.y0 + part.h / 2;
  return { width, height, onto: (x, y) => ({ x: (x - cx) * cos - (y - cy) * sin + width / 2, y: (x - cx) * sin + (y - cy) * cos + height / 2 }) };
}

/** The matrix that carries three points to three points: [a b c d e f] with x' = a x + c y + e, y' = b x + d y + f. */
function matrixOf(from: (x: number, y: number) => { x: number; y: number }): [number, number, number, number, number, number] {
  const o = from(0, 0);
  const i = from(1, 0);
  const j = from(0, 1);
  return [i.x - o.x, i.y - o.y, j.x - o.x, j.y - o.y, o.x, o.y];
}

/**
 * The plan's shown part turned `deg` clockwise on a new one-page PDF. A PDF page goes in as a form (its own
 * /Rotate, set by Rotate plan 90, is honored); a PNG or JPEG goes in as the image it is.
 */
export async function leveledPlanBytes(underlay: Underlay, deg: number): Promise<BakedPlan> {
  const turn = levelTurnOf(deg);
  const frame = turnedFrame(underlay, turn);
  const part = shownPart(underlay);
  const out = await PDFDocument.create();
  const page = out.addPage([frame.width, frame.height]);
  const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
  // New page, PDF space (y up) from the old page's view (top left, y down).
  const paper = (x: number, y: number): { x: number; y: number } => {
    const at = frame.onto(x, y);
    return { x: at.x, y: frame.height - at.y };
  };
  let view: (x: number, y: number) => { x: number; y: number };
  let name: PDFName;
  let clipBox: { x: number; y: number; w: number; h: number };
  if (underlay.source.kind === "pdf") {
    const src = await PDFDocument.load(bytes, { updateMetadata: false });
    const index = Math.min(Math.max(1, Math.round(underlay.source.page || 1)), src.getPageCount()) - 1;
    const from = src.getPage(index);
    const crop = from.getCropBox();
    const r = ((from.getRotation().angle % 360) + 360) % 360;
    const [form] = await out.embedPages([from], [{ left: crop.x, bottom: crop.y, right: crop.x + crop.width, top: crop.y + crop.height }]);
    name = page.node.newXObject("Plan", form!.ref);
    const w0 = crop.width;
    const h0 = crop.height;
    // The form's own space (y up, origin at the crop's lower left) to the page's view, by its /Rotate.
    view = r === 90 ? (x, y) => ({ x: y, y: x }) : r === 180 ? (x, y) => ({ x: w0 - x, y }) : r === 270 ? (x, y) => ({ x: h0 - y, y: w0 - x }) : (x, y) => ({ x, y: h0 - y });
    // The shown part in the form's space: the view's corners carried back.
    const back = r === 90 ? (x: number, y: number) => ({ x: y, y: x }) : r === 180 ? (x: number, y: number) => ({ x: w0 - x, y }) : r === 270 ? (x: number, y: number) => ({ x: w0 - y, y: h0 - x }) : (x: number, y: number) => ({ x, y: h0 - y });
    const p = back(part.x0, part.y0);
    const q = back(part.x0 + part.w, part.y0 + part.h);
    clipBox = { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(q.x - p.x), h: Math.abs(q.y - p.y) };
  } else {
    const image = underlay.source.mimeType.toLowerCase() === "image/png" ? await out.embedPng(bytes) : await out.embedJpg(bytes);
    name = page.node.newXObject("Plan", image.ref);
    const { width: w0, height: h0 } = underlay.source;
    // An image fills the unit square, y up.
    view = (x, y) => ({ x: x * w0, y: (1 - y) * h0 });
    clipBox = { x: part.x0 / w0, y: 1 - (part.y0 + part.h) / h0, w: part.w / w0, h: part.h / h0 };
  }
  const m = matrixOf((x, y) => {
    const v = view(x, y);
    return paper(v.x, v.y);
  });
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(...m),
    PDFOperator.of(PDFOperatorNames.AppendRectangle, [clipBox.x, clipBox.y, clipBox.w, clipBox.h].map((n) => out.context.obj(n))),
    PDFOperator.of(PDFOperatorNames.ClipNonZero),
    PDFOperator.of(PDFOperatorNames.EndPath),
    drawObject(name),
    popGraphicsState(),
  );
  return { bytesBase64: encodeUnderlayBytes(await out.save({ useObjectStreams: false })), width: frame.width, height: frame.height };
}

const whole = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

/** `center`: where the middle of the shown part lands. */
function turnedUnderlay(underlay: Underlay, deg: number, about: Point, baked: BakedPlan): Underlay {
  const part = shownPart(underlay);
  const shown = shownPlacement(underlay);
  const frame = turnedFrame(underlay, deg);
  const perUnit = shown.widthIn / part.w;
  const { width: W, height: H } = underlay.source;
  const page = Math.max(1, Math.round(underlay.source.page || 1));
  const scales = underlay.pageScales
    .filter((scale) => scale.page === page)
    .map((scale) => {
      const a = frame.onto(scale.a.u * W, scale.a.v * H);
      const b = frame.onto(scale.b.u * W, scale.b.v * H);
      return { ...scale, page: 1, a: { u: a.x / frame.width, v: a.y / frame.height }, b: { u: b.x / frame.width, v: b.y / frame.height } };
    });
  const { clip: _clip, trace, ...rest } = underlay;
  const name = underlay.source.fileName.replace(/\.(png|jpe?g)$/i, "") + (underlay.source.kind === "pdf" ? "" : ".pdf");
  return {
    ...rest,
    source: { ...underlay.source, kind: "pdf", mimeType: "application/pdf", fileName: name, bytesBase64: baked.bytesBase64, page: 1, pageCount: 1, width: baked.width, height: baked.height, unit: "pdfUser" },
    placement: { xIn: about.xIn - (frame.width * perUnit) / 2, yIn: about.yIn - (frame.height * perUnit) / 2, widthIn: frame.width * perUnit, heightIn: frame.height * perUnit },
    pageScales: scales,
    ...(trace ? { trace: { ...trace, ...(trace.axisDeg !== undefined ? { axisDeg: normalizeAxisDeg(trace.axisDeg + deg) } : {}) } } : {}),
  };
}

/** A Shape turned with the plan. A turned line of Text turns too; a level box rides round, still level. */
function turnShape(shape: Shape, deg: number, about: Point): Shape {
  const moved = rotateShapeAbout(shape, deg, about);
  const g = moved.geom;
  if (g.kind !== "text" || !g.face || !g.rotDeg) return moved;
  const next = ((((Math.round((g.rotDeg + deg) * 100) / 100) % 360) + 540) % 360) - 180;
  const { rotDeg: _was, ...rest } = g;
  return { ...moved, geom: Math.abs(next) < 0.005 ? rest : { ...rest, rotDeg: next } };
}

/**
 * The Sheet and Devices with the plan turned `deg` clockwise. `baked` is the plan from `leveledPlanBytes`, needed
 * when the Sheet has a floor plan; a Sheet of traced walls alone turns about the middle of its Viewport.
 */
export function levelPlanContents(input: { sheet: Sheet; devices: readonly Device[]; deg: number; baked?: BakedPlan; isCamera?: (device: Device) => boolean }): { sheet: Sheet; devices: Device[] } {
  const { sheet } = input;
  const deg = levelTurnOf(input.deg);
  const refusal = planLevelRefusal(sheet);
  if (refusal) throw new Error(refusal);
  const underlay = sheet.viewport.underlay;
  if (underlay && !(input.baked && input.baked.bytesBase64 && input.baked.width > 0 && input.baked.height > 0)) throw new Error("The turned floor plan is missing");
  const box = viewportBoxInches(sheet);
  const shown = underlay ? shownPlacement(underlay) : { xIn: 0, yIn: 0, widthIn: box.w, heightIn: box.h };
  // About the middle of what he sees: the part of the plan inside the Viewport. A plan larger than the
  // Viewport turned about its own middle swung the building out of sight (St Leos B03, a 41 in page).
  const x0 = Math.max(0, shown.xIn);
  const y0 = Math.max(0, shown.yIn);
  const x1 = Math.min(box.w, shown.xIn + shown.widthIn);
  const y1 = Math.min(box.h, shown.yIn + shown.heightIn);
  const middle = { xIn: shown.xIn + shown.widthIn / 2, yIn: shown.yIn + shown.heightIn / 2 };
  const about = x1 > x0 && y1 > y0 ? { xIn: (x0 + x1) / 2, yIn: (y0 + y1) / 2 } : middle;
  const pictures = pagePictureShapes(sheet);
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const turn = (point: Point): Point => turnPoint(point, deg, about);
  const lean = <T extends { readonly dxIn: number; readonly dyIn: number }>(v: T): T => {
    const at = turnPoint({ xIn: v.dxIn, yIn: v.dyIn }, deg, { xIn: 0, yIn: 0 });
    return { ...v, dxIn: at.xIn, dyIn: at.yIn };
  };
  const devices = input.devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id || !free(device.layerId)) return device;
    const at = turn(place);
    const aims = device.view?.headingDeg !== undefined || input.isCamera?.(device);
    return {
      ...device,
      placement: { ...place, xIn: at.xIn, yIn: at.yIn },
      ...(device.rotationDeg !== undefined ? { rotationDeg: whole(device.rotationDeg + deg) } : {}),
      ...(aims ? { view: { ...device.view, headingDeg: whole((device.view?.headingDeg ?? 0) + deg) } } : {}),
      ...(device.movedFrom ? { movedFrom: { ...device.movedFrom, ...turn(device.movedFrom) } } : {}),
      ...(device.symbolAt ? { symbolAt: lean(device.symbolAt) } : {}),
      // A tag he set beside its symbol keeps its side for a small turn: the offset is left as he set it.
      ...(device.tagAt && Math.abs(deg) > 45 ? { tagAt: lean(device.tagAt) } : {}),
      ...(device.tagKept && Math.abs(deg) > 45 ? { tagKept: lean(device.tagKept) } : {}),
    };
  });
  const enlarged = sheet.enlargedPlans?.map((view) => {
    const center = turn({ xIn: view.centerXIn, yIn: view.centerYIn });
    const rotationDeg = whole((view.rotationDeg ?? 0) - deg);
    const { rotationDeg: _old, ...rest } = view;
    return { ...rest, centerXIn: center.xIn, centerYIn: center.yIn, ...(rotationDeg ? { rotationDeg } : {}) };
  });
  return {
    devices,
    sheet: {
      ...sheet,
      viewport: { ...sheet.viewport, ...(underlay ? { underlay: turnedUnderlay(underlay, deg, turn(middle), input.baked!) } : {}) },
      // A picture on the page (a key plan's aerial) and what is drawn on it stay put, as under Move plan.
      shapes: sheet.shapes.map((shape) => (free(shape.layerId) && !pictures.has(shape.id) ? turnShape(shape, deg, about) : shape)),
      markers: sheet.markers.map((marker) => (free(marker.layerId) ? { ...marker, ...turn(marker) } : marker)),
      ...(sheet.pathways ? { pathways: sheet.pathways.map((run) => (free(run.layerId) ? { ...run, points: run.points.map(turn) } : run)) } : {}),
      north: { ...sheet.north, deg: whole((sheet.north?.deg ?? 0) + deg) },
      ...(enlarged ? { enlargedPlans: enlarged } : {}),
    },
  };
}
