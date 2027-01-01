import { shownPageBox } from "./pdf-page-box.ts";
import { loadBroughtPdf } from "./pdf-unlock.ts";
import { concatTransformationMatrix, drawObject, PDFDocument, PDFName, PDFOperator, PDFOperatorNames, popGraphicsState, pushGraphicsState } from "pdf-lib";
import { turnedTagAt, type Device } from "./device.ts";
import { jpegTurn, uprightPoint } from "./image-size.ts";
import { isLayerLocked } from "./layers.ts";
import { pagePictureShapes } from "./move-plan.ts";
import type { Sheet } from "./sheet.ts";
import { geomBox, rotateShapeAbout, turnPoint, type Point, type Shape } from "./shapes.ts";
import { normalizeAxisDeg } from "./trace.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes, pageAsItCame, type Underlay } from "./underlay.ts";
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
/** A small turn levels a plan; past this the plan is set another way up, and what was square to the Sheet turns with it. */
const LEVEL_MOST_DEG = 45;
const hundredth = (n: number): number => Math.round(n * 100) / 100;

/** The angle as the model keeps it: above -180 to 180, to a hundredth; 0 is refused. */
export function levelTurnOf(deg: number): number {
  if (!Number.isFinite(deg)) throw new Error("Type the turn in degrees, like -6.2");
  const turn = hundredth(((((Math.round(deg * 100) / 100) % 360) + 540) % 360) - 180);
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
    const src = await loadBroughtPdf(bytes);
    const index = Math.min(Math.max(1, Math.round(underlay.source.page || 1)), src.getPageCount()) - 1;
    const from = src.getPage(index);
    const crop = shownPageBox(from);
    const r = ((from.getRotation().angle % 360) + 360) % 360;
    const [form] = await out.embedPages([from], [{ left: crop.left, bottom: crop.bottom, right: crop.right, top: crop.top }]);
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
    const turn = jpegTurn(bytes);
    view = (x, y) => {
      const p = uprightPoint(turn, x, y);
      return { x: p.x * w0, y: (1 - p.y) * h0 };
    };
    // The shown part carried back into the stored picture: its two far corners.
    const back = (vx: number, vy: number): { x: number; y: number } => {
      const [o, u, v] = [view(0, 0), view(1, 0), view(0, 1)];
      const along = (p: { x: number; y: number }): number => ((vx - o.x) * (p.x - o.x) + (vy - o.y) * (p.y - o.y)) / ((p.x - o.x) ** 2 + (p.y - o.y) ** 2);
      return { x: along(u), y: along(v) };
    };
    const p = back(part.x0, part.y0);
    const q = back(part.x0 + part.w, part.y0 + part.h);
    clipBox = { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(q.x - p.x), h: Math.abs(q.y - p.y) };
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
  const came = pageAsItCame(underlay.source);
  const middle = frame.onto(came.u * W, came.v * H);
  const levelled = { ...came, deg: hundredth((underlay.source.levelled?.deg ?? 0) + deg), u: middle.x / frame.width, v: middle.y / frame.height };
  const name = underlay.source.fileName.replace(/\.(png|jpe?g)$/i, "") + (underlay.source.kind === "pdf" ? "" : ".pdf");
  return {
    ...rest,
    source: { ...underlay.source, kind: "pdf", mimeType: "application/pdf", fileName: name, bytesBase64: baked.bytesBase64, page: 1, pageCount: 1, width: baked.width, height: baked.height, unit: "pdfUser", levelled },
    placement: { xIn: about.xIn - (frame.width * perUnit) / 2, yIn: about.yIn - (frame.height * perUnit) / 2, widthIn: frame.width * perUnit, heightIn: frame.height * perUnit },
    pageScales: scales,
    ...(trace ? { trace: { ...trace, ...(trace.axisDeg !== undefined ? { axisDeg: normalizeAxisDeg(trace.axisDeg + deg) } : {}) } } : {}),
  };
}

/**
 * A Shape turned with the plan. A turned line of Text turns too; a level box rides round, still level, and so
 * does Text set square to the Sheet (a room name up a wall, 90) when the turn only levels the plan: St Leos'
 * upright names came out at 96.15 against level walls (hub, 2026-11-12).
 */
