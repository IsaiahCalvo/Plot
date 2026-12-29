import { drawsCloud } from "./cloud-border.ts";
import { cloudDelta } from "./cloud-delta.ts";
import { bulgesOf, hasArcs } from "./polyline-arcs.ts";
import { dimensionTextWidthIn } from "./dimension.ts";
import { dimensionFigure, dimensionLabel } from "./dimension-figure.ts";
import { formatDimensionLength } from "./dimension-format.ts";
import type { DxfEntity, DxfLook, DxfPoint } from "./dxf-out.ts";
import { fillOf, fillRing } from "./fill-style.ts";
import type { Point } from "./geom.ts";
import { hatchPattern } from "./hatch.ts";
import { letterLayoutOf } from "./letter-line.ts";
import { cloudPrintPaths, shapePrintPaths, type PrintPath } from "./print-shape-geometry.ts";
import { SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN } from "./print-text.ts";
import { boxTurnCorners, shapeTurnDeg, turnPoint, turnsAsBox, type PolylineGeom, type Shape } from "./shapes.ts";
import { wordsInk, type WordMarks } from "./word-marks.ts";
import { parseSymbolPath, symbolMapper } from "./symbols.ts";
import { textBordered } from "./text-background.ts";
import { textRowOf, textSideOf, textSizeOf } from "./text-size.ts";
import { openingMarks } from "./openings.ts";
import { wallOutline } from "./wall-geometry.ts";
import type { WallGeom } from "./walls.ts";
import { zoneLabelPoint, zoneRoomLabel } from "./zones.ts";

/**
 * One Shape as DXF entities (dxf-page.ts gives the frame). Lines, polylines,
 * rectangles and clouds are LWPOLYLINEs; circles and arcs stay true CIRCLEs and
 * ARCs; curves and scallops are polylines through the curve; words are MTEXT
 * or TEXT; arrowheads are SOLIDs; a Dimension is its lines, ends and length as
 * text, not a DIMENSION entity, so it reads the same in every program.
 */

export type DxfShapeCtx = {
  /** A Viewport point to the file's coordinates (y flipped, scaled). */
  readonly to: (p: Point) => DxfPoint;
  /** A paper length to the file's units. */
  readonly len: (paperIn: number) => number;
  /** The Shape's layer, color, weight and dash. */
  readonly look: (shape: Shape, undashed?: boolean) => DxfLook;
  /** A Plot Layer id to its DXF layer name. */
  readonly layer: (layerId: string) => string;
  /** Canvas inches per real inch, for a Dimension's words; null with no scale. */
  readonly scale: number | null;
  /** Where the Page prints a Zone's name. */
  readonly zoneAt?: (shape: Shape) => Point | undefined;
};

/** Cap height of Arial against its type size: DXF text height is the height of a capital. */
export const CAP_SHARE = 0.72;

function cubicPoints(p0: Point, c1: Point, c2: Point, p1: Point, steps = 12): Point[] {
  const out: Point[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      xIn: u * u * u * p0.xIn + 3 * u * u * t * c1.xIn + 3 * u * t * t * c2.xIn + t * t * t * p1.xIn,
      yIn: u * u * u * p0.yIn + 3 * u * u * t * c1.yIn + 3 * u * t * t * c2.yIn + t * t * t * p1.yIn,
    });
  }
  return out;
}

/** A printed path's points, its curves walked in short straight steps. */
export function pathPoints(path: Pick<PrintPath, "start" | "segments">): Point[] {
  const pts: Point[] = [path.start];
  for (const seg of path.segments) {
    const from = pts[pts.length - 1]!;
    if (seg.kind === "L") pts.push(seg.to);
    else pts.push(...cubicPoints(from, seg.c1, seg.c2, seg.to));
  }
  return pts;
}

/** A Polyline with arcs as an LWPOLYLINE: the file's y runs up, so a mirror of the page, and each bulge turns the other way. */
function bulgedEntity(geom: PolylineGeom, shape: Shape, ctx: DxfShapeCtx): DxfEntity {
  const o = ctx.to({ xIn: 0, yIn: 0 });
  const x = ctx.to({ xIn: 1, yIn: 0 });
  const y = ctx.to({ xIn: 0, yIn: 1 });
  const flip = (x.x - o.x) * (y.y - o.y) - (x.y - o.y) * (y.x - o.x) < 0 ? -1 : 1;
  const bulges = (bulgesOf(geom) ?? []).map((b) => (b === 0 ? 0 : b * flip));
  return { ...ctx.look(shape), kind: "polyline", points: geom.points.map(ctx.to), closed: geom.closed && geom.points.length > 2, bulges };
}

/** A filled path: a SOLID when it has three or four corners (an arrowhead), else a solid HATCH. */
function filled(points: readonly DxfPoint[], look: DxfLook): DxfEntity {
  const { linetype: _drop, ...plain } = look;
  return points.length <= 4 ? { ...plain, kind: "solid", points } : { ...plain, kind: "hatch", rings: [points] };
}

function pathEntities(paths: readonly PrintPath[], shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  return paths.flatMap((path): DxfEntity[] => {
    const allLines = path.segments.every((seg) => seg.kind === "L");
    const pts = pathPoints(path).map(ctx.to);
    // A pen of changing width: each ring its own hatch, since a DXF hatch leaves holes where its rings cross.
    if (path.paint === "fill") return [pts, ...(path.rings ?? []).map((ring) => ring.map(ctx.to))].map((ring) => filled(ring, ctx.look(shape, true)));
    if (path.closed && pts.length > 2 && !allLines) {
      const first = pts[0]!;
      const last = pts[pts.length - 1]!;
      if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-9) pts.pop();
    }
    return [{ ...ctx.look(shape, path.undashed), kind: "polyline", points: pts, closed: path.closed }];
  });
}

/** A clockwise-on-screen arc (y down) from `startRad` through `sweep` as a DXF ARC (counterclockwise, y up). */
export function arcEntity(look: DxfLook, center: DxfPoint, r: number, startRad: number, sweep: number): DxfEntity {
  const deg = (rad: number): number => (((rad * 180) / Math.PI) % 360 + 360) % 360;
  return { ...look, kind: "arc", center, r, startDeg: deg(-startRad - Math.max(sweep, 0)), endDeg: deg(-startRad - Math.min(sweep, 0)) };
}

/** A closed Shape's Fill: a solid HATCH, or the Hatch's own pattern lines at the file's scale. */
function fillEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  const fill = fillOf(shape);
  if (fill.kind === "none") return [];
  const geom = shape.geom;
  const outer = fillRing(shape);
  if (!outer || outer.length < 3) return [];
  const holes = geom.kind === "polyline" ? (geom.holes ?? []) : [];
  const rings = [outer, ...holes].map((ring) => ring.map(ctx.to));
  const look: DxfLook = { layer: ctx.look(shape).layer, color: fill.color };
  if (fill.kind === "solid") return [{ ...look, kind: "hatch", rings }];
  const pattern = hatchPattern(fill.pattern);
  if (!pattern) return [{ ...look, kind: "hatch", rings }];
  const under: DxfEntity[] = fill.under ? [{ ...look, color: fill.under.color, kind: "hatch", rings }] : [];
  return [...under, { ...look, kind: "hatch", rings, pattern: { name: pattern.name, lines: pattern.lines, scale: ctx.len(fill.scale), angleDeg: fill.angleDeg } }];
}

/** Italic, underline and strikethrough, for the MTEXT's own codes. */
const marksOf = (geom: WordMarks): Pick<WordMarks, "italic" | "underline" | "strike"> => ({ ...(geom.italic ? { italic: true } : {}), ...(geom.underline ? { underline: true } : {}), ...(geom.strike ? { strike: true } : {}) });