function turnShape(shape: Shape, deg: number, about: Point): Shape {
  const moved = rotateShapeAbout(shape, deg, about);
  const g = moved.geom;
  if (g.kind !== "text" || !g.face || !g.rotDeg) return moved;
  const offSquare = Math.abs(g.rotDeg - Math.round(g.rotDeg / 90) * 90);
  if (Math.abs(deg) <= LEVEL_MOST_DEG && offSquare < 0.5) return moved;
  const next = hundredth(((((Math.round((g.rotDeg + deg) * 100) / 100) % 360) + 540) % 360) - 180);
  const { rotDeg: _was, ...rest } = g;
  return { ...moved, geom: Math.abs(next) < 0.005 ? rest : { ...rest, rotDeg: next } };
}

/**
 * A run that was square to the Sheet, square again after a levelling turn (hub, St Leos: 17 routes redrawn by
 * hand). Its two ends stay where the turn put them, on their Device and closet; each bend between takes the
 * across of one neighbor and the down of the other, as it had before. A run with a slanted leg, or one straight
 * leg alone, is left as turned.
 */
export function squaredRun(before: readonly Point[], after: readonly Point[]): readonly Point[] {
  const n = before.length - 1;
  if (n < 2 || after.length !== before.length) return after;
  const flat: boolean[] = [];
  for (let i = 1; i <= n; i += 1) {
    const dx = Math.abs(before[i]!.xIn - before[i - 1]!.xIn);
    const dy = Math.abs(before[i]!.yIn - before[i - 1]!.yIn);
    if (dy <= 0.005 && dx > 0.005) flat.push(true);
    else if (dx <= 0.005 && dy > 0.005) flat.push(false);
    else return after;
  }
  if (flat.every((one) => one === flat[0])) return after;
  // Legs in a row of one kind share one line: the end's own when the row touches an end, else the middle of
  // where the turn put its points, so a long leg's lean is split between its two bends.
  const line: number[] = [];
  for (let from = 0; from < n; ) {
    let to = from;
    while (to + 1 < n && flat[to + 1] === flat[from]) to += 1;
    const of = (point: Point): number => (flat[from] ? point.yIn : point.xIn);
    let at = 0;
    if (from === 0) at = of(after[0]!);
    else if (to === n - 1) at = of(after[n]!);
    else {
      for (let i = from; i <= to + 1; i += 1) at += of(after[i]!);
      at /= to - from + 2;
    }
    for (let i = from; i <= to; i += 1) line.push(at);
    from = to + 1;
  }
  const build = (): Point[] =>
    after.map((point, i) => {
      if (i === 0 || i === n) return point;
      // Leg i ends here and leg i + 1 starts here (legs counted from 1; `flat` and `line` from 0).
      const a = i - 1;
      const b = i;
      if (flat[a] !== flat[b]) return flat[a] ? { ...point, xIn: line[b]!, yIn: line[a]! } : { ...point, xIn: line[a]!, yIn: line[b]! };
      return flat[a] ? { ...point, yIn: line[a]! } : { ...point, xIn: line[a]! };
    });
  /** Shift the line of the whole row of legs that leg `k` is in; false when the row touches an end. */
  const shift = (k: number, by: number): boolean => {
    let from = k;
    let to = k;
    while (from > 0 && flat[from - 1] === flat[k]) from -= 1;
    while (to + 1 < n && flat[to + 1] === flat[k]) to += 1;
    if (from === 0 || to === n - 1) return false;
    for (let i = from; i <= to; i += 1) line[i] = line[i]! + by;
    return true;
  };
  // A short leg beside a long one can come out turned about on itself (a hook). The line next to it gives
  // way so the leg keeps its way and some of its length; a run that cannot is left as turned.
  for (let pass = 0; pass <= n; pass += 1) {
    const out = build();
    let bad = -1;
    let lack = 0;
    for (let i = 1; i <= n && bad < 0; i += 1) {
      const was = flat[i - 1] ? before[i]!.xIn - before[i - 1]!.xIn : before[i]!.yIn - before[i - 1]!.yIn;
      const now = flat[i - 1] ? out[i]!.xIn - out[i - 1]!.xIn : out[i]!.yIn - out[i - 1]!.yIn;
      const least = Math.sign(was) * Math.min(Math.abs(was), 0.2);
      if (Math.sign(was) !== Math.sign(now) || Math.abs(now) < Math.abs(least) - 1e-9) {
        bad = i;
        lack = least - now;
      }
    }
    if (bad < 0) return out;
    // Leg `bad` is flat[bad - 1]; the leg after it is flat[bad], the one before flat[bad - 2].
    const ahead = bad < n && flat[bad] !== flat[bad - 1] && shift(bad, lack);
    if (!ahead && !(bad > 1 && flat[bad - 2] !== flat[bad - 1] && shift(bad - 2, -lack))) return after;
  }
  return after;
}