/** A Text box's or Callout's words as MTEXT, hung from the spot in the box they keep to: its corner, side or middle. */
function wordsEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  const geom = shape.geom;
  if (geom.kind !== "text" && geom.kind !== "callout") return [];
  const out: DxfEntity[] = [];
  const { layer } = ctx.look(shape);
  if (drawsCloud(shape)) {
    // The bumps turn with the box.
    const middle = { xIn: geom.origin.xIn + geom.widthIn / 2, yIn: geom.origin.yIn + geom.heightIn / 2 };
    const deg = shapeTurnDeg(shape);
    out.push(...pathEntities(cloudPrintPaths(shape), shape, deg ? { ...ctx, to: (p) => ctx.to(turnPoint(p, deg, middle)) } : ctx));
  } else if (textBordered(geom)) {
    const o = geom.origin;
    const corners = [o, { xIn: o.xIn + geom.widthIn, yIn: o.yIn }, { xIn: o.xIn + geom.widthIn, yIn: o.yIn + geom.heightIn }, { xIn: o.xIn, yIn: o.yIn + geom.heightIn }];
    out.push({ ...ctx.look(shape, true), kind: "polyline", points: (turnsAsBox(shape) ? boxTurnCorners(shape) : corners).map(ctx.to), closed: true });
  }
  if (!geom.text.trim()) return out;
  const sizeIn = textSizeOf(geom) / 72;
  const side = textSideOf(geom);
  const row = textRowOf(geom);
  const turn = shapeTurnDeg(shape);
  const rotDeg = turn ? -turn : geom.kind === "text" && geom.rotDeg ? -geom.rotDeg : 0;
  const level = { xIn: geom.origin.xIn + (side === "center" ? geom.widthIn / 2 : side === "right" ? geom.widthIn - SHAPE_TEXT_PAD_X_IN : SHAPE_TEXT_PAD_X_IN), yIn: geom.origin.yIn + (row === "middle" ? geom.heightIn / 2 : row === "bottom" ? geom.heightIn - SHAPE_TEXT_PAD_Y_IN : SHAPE_TEXT_PAD_Y_IN) };
  const at = turn ? turnPoint(level, turn, { xIn: geom.origin.xIn + geom.widthIn / 2, yIn: geom.origin.yIn + geom.heightIn / 2 }) : level;
  // The words' own color, else a Text box's outline color and a Callout's navy (word-marks.ts).
  const color = wordsInk(shape as Shape & { geom: typeof geom });
  out.push({ layer, color, kind: "mtext", at: ctx.to(at), height: ctx.len(sizeIn * CAP_SHARE), width: ctx.len(Math.max(0.1, geom.widthIn - SHAPE_TEXT_PAD_X_IN * 2)), text: geom.text, ...marksOf(geom), attach: (row === "middle" ? 3 : row === "bottom" ? 6 : 0) + (side === "center" ? 2 : side === "right" ? 3 : 1), rotDeg });
  return out;
}

/** A Dimension as lines, its ends, and its length as TEXT turned along it. */
function dimensionEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  const geom = shape.geom;
  if (geom.kind !== "dimension") return [];
  const look = ctx.look(shape, true);
  const text = dimensionLabel(geom, ctx.scale);
  const fig = dimensionFigure(geom, text);
  const line = (a: Point, b: Point): DxfEntity => ({ ...look, kind: "line", a: ctx.to(a), b: ctx.to(b) });
  const out: DxfEntity[] = [...fig.lines, ...fig.ext].map(([a, b]) => line(a, b));
  for (const arc of fig.arcs) out.push(arcEntity(look, ctx.to(arc.c), ctx.len(arc.r), arc.startRad, arc.sweepRad));
  for (const mark of fig.marks) {
    if (mark.kind === "arrow") out.push(filled(mark.points.map(ctx.to), look));
    else if (mark.kind === "dot") out.push({ ...look, kind: "hatch", rings: [Array.from({ length: 16 }, (_, i) => ctx.to({ xIn: mark.at.xIn + mark.r * Math.cos((i * Math.PI) / 8), yIn: mark.at.yIn + mark.r * Math.sin((i * Math.PI) / 8) }))] });
    else out.push(line(mark.from, mark.to));
  }
  // DXF TEXT has no right-hand anchor here, so words ending at a leader go in by their width.
  const textAt = fig.textAnchor === "end" ? { xIn: fig.textAt.xIn - dimensionTextWidthIn(text, geom.textPt), yIn: fig.textAt.yIn } : fig.textAt;
  out.push({ layer: look.layer, color: shape.stroke.color, kind: "text", at: ctx.to(textAt), height: ctx.len((geom.textPt / 72) * CAP_SHARE), text, rotDeg: -fig.textDeg, align: fig.textAnchor ? "left" : "center" });
  return out;
}

/** A library symbol (furniture, a door swing drawn as a symbol): each part's outline, its fills as solid hatches. */
function symbolEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  const geom = shape.geom;
  if (geom.kind !== "symbol") return [];
  const map = symbolMapper(geom);
  const look = ctx.look(shape, true);
  const out: DxfEntity[] = [];
  for (const part of geom.parts) {
    type Sub = { start: Point; segments: PrintPath["segments"][number][]; closed: boolean };
    let current: Sub | null = null;
    const subs: Sub[] = [];
    for (const cmd of parseSymbolPath(part.d)) {
      if (cmd.c === "M") subs.push((current = { start: map(cmd.p[0], cmd.p[1]), segments: [], closed: false }));
      else if (cmd.c === "L" && current) current.segments.push({ kind: "L", to: map(cmd.p[0], cmd.p[1]) });
      else if (cmd.c === "C" && current) current.segments.push({ kind: "C", c1: map(cmd.p[0], cmd.p[1]), c2: map(cmd.p[2], cmd.p[3]), to: map(cmd.p[4], cmd.p[5]) });
      else if (cmd.c === "Z" && current) current.closed = true;
    }
    for (const sub of subs) {
      if (sub.segments.length === 0) continue;
      const pts = pathPoints(sub).map(ctx.to);
      if (part.fill === "ink" && sub.closed) out.push({ layer: look.layer, color: shape.stroke.color, kind: "hatch", rings: [pts] });
      if (part.stroke !== false) out.push({ ...look, kind: "polyline", points: pts, closed: sub.closed });
    }
  }
  return out;
}

/** A lettered line (—C—): its runs between the letters, and the letters as TEXT turned with it. */
function letteredEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] | null {
  const layout = letterLayoutOf(shape);
  if (!layout) return null;
  const look = ctx.look(shape);
  const out: DxfEntity[] = layout.runs.map((run) => ({ ...look, kind: "polyline", points: run.map(ctx.to), closed: false }));
  for (const label of layout.labels) {
    out.push({ layer: look.layer, color: shape.stroke.color, kind: "text", at: ctx.to(label.start), height: ctx.len((layout.sizePt / 72) * CAP_SHARE), text: layout.text, rotDeg: -label.angleDeg });
  }
  return out;
}

/** A cloud's revision triangle and number. */
function deltaEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  const delta = cloudDelta(shape);
  if (!delta) return [];
  const look = ctx.look(shape, true);
  return [
    { ...look, kind: "polyline", points: delta.points.map(ctx.to), closed: true },
    { layer: look.layer, color: shape.stroke.color, kind: "text", at: ctx.to(delta.textAt), height: ctx.len((delta.sizePt / 72) * CAP_SHARE), text: delta.label, align: "center" },
  ];
}

/** A Zone: its outline and its room name (and number) at the label point. */
function zoneEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] {
  const geom = shape.geom;
  if (geom.kind !== "zone" || geom.points.length < 3) return [];
  const look = ctx.look(shape);
  const out: DxfEntity[] = [{ ...look, kind: "polyline", points: geom.points.map(ctx.to), closed: true }];
  const label = zoneRoomLabel(geom);
  if (label.trim()) out.push({ layer: look.layer, color: shape.stroke.color, kind: "mtext", at: ctx.to(ctx.zoneAt?.(shape) ?? zoneLabelPoint(geom.points)), height: ctx.len((8 / 72) * CAP_SHARE), width: ctx.len(2), text: label, attach: 5 });
  return out;
}