/**
 * The Sheet and Devices with the plan turned `deg` clockwise. `baked` is the plan from `leveledPlanBytes`, needed
 * when the Sheet has a floor plan; a Sheet of traced walls alone turns about the middle of its Viewport.
 */
export function levelPlanContents(input: { sheet: Sheet; devices: readonly Device[]; deg: number; baked?: BakedPlan; isCamera?: (device: Device) => boolean; keepRoutes?: boolean }): { sheet: Sheet; devices: Device[] } {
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
  const squares = !input.keepRoutes && Math.abs(deg) <= LEVEL_MOST_DEG;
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
      ...(device.tagAt && Math.abs(deg) > 45 ? { tagAt: turnedTagAt(device.tagAt, (v) => { const q = lean(v); return { dxIn: q.dxIn, dyIn: q.dyIn }; }) } : {}),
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
      ...(sheet.pathways ? { pathways: sheet.pathways.map((run) => (free(run.layerId) ? { ...run, points: squares ? squaredRun(run.points, run.points.map(turn)) : run.points.map(turn) } : run)) } : {}),
      north: { ...sheet.north, deg: hundredth((((sheet.north?.deg ?? 0) + deg) % 360 + 360) % 360) },
      ...(enlarged ? { enlargedPlans: enlarged } : {}),
    },
  };
}

/**
 * How far what is drawn on a plan Sheet lies past its Viewport, and the slide that brings it back: a levelling
 * turn swings the far ends of a long plan out (St Leos B02, B03 and B06 left Walls above the Viewport with no
 * word). Null when all of it is inside, in his words otherwise.
 */
export function drawnPastViewport(sheet: Sheet, devices: readonly Device[]): string | null {
  const box = viewportBoxInches(sheet);
  const pictures = pagePictureShapes(sheet);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let count = 0;
  const take = (ax: number, ay: number, bx: number, by: number): void => {
    if (ax < -0.02 || ay < -0.02 || bx > box.w + 0.02 || by > box.h + 0.02) count += 1;
    x0 = Math.min(x0, ax);
    y0 = Math.min(y0, ay);
    x1 = Math.max(x1, bx);
    y1 = Math.max(y1, by);
  };
  for (const shape of sheet.shapes) {
    if (pictures.has(shape.id)) continue;
    const b = geomBox(shape.geom);
    take(b.xIn, b.yIn, b.xIn + b.widthIn, b.yIn + b.heightIn);
  }
  for (const device of devices) if (device.placement.kind === "placed" && device.placement.sheetId === sheet.id) take(device.placement.xIn, device.placement.yIn, device.placement.xIn, device.placement.yIn);
  for (const run of sheet.pathways ?? []) for (const point of run.points) take(point.xIn, point.yIn, point.xIn, point.yIn);
  if (count === 0) return null;
  const fits = x1 - x0 <= box.w && y1 - y0 <= box.h;
  const dx = x0 < 0 ? -x0 : x1 > box.w ? box.w - x1 : 0;
  const dy = y0 < 0 ? -y0 : y1 > box.h ? box.h - y1 : 0;
  const what = `${count} ${count === 1 ? "thing" : "things"} drawn on the plan now ${count === 1 ? "lies" : "lie"} past the Viewport`;
  return fits
    ? `${what}. Slide the plan back with plot sheet move-plan --by ${hundredth(dx + Math.sign(dx) * 0.05)},${hundredth(dy + Math.sign(dy) * 0.05)}.`
    : `${what}, and all of it is larger than the Viewport. Make it smaller with plot sheet resize-plan --fit.`;
}