/**
 * Every DXF entity for one Shape, or null for a kind the file can't carry (a picture, a Wipeout).
 * Walls go through wallEntities, all of a layer's walls at once, so their corners join.
 */
export function shapeEntities(shape: Shape, ctx: DxfShapeCtx): DxfEntity[] | null {
  const geom = shape.geom;
  if (shape.wipeout || geom.kind === "image") return null;
  if (geom.kind === "divider" || geom.kind === "wall") return [];
  if (geom.kind === "dimension") return dimensionEntities(shape, ctx);
  if (geom.kind === "symbol") return symbolEntities(shape, ctx);
  if (geom.kind === "zone") return zoneEntities(shape, ctx);
  const out = fillEntities(shape, ctx);
  const lettered = letteredEntities(shape, ctx);
  if (lettered) return [...out, ...lettered];
  if (geom.kind === "circle" && shape.border !== "cloud") {
    out.push({ ...ctx.look(shape), kind: "circle", center: ctx.to({ xIn: geom.cx, yIn: geom.cy }), r: ctx.len(geom.r) });
  } else if (geom.kind === "arc") {
    let sweep = geom.endRad - geom.startRad;
    if (sweep <= 0) sweep += Math.PI * 2;
    out.push(arcEntity(ctx.look(shape), ctx.to({ xIn: geom.cx, yIn: geom.cy }), ctx.len(geom.r), geom.startRad, sweep));
  } else {
    let paths = shapePrintPaths(shape);
    // A Text box or Callout outlines its box only with a border; wordsEntities draws that one.
    if (geom.kind === "text" || geom.kind === "callout") paths = paths.slice(0, -1);
    if (geom.kind === "polyline" && geom.region === "hatch") paths = [];
    // A Polyline with arc segments stays one LWPOLYLINE with its bulges, as AutoCAD keeps it.
    if (geom.kind === "polyline" && geom.region !== "hatch" && hasArcs(geom) && paths.length === 1) out.push(bulgedEntity(geom, shape, ctx));
    else out.push(...pathEntities(paths, shape, ctx));
  }
  out.push(...wordsEntities(shape, ctx), ...deltaEntities(shape, ctx));
  return out;
}

/** One layer's Walls as their joined outlines (rooms left open), each Fill over them, and each door and window mark. */
export function wallEntities(walls: readonly Shape[], ctx: DxfShapeCtx): DxfEntity[] {
  const own = walls.filter((shape): shape is Shape & { readonly geom: WallGeom } => shape.geom.kind === "wall");
  const first = own[0];
  if (!first) return [];
  const outline = wallOutline(own.map((shape) => ({ id: shape.id, geom: shape.geom, paint: { kind: "none" as const } })));
  const look = ctx.look(first);
  const fill = fillOf(first);
  const out: DxfEntity[] = [];
  for (const body of outline.bodies) {
    const rings = body.rings.map((ring) => ring.map(ctx.to));
    if (fill.kind === "solid") out.push({ layer: look.layer, color: fill.color, kind: "hatch", rings });
    for (const ring of rings) out.push({ ...look, kind: "polyline", points: ring, closed: true });
  }
  for (const shape of own) {
    for (const opening of shape.geom.openings) {
      const markLook: DxfLook = { ...ctx.look(shape, true), layer: ctx.layer(opening.layerId) };
      for (const mark of openingMarks(shape.geom, opening)) {
        if (mark.kind === "line") out.push({ ...markLook, kind: "line", a: ctx.to(mark.a), b: ctx.to(mark.b) });
        else if (mark.kind === "panel") out.push({ ...markLook, kind: "polyline", points: mark.points.map(ctx.to), closed: true });
        else out.push(arcEntity(markLook, ctx.to({ xIn: mark.cx, yIn: mark.cy }), ctx.len(mark.r), mark.startRad, mark.sweepRad));
      }
    }
  }
  return out;
}
