import { ellipseInBox, ellipseRing, isEllipse, type EllipseGeom } from "./ellipse.ts";
import { isGridHead, type GridHead } from "./drawing-geometry.ts";
import { annotationTools } from "./annotationTools.ts";
import { parsePlacedMark, type PlacedMark } from "./placed-marks.ts";
import { parseMarkFacts, type MarkFacts } from "./mark-facts.ts";
import { parseTextBackground, type TextBackground } from "./text-background.ts";
import { parseFillStyle, type FillStyle } from "./fill-style.ts";
import { cleanBump, cloudOutline, cloudRing } from "./cloud.ts";
import { cleanLetters } from "./letter-line.ts";
import { parseWordMarks, type WordMarks } from "./word-marks.ts";
import { parseInk } from "./pen-type.ts";
import { calloutFollowing } from "./callout-bend.ts";
import { isCalloutHead, type CalloutHead } from "./callout-head.ts";
import { cleanByLayer, type ByLayer } from "./layer-style.ts";
import { parseTextSize, TEXT_SIZE_MAX_PT, TEXT_SIZE_MIN_PT } from "./text-size.ts";
import { fitTextGeom, shapeTextHeightIn, textHugsWords, SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import { dimensionOutline, dimensionSegments, isUnknownDimension, mapDimension, parseDimensionGeom, type DimensionGeom } from "./dimension.ts";
import { distanceToPolyline, flattenCubics, parseCubics, type Cubic } from "./ink.ts";
import { distanceToBulged, hasArcs, mappedBulges, parseBulges, polylinePath } from "./polyline-arcs.ts";
import { LAYER_SHAPES, shapeLayerFor } from "./layers.ts";
import {
  arcBbox,
  circleFrom2Points,
  circleFrom3Points,
  distance,
  MIN_SEGMENT_IN,
  nearestOnArc,
  normalizeAngle,
  pointOnCircle,
  requireFinite,
  requirePoint,
  samePoint,
  sweepCcw,
  type Point,
} from "./geom.ts";
import { viewportBoxInches, type Sheet, offCanvas } from "./sheet.ts";
import { mapWallGeom, parseWallGeom, setWallEnd, type WallGeom } from "./walls.ts";
import { parseDividerGeom, parseZoneGeom, type DividerGeom, type ZoneGeom } from "./zones.ts";
import { parseMatchLineGeom, type MatchLineGeom } from "./match-lines.ts";
import { distanceToSymbol, mapSymbolGeom, parseSymbolGeom, symbolContainsPoint, symbolCorners, type SymbolGeom } from "./symbols.ts";

export type { Cubic } from "./ink.ts";

export type { Point } from "./geom.ts";

export const TEST_SHAPE_IN = 0.4;
export const MIN_SHAPE_IN = 0.08;
export const MAX_SHAPE_IN = 48;
export const DEFAULT_WEIGHT_IN = 0.015;
export const MIN_WEIGHT_IN = 0.004;
/** Survey's thickest line, 50 pt, on 11x17: the Page is drawn 24/11 the size it prints there. Rounded up a hair, so 50 pt itself always fits. */
export const MAX_WEIGHT_IN = 1.5152;
export const DEFAULT_ARROW_IN = 0.18;
export const DEFAULT_DASH = [0.08, 0.05] as const;

export type StrokeStyle = {
  readonly weightIn: number;
  readonly dash: readonly number[];
  readonly color: string;
  /** 0 to 1; absent is fully opaque (UI audit 20). */
  readonly opacity?: number;
  /** Letters set into a line or polyline, as —C— or —FO— (letter-line.ts). Absent means a plain line. */
  readonly letters?: string;
  /** "multiply": a Highlighter's ink, laid over the plan so its lines and words stay dark under it. Absent is plain paint. */
  readonly blend?: "multiply";
  /** How wide a cloud line's bumps are, inches of the Page (cloud-bump.ts). Absent is 28/72. */
  readonly bumpIn?: number;
  /** The parts that follow the Shape's Layer (layer-style.ts); their values stay baked in here. Absent: none do. */
  readonly byLayer?: ByLayer;
};

/** The Highlighter's ink (Okular, Xournal++ and PDF.js all have one): wide, yellow, see-through, multiplied over the plan. */
const highlight = annotationTools.highlighter;
export const HIGHLIGHTER_STROKE: StrokeStyle = {
  weightIn: highlight.strokeWidth / 72,
  dash: [],
  color: highlight.strokeColor,
  opacity: highlight.strokeOpacity / 100,
  blend: "multiply",
};

/** How a head that is on is drawn. Missing means solid, as version 2 drew them. */
/** `vShape` is Survey's open arrow of two strokes, the one a drawn Arrow starts with. */
export type HeadStyle = "solid" | "vShape" | "openTriangle" | "openCircle" | GridHead;

export type Arrowheads = {
  readonly start: boolean;
  readonly end: boolean;
  readonly sizeIn: number;
  readonly startStyle?: HeadStyle;
  readonly endStyle?: HeadStyle;
};

export function isHeadStyle(value: unknown): value is HeadStyle {
  return value === "solid" || value === "vShape" || value === "openTriangle" || value === "openCircle" || isGridHead(value);
}

/** `box` fills the box between two corners, as Survey's Ellipse does (ellipse.ts); the rest draw a true circle. */
export type CircleConstruction = "box" | "radius" | "diameter" | "2point" | "3point";
export type ArcConstruction = "3point" | "cse";

/**
 * A line or arrow end glued to a box: where it sits from the box's top-left
 * corner, so it follows when the box moves (line-glue.ts). `shapeId` is a Text
 * box or Rectangle on the Sheet, or a riser closet's anchor key
 * (`riser/<closet key>`, recipes/anchors.ts).
 */
export type LineGlue = { readonly shapeId: string; readonly dxIn: number; readonly dyIn: number };

export type LineGeom = {
  readonly kind: "line";
  readonly a: Point;
  readonly b: Point;
  readonly mid: Point | null;
  /** Survey's bend: the line curves through `mid`. Absent: `mid` is a corner. */
  readonly curved?: true;
  readonly aGlue?: LineGlue;
  readonly bGlue?: LineGlue;
};

export type ArrowGeom = {
  readonly kind: "arrow";
  readonly a: Point;
  readonly b: Point;
  readonly mid: Point | null;
  /** Survey's bend: the shaft curves through `mid`. Absent: `mid` is a corner. */
  readonly curved?: true;
  readonly heads: Arrowheads;
  readonly aGlue?: LineGlue;
  readonly bGlue?: LineGlue;
};

/**
 * A closed Polyline's fill (trace.ts): gray or hatch marks a traced building,
 * white blanks a courtyard drawn over it. Missing means no fill, as before.
 */
export type PolylineFill = "gray" | "hatch" | "white";
export const POLYLINE_FILLS: readonly PolylineFill[] = ["gray", "hatch", "white"];

export function parsePolylineFill(value: unknown): PolylineFill | undefined {
  return value === "gray" || value === "hatch" || value === "white" ? value : undefined;
}

export type PolylineGeom = {
  readonly kind: "polyline";
  readonly points: readonly Point[];
  readonly closed: boolean;
  readonly fill?: PolylineFill;
  /** "osm": a starter outline from OpenStreetMap (map-sources.ts); it prints a credit beside it. */
  readonly source?: "osm";
  /**
   * "hatch": a fill region the Hatch tool made by clicking inside lines
   * (hatch-fill.ts). It shows its Fill only, no outline, as AutoCAD's hatch.
   */
  readonly region?: "hatch";
  /**
   * A hatch region's edges: the ids of the Shapes it was traced from ("walls" for Wall faces). When one of them
   * changes, the region is traced again inside its new edges, as AutoCAD's associative hatch (hatch-fill.ts
   * followBoundHatches). Absent: the region stays as drawn.
   */
  readonly boundBy?: readonly string[];
  /** A closed region's other rings (even-odd): an island left empty inside it, or, in ink the eraser cut, another piece beside it. */
  readonly holes?: readonly (readonly Point[])[];
  /**
   * Arc segments (polyline-arcs.ts): one bulge per point for the segment that
   * leaves it, tan(θ/4) as DXF keeps it. Absent: every segment is straight.
   */
  readonly bulges?: readonly number[];
};

export type RectGeom = {
  readonly kind: "rectangle";
  readonly a: Point;
  readonly b: Point;
};

export type CircleGeom = {
  readonly kind: "circle";
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly construction: CircleConstruction;
};

export type ArcGeom = {
  readonly kind: "arc";
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly startRad: number;
  readonly endRad: number;
  readonly construction: ArcConstruction;
};

export type PenGeom = {
  readonly kind: "pen";
  readonly points: readonly Point[];
  /** Pro or Calligraphy, with the share of the width at each point (pen-type.ts). Absent is Basic. */
  readonly pen?: "pro" | "calligraphy";
  readonly widths?: readonly number[];
};

export type CurveGeom = {
  readonly kind: "curve";
  readonly cubics: readonly Cubic[];
  /** Drawn with the Spline tool: it shows AutoCAD's fit point grips (vertex-edit.ts). A Freehand stroke has none. */
  readonly spline?: true;
  /** Survey's Ellipse: four arcs that close (ellipse.ts). It has an inside, so it takes a Fill and a cloud border. */
  readonly ellipse?: true;
};

export type CloudGeom = {
  readonly kind: "cloud";
  readonly a: Point;
  readonly b: Point;
  /** Its own corners once one was dragged on its own; `a` and `b` stay its box. */
  readonly points?: readonly Point[];
};

export type TextGeom = {
  readonly kind: "text";
  readonly origin: Point;
  readonly widthIn: number;
  readonly heightIn: number;
  readonly text: string;
  readonly background?: TextBackground;
  /** Its own type size, canvas points (text-size.ts). Absent: 9.82 canvas pt (SHAPE_TEXT_PT), as every Text box saved before UI audit 21. */
  readonly sizePt?: number;
  /** Where the words sit. Absent: centered when it has a size (a closet's tag, "MDF (120)"), else left (text-size.ts `textCentered`). */
  readonly align?: TextSide;
  /** Up and down in the box. Absent: the middle when centered, else the top (text-size.ts `textRowOf`). */
  readonly valign?: TextRow;
  /** "regular": a plan note's plain face, as Schneider sets it (UI audit 22). Absent: bold, as every box saved before and a closet's tag. */
  readonly weight?: "regular";
  /**
   * Words lifted off a page Plot drew (Detach, recipes/detach.ts): set as the page
   * set them, in this face and the stroke's color, from the box's left, with no
   * halo but their own (`halo`). Absent: bold, centered when it has a size, as every Text box.
   */
  readonly face?: TextFace;
  /** With `face`: the words turned this many degrees clockwise about their first letter's baseline (a label up a wire). */
  readonly rotDeg?: number;
  /** With `face`: the page's own typeface (a detail page's Calibri). Absent: the app's print face (Arial's twin). */
  readonly family?: TextFamily;
  /** With `face`: a white edge breaks the line behind the words, as the page set them (a wire's color up its wire). */
  readonly halo?: true;
  /** With `face`: the words set narrower or wider than the face, as the page squeezed them into a cell: 0.8 is 80 percent. */
  readonly stretch?: number;
} & WordMarks;

export type TextSide = "left" | "center" | "right";

export function isTextSide(value: unknown): value is TextSide {
  return value === "left" || value === "center" || value === "right";
}

/** Up and down in the box. A job file's `style.valign` has the same three words. */
export type TextRow = "top" | "middle" | "bottom";

export function isTextRow(value: unknown): value is TextRow {
  return value === "top" || value === "middle" || value === "bottom";
}

export type TextFace = "regular" | "bold" | "narrow";
const TEXT_FACES: readonly TextFace[] = ["regular", "bold", "narrow"];
/** The typefaces a page Plot draws sets words in (paper-fonts: Carlito, Liberation Sans, DejaVu Sans). */
export type TextFamily = "calibri" | "arial" | "verdana";
const TEXT_FAMILIES: readonly TextFamily[] = ["calibri", "arial", "verdana"];

/** One more arrow off a Callout's box: its tip, and a bend point if it has one. */
export type CalloutLeader = { readonly tip: Point; readonly knee?: Point };

export type CalloutGeom = {
  readonly kind: "callout";
  readonly tip: Point;
  /** The leader's one bend point (Survey's knee). Absent is a straight leader. */
  readonly knee?: Point;
  /**
   * Its other arrows, one note pointing at several things (AutoCAD's MLEADER Add leader). Each leaves
   * the box edge nearest its own tip. Absent: the one arrow every Callout saved before has.
   */
  readonly more?: readonly CalloutLeader[];
  /**
   * A closet tag whose arrow aims into the room: the spot cables measure to, apart from the tip
   * (`closetTagPoint`). Absent: they measure to the tip.
   */
  readonly measure?: Point;
  readonly origin: Point;
  readonly widthIn: number;
  readonly heightIn: number;
  readonly text: string;
  readonly background?: TextBackground;
  /** Its own type size, canvas points (text-size.ts). Absent: 9.82 canvas pt (SHAPE_TEXT_PT). */
  readonly sizePt?: number;
  /** "regular": a plan note's plain face (UI audit 22). Absent: bold, as every Callout saved before. */
  readonly weight?: "regular";
  /** Which side of the box the words keep to. Absent: left. */
  readonly align?: TextSide;
  /** Up and down in the box. Absent: the top. */
  readonly valign?: TextRow;
  /** What its arrows have at the tip (callout-head.ts). Absent: the filled arrowhead. */
  readonly head?: CalloutHead;
} & WordMarks;

export type ShapeGeom =
  | LineGeom
  | ArrowGeom
  | PolylineGeom
  | RectGeom
  | CircleGeom
  | ArcGeom
  | PenGeom
  | CurveGeom
  | CloudGeom
  | TextGeom
  | CalloutGeom
  | DimensionGeom
  | WallGeom
  | ZoneGeom
  | DividerGeom
  | MatchLineGeom
  | SymbolGeom
  | ImageGeom;

/**
 * A picture lifted off a page Plot drew (Detach): a detail page's photo of a
 * typical, kept with its own bytes so it moves and prints as one box.
 */
export type ImageGeom = {
  readonly kind: "image";
  readonly a: Point;
  readonly b: Point;
  readonly mimeType: "image/jpeg" | "image/png";
  readonly bytesBase64: string;
  readonly widthPx: number;
  readonly heightPx: number;
};

export type Shape = {
  readonly id: string;
  readonly layerId: string;
  readonly stroke: StrokeStyle;
  readonly geom: ShapeGeom;
  /**
   * A cloud border on a rectangle, a closed polygon or a circle (cloud-border.ts),
   * Survey's way. Absent is the plain line.
   */
  readonly border?: "cloud";
  /**
   * A closed Shape's Fill: None, Solid or a Hatch, each in its own color (fill-style.ts).
   * Absent reads the old look: a Polyline's geom.fill, a Wall's geom.fill, or none.
   */
  readonly fill?: FillStyle;
  /**
   * The revision a cloud marks, printed in its delta triangle (cloud-delta.ts).
   * A new cloud takes the Sheet's current revision; blank prints no triangle.
   */
  readonly revision?: string;
  /**
   * On a page Plot draws: the item it was drawn over and its offset from that item's corner,
   * so it follows the item when the page reflows (recipes/anchors.ts). Absent elsewhere.
   */
  readonly anchor?: ShapeAnchor;
  /**
   * How far the Shape has turned, in degrees, Survey's `angle`: the points are
   * stored turned, and this keeps the box round them turned too, so the
   * selection box and its handles turn with the Shape (shape-frame below).
   * Absent is upright. Only kinds whose turn is exact keep one (`keepsTurn`).
   */
  readonly turnDeg?: number;
  /**
   * Where the Shape turns about, Visio's LocPinX/LocPinY: shares of its box in
   * its own turned frame (`shapeFrame`), so it rides along as the Shape moves,
   * grows and turns. Absent is the middle.
   */
  readonly pin?: ShapePin;
  /** A Wipeout (wipeout.ts): it hides the plan under it, paints at the back, and its outline never prints. */
  readonly wipeout?: true;
} & MarkFacts & PlacedMark;

/** A Shape's pin as shares of its framed box (0.5, 0.5 is the middle). */
export type ShapePin = { readonly fx: number; readonly fy: number };

/** "detail/typical:<id>" (a detail column) or "riser/closet:<id>" (a closet box), and the offset in inches. */
export type ShapeAnchor = { readonly key: string; readonly dxIn: number; readonly dyIn: number };

function parseAnchor(value: unknown): { anchor?: ShapeAnchor } {
  if (!isRecord(value) || typeof value.key !== "string" || !value.key) return {};
  const { dxIn, dyIn } = value;
  if (typeof dxIn !== "number" || typeof dyIn !== "number" || !Number.isFinite(dxIn) || !Number.isFinite(dyIn)) return {};
  return { anchor: { key: value.key, dxIn, dyIn } };
}

export type Box = {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

export function defaultStroke(partial?: Partial<StrokeStyle>): StrokeStyle {
  const weightIn = partial?.weightIn ?? DEFAULT_WEIGHT_IN;
  if (typeof weightIn !== "number" || !Number.isFinite(weightIn) || weightIn <= 0) {
    throw new Error("Type a line weight");
  }
  if (weightIn < MIN_WEIGHT_IN) {
    throw new Error("Line weight is too thin");
  }
  if (weightIn > MAX_WEIGHT_IN) {
    throw new Error("Line weight is too heavy");
  }
  const dash = (partial?.dash ?? []).map((item, index) => {
    if (typeof item !== "number" || !Number.isFinite(item) || item < 0) {
      throw new Error("Each dash length needs a number of 0 or more.");
    }
    return item;
  });
  const color = typeof partial?.color === "string" && partial.color.trim() ? partial.color.trim() : "#16324f";
  const opacity = partial?.opacity;
  if (opacity !== undefined && (typeof opacity !== "number" || !Number.isFinite(opacity) || opacity < 0 || opacity > 1)) {
    throw new Error("Opacity runs from 0 to 100 percent.");
  }
  const letters = cleanLetters(partial?.letters);
  const byLayer = cleanByLayer(partial?.byLayer);
  const bumpIn = cleanBump(partial?.bumpIn);
  return { weightIn, dash, color, ...(opacity !== undefined && opacity < 1 ? { opacity: Math.round(opacity * 100) / 100 } : {}), ...(letters ? { letters } : {}), ...(partial?.blend === "multiply" ? { blend: "multiply" as const } : {}), ...(bumpIn !== undefined ? { bumpIn } : {}), ...(byLayer ? { byLayer } : {}) };
}

export function defaultHeads(partial?: Partial<Arrowheads>): Arrowheads {
  const sizeIn = partial?.sizeIn ?? DEFAULT_ARROW_IN;
  if (typeof sizeIn !== "number" || !Number.isFinite(sizeIn) || sizeIn <= 0) {
    throw new Error("Type an arrowhead size");
  }
  return {
    start: partial?.start === true,
    end: partial?.end !== false,
    sizeIn,
    ...(isHeadStyle(partial?.startStyle) && partial.startStyle !== "solid" ? { startStyle: partial.startStyle } : {}),
    ...(isHeadStyle(partial?.endStyle) && partial.endStyle !== "solid" ? { endStyle: partial.endStyle } : {}),
  };
}

export function shapeBox(shape: Shape): Box {
  return padBox(geomBox(shape.geom), Math.max(shape.stroke.weightIn / 2, 0.02));
}

export function geomBox(geom: ShapeGeom): Box {
  if (geom.kind === "circle") {
    return {
      xIn: geom.cx - geom.r,
      yIn: geom.cy - geom.r,
      widthIn: geom.r * 2,
      heightIn: geom.r * 2,
    };
  }
  if (geom.kind === "arc") {
    return arcBbox(geom.cx, geom.cy, geom.r, geom.startRad, geom.endRad);
  }
  // A ring can lie outside the first one: ink the eraser cut in pieces.
  const pts = geom.kind === "polyline" ? (geom.holes ? [...polylinePath(geom), ...geom.holes.flat()] : polylinePath(geom)) : geomPoints(geom);
  const xs = pts.map((point) => point.xIn);
  const ys = pts.map((point) => point.yIn);
  const xIn = Math.min(...xs);
  const yIn = Math.min(...ys);
  return {
    xIn,
    yIn,
    widthIn: Math.max(MIN_SEGMENT_IN, Math.max(...xs) - xIn),
    heightIn: Math.max(MIN_SEGMENT_IN, Math.max(...ys) - yIn),
  };
}

const CURVE_STEPS = 32;

/**
 * The points a Line or an Arrow runs through. A curved one is Survey's quadratic that passes
 * through its middle point (lineGeometry.js `getCurvedPath`), as fine chords, so the desk, the
 * PDF, picks and trims all read the same line.
 */
export function lineRun(geom: LineGeom | ArrowGeom): Point[] {
  const { a, b, mid } = geom;
  if (!mid) return [a, b];
  if (!geom.curved) return [a, mid, b];
  const c = { xIn: 2 * mid.xIn - (a.xIn + b.xIn) / 2, yIn: 2 * mid.yIn - (a.yIn + b.yIn) / 2 };
  const at = (t: number): Point => ({
    xIn: (1 - t) * (1 - t) * a.xIn + 2 * (1 - t) * t * c.xIn + t * t * b.xIn,
    yIn: (1 - t) * (1 - t) * a.yIn + 2 * (1 - t) * t * c.yIn + t * t * b.yIn,
  });
  return [a, ...Array.from({ length: CURVE_STEPS - 1 }, (_, i) => at((i + 1) / CURVE_STEPS)), b];
}

/** The point an arrowhead is aimed from at each end: the run's next point, or, on a curve, back along the curve's own lean. */
export function headFrom(geom: LineGeom | ArrowGeom, end: ShapeEnd): Point {
  const { a, b, mid } = geom;
  const to = end === "b" ? b : a;
  const other = end === "b" ? a : b;
  if (!mid) return other;
  if (!geom.curved) return mid;
  const cx = 2 * mid.xIn - (a.xIn + b.xIn) / 2;
  const cy = 2 * mid.yIn - (a.yIn + b.yIn) / 2;
  const lean = Math.hypot(cx - to.xIn, cy - to.yIn);
  if (lean < 1e-9) return other;
  const far = Math.max(Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn), lean);
  return { xIn: to.xIn + ((cx - to.xIn) / lean) * far, yIn: to.yIn + ((cy - to.yIn) / lean) * far };
}

/** A run cut `d` short of its last point, following the run, so an arrowhead sits on the end of a curve. */
export function runShortOfEnd(run: readonly Point[], d: number): Point[] {
  const out = [...run];
  let left = d;
  while (out.length >= 2) {
    const to = out[out.length - 1]!;
    const from = out[out.length - 2]!;
    const len = Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn);
    if (len > left || out.length === 2) {
      const t = len > 0 ? Math.max(0, 1 - left / len) : 0;
      out[out.length - 1] = { xIn: from.xIn + (to.xIn - from.xIn) * t, yIn: from.yIn + (to.yIn - from.yIn) * t };
      return out;
    }
    left -= len;
    out.pop();
  }
  return out;
}

export function geomPoints(geom: ShapeGeom): Point[] {
  switch (geom.kind) {
    case "line":
    case "arrow":
      return lineRun(geom);
    case "polyline":
      return [...geom.points];
    case "rectangle":
    case "image":
      return rectCorners(geom.a, geom.b);
    case "circle":
      return [
        { xIn: geom.cx, yIn: geom.cy },
        { xIn: geom.cx + geom.r, yIn: geom.cy },
      ];
    case "arc":
      return [
        { xIn: geom.cx, yIn: geom.cy },
        { xIn: geom.cx + Math.cos(geom.startRad) * geom.r, yIn: geom.cy + Math.sin(geom.startRad) * geom.r },
        { xIn: geom.cx + Math.cos(geom.endRad) * geom.r, yIn: geom.cy + Math.sin(geom.endRad) * geom.r },
      ];
    case "pen":
      return [...geom.points];
    case "curve":
      return flattenCubics(geom.cubics);
    case "cloud":
      return cloudOutline(geom.a, geom.b, geom.points);
    case "text":
      return textCorners(geom);
    case "dimension":
      return dimensionOutline(geom);
    case "wall":
    case "divider":
    case "matchline":
      return [geom.a, geom.b];
    case "zone":
      return [...geom.points];
    case "symbol":
      return symbolCorners(geom);
    case "callout":
      return [
        geom.tip,
        ...(geom.knee ? [geom.knee] : []),
        ...(geom.more ?? []).flatMap((leader) => (leader.knee ? [leader.tip, leader.knee] : [leader.tip])),
        geom.origin,
        { xIn: geom.origin.xIn + geom.widthIn, yIn: geom.origin.yIn + geom.heightIn },
      ];
  }
}

export function geomSegments(geom: ShapeGeom): [Point, Point][] {
  if (geom.kind === "dimension") {
    return dimensionSegments(geom);
  }
  if (geom.kind === "wall" || geom.kind === "divider" || geom.kind === "matchline") {
    return [[geom.a, geom.b]];
  }
  if (geom.kind === "zone" || geom.kind === "symbol") {
    const ring = geom.kind === "zone" ? geom.points : symbolCorners(geom);
    return ring.map((point, index): [Point, Point] => [point, ring[(index + 1) % ring.length]!]);
  }
  if (geom.kind === "line" || geom.kind === "arrow") {
    const run = lineRun(geom);
    return run.slice(1).map((point, index): [Point, Point] => [run[index]!, point]);
  }
  if (geom.kind === "polyline" && hasArcs(geom)) {
    // Arcs as fine chords, for picks, trims and fences; snaps read the true arcs (snap.ts).
    const ring = polylinePath(geom);
    const ends = geom.closed ? [...ring, ring[0]!] : ring;
    return ends.slice(1).map((b, i): [Point, Point] => [ends[i]!, b]);
  }
  if (geom.kind === "polyline") {
    const segs: [Point, Point][] = [];
    for (let i = 0; i < geom.points.length - 1; i += 1) {
      const a = geom.points[i];
      const b = geom.points[i + 1];
      if (a && b) {
        segs.push([a, b]);
      }
    }
    if (geom.closed && geom.points.length >= 2) {
      const first = geom.points[0];
      const last = geom.points[geom.points.length - 1];
      if (first && last) {
        segs.push([last, first]);
      }
    }
    return segs;
  }
  if (geom.kind === "rectangle" || geom.kind === "image") {
    const corners = rectCorners(geom.a, geom.b);
    return [
      [corners[0]!, corners[1]!],
      [corners[1]!, corners[2]!],
      [corners[2]!, corners[3]!],
      [corners[3]!, corners[0]!],
    ];
  }
  if (geom.kind === "pen" || geom.kind === "curve" || geom.kind === "cloud") {
    const pts = geom.kind === "pen" ? geom.points : geom.kind === "curve" ? flattenCubics(geom.cubics) : cloudOutline(geom.a, geom.b, geom.points);
    const segs: [Point, Point][] = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      if (a && b) {
        segs.push([a, b]);
      }
    }
    if (geom.kind === "cloud" && pts.length >= 2) {
      segs.push([pts[pts.length - 1]!, pts[0]!]);
    }
    return segs;
  }
  if (geom.kind === "text" || geom.kind === "callout") {
    const corners = geom.kind === "text" ? textCorners(geom) : rectCorners(geom.origin, { xIn: geom.origin.xIn + geom.widthIn, yIn: geom.origin.yIn + geom.heightIn });
    const segs: [Point, Point][] = [
      [corners[0]!, corners[1]!],
      [corners[1]!, corners[2]!],
      [corners[2]!, corners[3]!],
      [corners[3]!, corners[0]!],
    ];
    if (geom.kind === "callout") {
      for (const run of calloutLeaderRuns(geom)) {
        for (let i = 0; i < run.length - 1; i += 1) segs.push([run[i]!, run[i + 1]!]);
      }
    }
    return segs;
  }
  return [];
}

/**
 * Where the leader leaves the box: the box edge nearest its bend point, or
 * nearest the tip with no bend (Survey's calloutGeometry: line 1 snaps to the
 * edge nearest the knee).
 */
export function calloutAnchor(geom: CalloutGeom): Point {
  const toward = calloutKnee(geom) ?? geom.tip;
  const x = Math.min(Math.max(toward.xIn, geom.origin.xIn), geom.origin.xIn + geom.widthIn);
  const y = Math.min(Math.max(toward.yIn, geom.origin.yIn), geom.origin.yIn + geom.heightIn);
  return { xIn: x, yIn: y };
}

/** The box a Text or a Callout's words sit in, without its arrow. */
export function textBoxOf(geom: TextGeom | CalloutGeom): Box {
  return { xIn: geom.origin.xIn, yIn: geom.origin.yIn, widthIn: geom.widthIn, heightIn: geom.heightIn };
}

/** A Callout whose words' box is `box`: the tips stay where they are, and a bend he never moved follows the box, as in Survey. */
export function calloutWithBox(geom: CalloutGeom, box: Box): CalloutGeom {
  return fitTextGeom(calloutFollowing(geom, { ...geom, origin: { xIn: box.xIn, yIn: box.yIn }, widthIn: Math.max(MIN_SHAPE_IN, box.widthIn), heightIn: Math.max(MIN_SHAPE_IN, box.heightIn) }));
}

/**
 * Every leader a Callout draws, each a run from its tip, through its bend point if it has one, to the
 * box edge nearest that bend or tip: its first leader, then each of `more`. The desk, the PDF and
 * picking all draw from this, so an extra arrow looks and picks the same as the first.
 */
export function calloutLeaderRuns(geom: CalloutGeom): Point[][] {
  const { knee: _knee, more: _more, ...base } = geom;
  return [geom, ...(geom.more ?? [])].map((leader) => {
    const one: CalloutGeom = { ...base, tip: leader.tip, ...(leader.knee ? { knee: leader.knee } : {}) };
    const knee = calloutKnee(one);
    return knee ? [one.tip, knee, calloutAnchor(one)] : [one.tip, calloutAnchor(one)];
  });
}

/** A Callout's extra arrows with every point moved by `map`, ready to spread into the moved Callout. */
export function mapCalloutMore(geom: CalloutGeom, map: (point: Point) => Point): { more?: CalloutLeader[] } {
  if (!geom.more?.length) return {};
  return { more: geom.more.map((leader) => ({ tip: map(leader.tip), ...(leader.knee ? { knee: map(leader.knee) } : {}) })) };
}

/** Closer than this to the tip or inside the box, a bend point draws as a straight leader (Survey's bad-knee rule). */
export const KNEE_CLEAR_IN = 0.04;

/** The bend the leader draws through, or null when there is none or it sits where it can't bend the line. */
export function calloutKnee(geom: CalloutGeom): Point | null {
  const knee = geom.knee;
  if (!knee) return null;
  const inside = knee.xIn > geom.origin.xIn - KNEE_CLEAR_IN && knee.xIn < geom.origin.xIn + geom.widthIn + KNEE_CLEAR_IN && knee.yIn > geom.origin.yIn - KNEE_CLEAR_IN && knee.yIn < geom.origin.yIn + geom.heightIn + KNEE_CLEAR_IN;
  if (inside || Math.hypot(knee.xIn - geom.tip.xIn, knee.yIn - geom.tip.yIn) < KNEE_CLEAR_IN) return null;
  return knee;
}

/**
 * A Text box's four corners as it shows: words lifted off a page and turned up
 * a wire (Detach) turn about their first letter's baseline, clockwise, as the
 * desk and the PDF set them (draw-ui.ts liftedTurn, print-shapes.ts).
 */
/** The box a Shape shows in: a turned label's turned words, else its own box. A pick's frame and its grips read it (UI audit 13). */
export function shownBox(shape: Shape): Box {
  const geom = shape.geom;
  if (turnsAsBox(shape)) {
    const pts = boxTurnCorners(shape);
    const xs = pts.map((p) => p.xIn);
    const ys = pts.map((p) => p.yIn);
    return { xIn: Math.min(...xs), yIn: Math.min(...ys), widthIn: Math.max(...xs) - Math.min(...xs), heightIn: Math.max(...ys) - Math.min(...ys) };
  }
  if (geom.kind !== "text" || !geom.face || !geom.rotDeg) return shapeBox(shape);
  const pts = textCorners(geom);
  const xs = pts.map((p) => p.xIn);
  const ys = pts.map((p) => p.yIn);
  return { xIn: Math.min(...xs), yIn: Math.min(...ys), widthIn: Math.max(...xs) - Math.min(...xs), heightIn: Math.max(...ys) - Math.min(...ys) };
}

/** A Picture or a Text box that stands turned: it keeps its upright box and turns about its middle by `turnDeg`. */
export function turnsAsBox(shape: Shape): shape is Shape & { readonly geom: ImageGeom | TextGeom; readonly turnDeg: number } {
  return Boolean(shape.turnDeg) && (shape.geom.kind === "image" || isBoxedText(shape.geom));
}

/** A Text box typed in Plot. One line lifted off a page (Detach) turns about its first letter instead (`rotDeg`). */
function isBoxedText(geom: ShapeGeom): geom is TextGeom {
  return geom.kind === "text" && !geom.face;
}

/** The four corners of a Picture or a Text box on the paper, turned about its center by `turnDeg`. */
export function boxTurnCorners(shape: Shape): [Point, Point, Point, Point] {
  const geom = shape.geom as ImageGeom | TextGeom;
  const [a, b] = geom.kind === "text" ? [geom.origin, { xIn: geom.origin.xIn + geom.widthIn, yIn: geom.origin.yIn + geom.heightIn }] : [geom.a, geom.b];
  const corners = rectCorners(a, b);
  const deg = shape.turnDeg ?? 0;
  if (!deg) return corners;
  const center = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
  return corners.map((p) => turnPoint(p, deg, center)) as [Point, Point, Point, Point];
}

export function textCorners(geom: TextGeom): [Point, Point, Point, Point] {
  const corners = rectCorners(geom.origin, { xIn: geom.origin.xIn + geom.widthIn, yIn: geom.origin.yIn + geom.heightIn });
  if (!geom.face || !geom.rotDeg) return corners;
  const sizePt = geom.sizePt ?? SHAPE_TEXT_PT;
  const lineIn = (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
  const sizeIn = sizePt / 72;
  const pivot = { xIn: geom.origin.xIn + SHAPE_TEXT_PAD_X_IN, yIn: geom.origin.yIn + SHAPE_TEXT_PAD_Y_IN + (lineIn - sizeIn) / 2 + sizeIn * 0.8 };
  const r = (geom.rotDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const turn = (p: Point): Point => {
    const dx = p.xIn - pivot.xIn;
    const dy = p.yIn - pivot.yIn;
    return { xIn: pivot.xIn + dx * cos - dy * sin, yIn: pivot.yIn + dx * sin + dy * cos };
  };
  return [turn(corners[0]), turn(corners[1]), turn(corners[2]), turn(corners[3])];
}

export function rectCorners(a: Point, b: Point): [Point, Point, Point, Point] {
  const x0 = Math.min(a.xIn, b.xIn);
  const y0 = Math.min(a.yIn, b.yIn);
  const x1 = Math.max(a.xIn, b.xIn);
  const y1 = Math.max(a.yIn, b.yIn);
  return [
    { xIn: x0, yIn: y0 },
    { xIn: x1, yIn: y0 },
    { xIn: x1, yIn: y1 },
    { xIn: x0, yIn: y1 },
  ];
}

export function deviceBox(placement: {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
}): Box {
  return {
    xIn: placement.xIn - placement.widthIn / 2,
    yIn: placement.yIn - placement.heightIn / 2,
    widthIn: placement.widthIn,
    heightIn: placement.heightIn,
  };
}

export function markerBox(marker: { readonly xIn: number; readonly yIn: number }): Box {
  const size = 0.35;
  return { xIn: marker.xIn - size / 2, yIn: marker.yIn - size / 2, widthIn: size, heightIn: size };
}

export function boxContains(box: Box, xIn: number, yIn: number): boolean {
  return xIn >= box.xIn && yIn >= box.yIn && xIn <= box.xIn + box.widthIn && yIn <= box.yIn + box.heightIn;
}

/** A Shape whose outline comes back to where it started, so it has an inside. */
export function isClosedGeom(geom: ShapeGeom): boolean {
  if (geom.kind === "polyline") {
    return geom.closed;
  }
  return geom.kind === "rectangle" || geom.kind === "image" || geom.kind === "circle" || geom.kind === "cloud" || geom.kind === "text" || geom.kind === "callout" || geom.kind === "zone" || geom.kind === "symbol" || isEllipse(geom);
}

/**
 * Whether a point is inside a closed Shape's outline. Open kinds -- a line, an
 * arc, a pen stroke -- have no inside and answer `false`.
 */
export function geomContainsPoint(geom: ShapeGeom, point: Point): boolean {
  if (geom.kind === "circle") {
    return distance(point, { xIn: geom.cx, yIn: geom.cy }) <= geom.r;
  }
  if (isEllipse(geom)) {
    return pointInsidePolygon(point, ellipseRing(geom));
  }
  if (geom.kind === "polyline") {
    return geom.closed && [polylinePath(geom), ...(geom.holes ?? [])].filter((ring) => pointInsidePolygon(point, ring)).length % 2 === 1;
  }
  if (geom.kind === "zone") {
    return pointInsidePolygon(point, geom.points);
  }
  if (geom.kind === "symbol") {
    return symbolContainsPoint(geom, point);
  }
  if (geom.kind === "text" && geom.face && geom.rotDeg) {
    return pointInsidePolygon(point, textCorners(geom));
  }
  if (!isClosedGeom(geom)) {
    return false;
  }
  // A rectangle, a Cloud and a text box are all their own bounding box: a Cloud's
  // scallops bulge outward from it, so its box is a floor on its inside.
  return boxContains(geomBox(geom), point.xIn, point.yIn);
}

/** Ray casting, the same rule the lasso pick uses. */
function pointInsidePolygon(point: Point, polygon: readonly Point[]): boolean {
  if (polygon.length < 3) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (!a || !b || a.yIn > point.yIn === b.yIn > point.yIn) {
      continue;
    }
    const x = ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn;
    if (point.xIn < x) {
      inside = !inside;
    }
  }
  return inside;
}

export function boxFullyInside(inner: Box, outer: Box): boolean {
  return (
    inner.xIn >= outer.xIn &&
    inner.yIn >= outer.yIn &&
    inner.xIn + inner.widthIn <= outer.xIn + outer.widthIn &&
    inner.yIn + inner.heightIn <= outer.yIn + outer.heightIn
  );
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.xIn < b.xIn + b.widthIn &&
    a.xIn + a.widthIn > b.xIn &&
    a.yIn < b.yIn + b.heightIn &&
    a.yIn + a.heightIn > b.yIn
  );
}

export function normalizeBox(x0: number, y0: number, x1: number, y1: number): Box {
  const xIn = Math.min(x0, x1);
  const yIn = Math.min(y0, y1);
  return { xIn, yIn, widthIn: Math.abs(x1 - x0), heightIn: Math.abs(y1 - y0) };
}

export function requireSize(widthIn: number, heightIn: number, label: string): { widthIn: number; heightIn: number } {
  if (typeof widthIn !== "number" || !Number.isFinite(widthIn) || typeof heightIn !== "number" || !Number.isFinite(heightIn)) {
    throw new Error(`${label} size needs a number.`);
  }
  if (widthIn <= 0 || heightIn <= 0) {
    throw new Error(`${label} size needs to be above 0.`);
  }
  if (widthIn < MIN_SHAPE_IN || heightIn < MIN_SHAPE_IN) {
    throw new Error(`${label} is too small`);
  }
  if (widthIn > MAX_SHAPE_IN || heightIn > MAX_SHAPE_IN) {
    throw new Error(`${label} is too large`);
  }
  return { widthIn, heightIn };
}

export function requireViewportDrop(sheet: Sheet, xIn: number, yIn: number, label: string): { xIn: number; yIn: number } {
  if (typeof xIn !== "number" || !Number.isFinite(xIn) || typeof yIn !== "number" || !Number.isFinite(yIn)) {
    // A point written {x, y} (as `device add --from` takes) reads as no point at all: say how to write it (Camden gap 11).
    throw new Error(`${label}: write each point as {"xIn": 5, "yIn": 3}, inches in the Viewport (not {"x", "y"})`);
  }
  if (offCanvas(sheet, xIn, yIn)) {
    throw new Error(`Drop the ${label} in the Viewport`);
  }
  return { xIn, yIn };
}

export function requireViewportPoint(sheet: Sheet, point: Point, label: string): Point {
  return requireViewportDrop(sheet, point.xIn, point.yIn, label);
}

/** Whether `point` lies inside a closed Shape, honoring a turned Picture's or Text box's `turnDeg`. */
export function shapeContainsPoint(shape: Shape, point: Point): boolean {
  if (turnsAsBox(shape)) {
    return pointInsidePolygon(point, boxTurnCorners(shape));
  }
  return geomContainsPoint(shape.geom, point);
}

export function distanceToShape(point: Point, shape: Shape): number {
  const geom = shape.geom;
  if (geom.kind === "circle") {
    return Math.abs(distance(point, { xIn: geom.cx, yIn: geom.cy }) - geom.r);
  }
  if (geom.kind === "arc") {
    const on = nearestOnArc(point, geom.cx, geom.cy, geom.r, geom.startRad, geom.endRad);
    return distance(point, on);
  }
  if (geom.kind === "pen") {
    return distanceToPolyline(point, geom.points);
  }
  if (geom.kind === "zone") {
    // A Zone is its floor. Its edge is the Walls' inside face, which belongs to the Walls.
    return pointInsidePolygon(point, geom.points) ? 0 : Number.POSITIVE_INFINITY;
  }
  if (geom.kind === "polyline" && geom.region === "hatch") {
    // A hatch region has no stroke: its edges belong to the lines it filled, so
    // a press there picks those lines. Its inside picks it (hit.ts interior pick).
    return Number.POSITIVE_INFINITY;
  }
  if (geom.kind === "symbol") {
    return distanceToSymbol(point, geom);
  }
  if (geom.kind === "polyline" && hasArcs(geom)) {
    return distanceToBulged(point, geom);
  }
  if (geom.kind === "divider") {
    return projectDistance(point, geom.a, geom.b);
  }
  if (geom.kind === "wall") {
    // The whole thickness is the wall, not only its center line.
    return Math.max(0, projectDistance(point, geom.a, geom.b) - geom.thicknessIn / 2);
  }
  if (geom.kind === "curve") {
    return distanceToPolyline(point, flattenCubics(geom.cubics));
  }
  if (turnsAsBox(shape)) {
    const corners = boxTurnCorners(shape);
    if (pointInsidePolygon(point, corners)) return 0;
    const segs: [Point, Point][] = [
      [corners[0], corners[1]],
      [corners[1], corners[2]],
      [corners[2], corners[3]],
      [corners[3], corners[0]],
    ];
    return Math.min(...segs.map(([a, b]) => projectDistance(point, a, b)));
  }
  if (geom.kind === "text" && geom.face && geom.rotDeg) {
    // A label turned up a wire picks by its turned box, as it shows.
    if (pointInsidePolygon(point, textCorners(geom))) return 0;
  } else if (geom.kind === "text" || geom.kind === "callout") {
    const box = {
      xIn: geom.origin.xIn,
      yIn: geom.origin.yIn,
      widthIn: geom.widthIn,
      heightIn: geom.heightIn,
    };
    if (boxContains(box, point.xIn, point.yIn)) {
      return 0;
    }
  }
  const segs = geomSegments(geom);
  if (segs.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.min(...segs.map(([a, b]) => projectDistance(point, a, b)));
}

function projectDistance(point: Point, a: Point, b: Point): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  if (len2 < MIN_SEGMENT_IN * MIN_SEGMENT_IN) {
    return distance(point, a);
  }
  const t = Math.min(1, Math.max(0, ((point.xIn - a.xIn) * dx + (point.yIn - a.yIn) * dy) / len2));
  return distance(point, { xIn: a.xIn + dx * t, yIn: a.yIn + dy * t });
}

export function shapeHitsPoint(shape: Shape, point: Point, apertureIn: number): boolean {
  if (shape.geom.kind === "polyline" && shape.geom.region === "hatch") return geomContainsPoint(shape.geom, point);
  return distanceToShape(point, shape) <= Math.max(apertureIn, shape.stroke.weightIn / 2 + 0.06);
}

export function scaleShape(shape: Shape, ratio: number): Shape {
  const scalePoint = (point: Point, origin: Point): Point => ({
    xIn: origin.xIn + (point.xIn - origin.xIn) * ratio,
    yIn: origin.yIn + (point.yIn - origin.yIn) * ratio,
  });
  const box = geomBox(shape.geom);
  const origin = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
  const geom = shape.geom;
  if (geom.kind === "wall" || geom.kind === "zone" || geom.kind === "symbol" || geom.kind === "divider" || geom.kind === "matchline") {
    return scaleShapeAbout(shape, ratio, origin);
  }
  if (geom.kind === "line" || geom.kind === "arrow") {
    const next = {
      ...geom,
      a: scalePoint(geom.a, origin),
      b: scalePoint(geom.b, origin),
      mid: geom.mid ? scalePoint(geom.mid, origin) : null,
    };
    return { ...shape, geom: next };
  }
  if (geom.kind === "polyline") {
    const holes = geom.holes ? { holes: geom.holes.map((ring) => ring.map((point) => scalePoint(point, origin))) } : {};
    return { ...shape, geom: { ...geom, points: geom.points.map((point) => scalePoint(point, origin)), ...holes } };
  }
  if (geom.kind === "rectangle" || geom.kind === "image") {
    return { ...shape, geom: { ...geom, a: scalePoint(geom.a, origin), b: scalePoint(geom.b, origin) } };
  }
  if (geom.kind === "circle") {
    return { ...shape, geom: { ...geom, cx: origin.xIn + (geom.cx - origin.xIn) * ratio, cy: origin.yIn + (geom.cy - origin.yIn) * ratio, r: geom.r * ratio } };
  }
  if (geom.kind === "pen") {
    return { ...shape, geom: { ...geom, points: geom.points.map((point) => scalePoint(point, origin)) } };
  }
  if (geom.kind === "curve") {
    return {
      ...shape,
      geom: {
        ...geom,
        cubics: geom.cubics.map((cubic) => ({
          p0: scalePoint(cubic.p0, origin),
          c1: scalePoint(cubic.c1, origin),
          c2: scalePoint(cubic.c2, origin),
          p1: scalePoint(cubic.p1, origin),
        })),
      },
    };
  }
  if (geom.kind === "cloud") {
    if (geom.points && geom.points.length >= 3) {
      return { ...shape, geom: cloudFromRing(geom.points.map((point) => scalePoint(point, origin))) };
    }
    return { ...shape, geom: { ...geom, a: scalePoint(geom.a, origin), b: scalePoint(geom.b, origin) } };
  }
  if (geom.kind === "text") {
    return {
      ...shape,
      geom: fitTextGeom({
        ...geom,
        origin: scalePoint(geom.origin, origin),
        widthIn: geom.widthIn * ratio,
        heightIn: geom.heightIn * ratio,
      }),
    };
  }
  if (geom.kind === "callout") {
    return {
      ...shape,
      geom: fitTextGeom(calloutFollowing(geom, {
        ...geom,
        tip: scalePoint(geom.tip, origin),
        ...(geom.knee ? { knee: scalePoint(geom.knee, origin) } : {}),
        ...mapCalloutMore(geom, (point) => scalePoint(point, origin)),
        ...(geom.measure ? { measure: scalePoint(geom.measure, origin) } : {}),
        origin: scalePoint(geom.origin, origin),
        widthIn: geom.widthIn * ratio,
        heightIn: geom.heightIn * ratio,
      })),
    };
  }
  if (geom.kind === "dimension") {
    return { ...shape, geom: mapDimension(geom, (point) => scalePoint(point, origin)) };
  }
  return {
    ...shape,
    geom: {
      ...geom,
      cx: origin.xIn + (geom.cx - origin.xIn) * ratio,
      cy: origin.yIn + (geom.cy - origin.yIn) * ratio,
      r: geom.r * ratio,
    },
  };
}

/**
 * Move, resize, rotate and endpoint edits. Spec 5.5. Version 1 had none of
 * these: a Shape was one-shot, get it right or delete it (AUDIT SH-2). Each one
 * here is pure, so the gesture layer can preview with it and commit with it.
 */

export type ShapeEnd = "a" | "b";

function mapGeom(geom: ShapeGeom, map: (point: Point) => Point, scaleLength: (length: number) => number): ShapeGeom {
  if (geom.kind === "dimension") {
    return mapDimension(geom, map);
  }
  if (geom.kind === "wall") {
    return mapWallGeom(geom, map, scaleLength);
  }
  if (geom.kind === "zone") {
    return { ...geom, points: geom.points.map(map) };
  }
  if (geom.kind === "divider" || geom.kind === "matchline") {
    return { ...geom, a: map(geom.a), b: map(geom.b) };
  }
  if (geom.kind === "symbol") {
    return mapSymbolGeom(geom, map);
  }
  if (geom.kind === "line") {
    return { ...geom, a: map(geom.a), b: map(geom.b), mid: geom.mid ? map(geom.mid) : null };
  }
  if (geom.kind === "arrow") {
    return {
      ...geom,
      a: map(geom.a),
      b: map(geom.b),
      mid: geom.mid ? map(geom.mid) : null,
      heads: { ...geom.heads, sizeIn: Math.max(1e-4, scaleLength(geom.heads.sizeIn)) },
    };
  }
  if (geom.kind === "polyline") {
    const bulges = mappedBulges(geom, map);
    return { ...geom, points: geom.points.map(map), ...(geom.holes ? { holes: geom.holes.map((ring) => ring.map(map)) } : {}), ...(bulges ? { bulges } : {}) };
  }
  if (geom.kind === "pen") {
    return { ...geom, points: geom.points.map(map) };
  }
  if (geom.kind === "cloud" && geom.points && geom.points.length >= 3) {
    return cloudFromRing(geom.points.map(map));
  }
  if (geom.kind === "rectangle" || geom.kind === "cloud" || geom.kind === "image") {
    return { ...geom, a: map(geom.a), b: map(geom.b) };
  }
  if (geom.kind === "circle" || geom.kind === "arc") {
    const center = map({ xIn: geom.cx, yIn: geom.cy });
    return { ...geom, cx: center.xIn, cy: center.yIn, r: Math.max(MIN_SEGMENT_IN, scaleLength(geom.r)) };
  }
  if (geom.kind === "curve") {
    return {
      ...geom,
      cubics: geom.cubics.map((cubic) => ({ p0: map(cubic.p0), c1: map(cubic.c1), c2: map(cubic.c2), p1: map(cubic.p1) })),
    };
  }
  const origin = map(geom.origin);
  const far = map({ xIn: geom.origin.xIn + geom.widthIn, yIn: geom.origin.yIn + geom.heightIn });
  const box = {
    origin: { xIn: Math.min(origin.xIn, far.xIn), yIn: Math.min(origin.yIn, far.yIn) },
    widthIn: Math.max(MIN_SHAPE_IN, Math.abs(far.xIn - origin.xIn)),
    heightIn: Math.max(MIN_SHAPE_IN, Math.abs(far.yIn - origin.yIn)),
  };
  if (geom.kind === "callout") {
    return fitTextGeom(calloutFollowing(geom, { ...geom, tip: map(geom.tip), ...(geom.knee ? { knee: map(geom.knee) } : {}), ...mapCalloutMore(geom, map), ...(geom.measure ? { measure: map(geom.measure) } : {}), ...box }));
  }
  // Widened by its W field or a side handle, a box Plot had grown to hold wrapped words comes back down to
  // them (hub, 2026-11-10: BOILER ROOM widened and the box stayed 1.9 in tall).
  const sideOnly = Math.abs(box.heightIn - geom.heightIn) < 1e-6 && Math.abs(box.widthIn - geom.widthIn) > 1e-6;
  if (geom.kind === "text" && sideOnly && textHugsWords(geom)) {
    return fitTextGeom({ ...geom, ...box, heightIn: shapeTextHeightIn(geom.text, box.widthIn, geom.sizePt, geom.weight === "regular") });
  }
  return fitTextGeom({ ...geom, ...box });
}

export function translateShape(shape: Shape, dxIn: number, dyIn: number): Shape {
  requireFinite(dxIn, "Move distance");
  requireFinite(dyIn, "Move distance");
  const geom = mapGeom(shape.geom, (point) => ({ xIn: point.xIn + dxIn, yIn: point.yIn + dyIn }), (length) => length);
  return { ...shape, geom };
}

export function copyShapeOn(sheet: Sheet, shapeId: string, dxIn: number, dyIn: number): Sheet {
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (!found) {
    throw new Error("That Annotation is not on this Page");
  }
  const copy = translateShape({ ...found, id: crypto.randomUUID() }, dxIn, dyIn);
  return { ...sheet, shapes: [...sheet.shapes, copy] };
}

/** Copies of one shape spaced along a step. Count includes the original. */
export function arrayShapeOn(sheet: Sheet, shapeId: string, dxIn: number, dyIn: number, count: number): Sheet {
  requireFinite(count, "Array count");
  const copies = Math.round(count);
  if (copies < 2) {
    throw new Error("Array needs at least two");
  }
  if (copies > 50) {
    throw new Error("Array stops at 50");
  }
  let next = sheet;
  for (let step = 1; step < copies; step += 1) {
    next = copyShapeOn(next, shapeId, dxIn * step, dyIn * step);
  }
  return next;
}

/** Grow or shrink about a picked point. Ratio 2 doubles every distance from that point. */
export function scaleShapeAbout(shape: Shape, ratio: number, origin: Point): Shape {
  requireFinite(ratio, "Scale");
  requirePoint(origin, "Scale");
  if (ratio < MIN_SEGMENT_IN) {
    throw new Error("Scale needs a size");
  }
  const geom = mapGeom(
    shape.geom,
    (point) => ({
      xIn: origin.xIn + (point.xIn - origin.xIn) * ratio,
      yIn: origin.yIn + (point.yIn - origin.yIn) * ratio,
    }),
    (length) => length * ratio,
  );
  // AutoCAD's SCALE grows the words with their box: Scale 2 on a Text box left 6.3 pt words in a box
  // twice the size (real-user audit, Nov 17).
  if (geom.kind === "text" || geom.kind === "callout") {
    const most = geom.kind === "text" && geom.face ? 144 : TEXT_SIZE_MAX_PT;
    const sizePt = Math.min(most, Math.max(TEXT_SIZE_MIN_PT, (geom.sizePt ?? SHAPE_TEXT_PT) * ratio));
    return { ...shape, geom: { ...geom, sizePt: Math.round(sizePt * 100) / 100 } };
  }
  return { ...shape, geom };
}

/**
 * Stretch about `origin`, `sx` across and `sy` down, as Survey's pick box
 * stretches each mark it holds (useSVGInteraction group resize). A circle
 * stays round and takes the mean of the two, as Survey's round counters do.
 */
export function stretchShapeAbout(shape: Shape, sx: number, sy: number, origin: Point): Shape {
  requireFinite(sx, "Scale");
  requireFinite(sy, "Scale");
  requirePoint(origin, "Scale");
  if (sx < MIN_SEGMENT_IN || sy < MIN_SEGMENT_IN) {
    throw new Error("Scale needs a size");
  }
  const mean = Math.sqrt(sx * sy);
  const geom = mapGeom(
    shape.geom,
    (point) => ({ xIn: origin.xIn + (point.xIn - origin.xIn) * sx, yIn: origin.yIn + (point.yIn - origin.yIn) * sy }),
    (length) => length * mean,
  );
  return { ...shape, geom };
}

function reflectPoint(point: Point, a: Point, b: Point): Point {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  if (len2 < MIN_SEGMENT_IN * MIN_SEGMENT_IN) {
    throw new Error("That mirror line is too short");
  }
  const t = ((point.xIn - a.xIn) * dx + (point.yIn - a.yIn) * dy) / len2;
  const onX = a.xIn + t * dx;
  const onY = a.yIn + t * dy;
  return { xIn: onX * 2 - point.xIn, yIn: onY * 2 - point.yIn };
}

export function mirrorShapeAbout(shape: Shape, a: Point, b: Point): Shape {
  return carryPin(shape, mirrorShapeOnly(shape, a, b), (point) => reflectPoint(point, a, b));
}

function isAxisAlignedTurn(deg: number): boolean {
  const mod = Math.abs(normalTurn(deg) % 90);
  return mod < 1e-6 || Math.abs(mod - 90) < 1e-6;
}

function rectFromPoints(points: readonly Point[]): RectGeom {
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  return {
    kind: "rectangle",
    a: { xIn: Math.min(...xs), yIn: Math.min(...ys) },
    b: { xIn: Math.max(...xs), yIn: Math.max(...ys) },
  };
}

function mirrorShapeOnly(shape: Shape, a: Point, b: Point): Shape {
  const mirrored = mirrorGeomOf(shape, a, b);
  // A box turned t, mirrored in a line at angle f, is a box turned 2f - t.
  const { turnDeg: _old, ...rest } = mirrored;
  const lineDeg = (Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn) * 180) / Math.PI;
  if (shape.geom.kind === "rectangle") {
    const newTurn = normalTurn(2 * lineDeg);
    if (isAxisAlignedTurn(newTurn)) {
      const pts = mirrored.geom.kind === "polyline" ? mirrored.geom.points : rectCorners(shape.geom.a, shape.geom.b).map((p) => reflectPoint(p, a, b));
      return { ...rest, geom: rectFromPoints(pts) };
    }
    return { ...rest, ...withTurn(newTurn) };
  }
  if (isTurnedRectangle(shape) && mirrored.geom.kind === "polyline") {
    const newTurn = normalTurn(2 * lineDeg - (shape.turnDeg ?? 0));
    if (isAxisAlignedTurn(newTurn)) {
      return { ...rest, geom: rectFromPoints(mirrored.geom.points) };
    }
    return { ...rest, ...withTurn(newTurn) };
  }
  if (!shape.turnDeg || !keepsTurn(mirrored.geom)) return rest;
  return { ...rest, ...withTurn(2 * lineDeg - shape.turnDeg) };
}

function mirrorGeomOf(shape: Shape, a: Point, b: Point): Shape {
  requirePoint(a, "Mirror");
  requirePoint(b, "Mirror");
  if (shape.geom.kind === "rectangle") {
    return {
      ...shape,
      geom: { kind: "polyline", points: rectCorners(shape.geom.a, shape.geom.b).map((point) => reflectPoint(point, a, b)), closed: true },
    };
  }
  if (shape.geom.kind === "arc") {
    const center = reflectPoint({ xIn: shape.geom.cx, yIn: shape.geom.cy }, a, b);
    const start = reflectPoint(pointOnCircle(shape.geom.cx, shape.geom.cy, shape.geom.r, shape.geom.startRad), a, b);
    const end = reflectPoint(pointOnCircle(shape.geom.cx, shape.geom.cy, shape.geom.r, shape.geom.endRad), a, b);
    let startRad = Math.atan2(start.yIn - center.yIn, start.xIn - center.xIn);
    let endRad = Math.atan2(end.yIn - center.yIn, end.xIn - center.xIn);
    if (sweepCcw(startRad, endRad) > Math.PI) {
      const swap = startRad;
      startRad = endRad;
      endRad = swap;
    }
    return {
      ...shape,
      geom: { ...shape.geom, cx: center.xIn, cy: center.yIn, startRad: normalizeAngle(startRad), endRad: normalizeAngle(endRad) },
    };
  }
  return { ...shape, geom: mapGeom(shape.geom, (point) => reflectPoint(point, a, b), (length) => length) };
}

/** Stretch this Shape from its own box onto `box`. Spec 5.5. */
export function fitShapeToBox(shape: Shape, box: Box): Shape {
  const from = geomBox(shape.geom);
  const scaleX = from.widthIn > MIN_SEGMENT_IN ? box.widthIn / from.widthIn : 1;
  const scaleY = from.heightIn > MIN_SEGMENT_IN ? box.heightIn / from.heightIn : 1;
  const geom = mapGeom(
    shape.geom,
    (point) => ({
      xIn: box.xIn + (point.xIn - from.xIn) * scaleX,
      yIn: box.yIn + (point.yIn - from.yIn) * scaleY,
    }),
    (length) => length * (Math.abs(scaleX) + Math.abs(scaleY)) / 2,
  );
  return { ...shape, geom };
}

/**
 * The true middle of a Shape, without `geomBox`'s minimum-size floor. A
 * horizontal Line's box is padded to a hundredth of a thou tall, and turning it
 * about that padded middle walks it off its own axis a little each time.
 */
function geomCenter(geom: ShapeGeom): Point {
  if (geom.kind === "circle" || geom.kind === "arc") {
    return { xIn: geom.cx, yIn: geom.cy };
  }
  const points = geomPoints(geom);
  const xs = points.map((point) => point.xIn);
  const ys = points.map((point) => point.yIn);
  return {
    xIn: (Math.min(...xs) + Math.max(...xs)) / 2,
    yIn: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/**
 * Rotate about the Shape's own center. A Rectangle becomes the closed Polyline
 * of its rotated corners; a Picture orbits `about` and keeps its angle in
 * `turnDeg`. A level Text box and a Callout box stay level when a pick or the
 * plan turns: about their own middle they are left alone, and about another
 * point they ride round it. `words` turns a Text box itself, as Survey's rotate
 * handle does; one already turned keeps its angle to the rest from then on.
 */
export function rotateShapeAbout(shape: Shape, deg: number, center?: Point, words = false): Shape {
  requireFinite(deg, "Rotation");
  const about = center ?? geomCenter(shape.geom);
  // The pin stays on its spot of the Shape: it turns with the points (Visio's LocPin).
  return carryPin(shape, turnShapeGeom(shape, deg, about, words), (point) => turnPoint(point, deg, about));
}

function turnShapeGeom(shape: Shape, deg: number, about: Point, words = false): Shape {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const turn = (point: Point): Point => ({
    xIn: about.xIn + (point.xIn - about.xIn) * cos - (point.yIn - about.yIn) * sin,
    yIn: about.yIn + (point.xIn - about.xIn) * sin + (point.yIn - about.yIn) * cos,
  });
  const boxTurns = shape.geom.kind === "image" || (isBoxedText(shape.geom) && (words || Boolean(shape.turnDeg)));
  if (!boxTurns && (shape.geom.kind === "text" || shape.geom.kind === "callout")) {
    // Its words stay level, but in a pick that turns about another point it rides round with the rest
    // (PowerPoint and Survey keep each thing's place in the turned frame); left behind, the pick came apart.
    const box = geomBox(shape.geom);
    const middle = { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 };
    const to = turn(middle);
    const dx = to.xIn - middle.xIn;
    const dy = to.yIn - middle.yIn;
    return Math.hypot(dx, dy) < 1e-9 ? shape : translateShape(shape, dx, dy);
  }
  if (boxTurns) {
    // A Picture or a Text box keeps its unrotated box centered at its orbiting middle and stores its rotation in `turnDeg` (#590).
    const middle = geomCenter(shape.geom);
    const to = turn(middle);
    const dx = to.xIn - middle.xIn;
    const dy = to.yIn - middle.yIn;
    const moved = Math.hypot(dx, dy) < 1e-9 ? shape : translateShape(shape, dx, dy);
    return turnedBy(moved, shape, deg);
  }
  if (shape.geom.kind === "rectangle") {
    return turnedBy({ ...shape, geom: { kind: "polyline", points: rectCorners(shape.geom.a, shape.geom.b).map(turn), closed: true } }, shape, deg);
  }
  if (shape.geom.kind === "cloud") {
    // A Cloud drawn from two corners turns by all four, so its bumps follow the turned sides.
    return turnedBy({ ...shape, geom: cloudFromRing(cloudRing(shape.geom).map(turn)) }, shape, deg);
  }
  return turnedBy({ ...shape, geom: mapGeom(shape.geom, turn, (length) => length) }, shape, deg);
}

/**
 * Kinds whose turn moves every point exactly, so the box round them can turn
 * with them. A Symbol carries its own axes (`u`), and an Arc does not turn its
 * outline, so they keep no `turnDeg`.
 */
export function keepsTurn(geom: ShapeGeom): boolean {
  return (
    geom.kind === "rectangle" ||
    geom.kind === "image" ||
    isBoxedText(geom) ||
    geom.kind === "polyline" ||
    geom.kind === "pen" ||
    geom.kind === "curve" ||
    geom.kind === "circle" ||
    geom.kind === "zone" ||
    geom.kind === "cloud"
  );
}

/** Degrees in (-180, 180], or 0 when it is all but upright. */
export function normalTurn(deg: number): number {
  let d = ((deg % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return Math.abs(d) < 1e-6 ? 0 : Math.round(d * 1e6) / 1e6;
}

function withTurn(deg: number): { turnDeg?: number } {
  const d = Number.isFinite(deg) ? normalTurn(deg) : 0;
  return d ? { turnDeg: d } : {};
}

function turnedBy(next: Shape, was: Shape, deg: number): Shape {
  const { turnDeg: _old, ...rest } = next;
  if (!keepsTurn(was.geom) || !keepsTurn(next.geom)) return rest;
  return { ...rest, ...withTurn((was.turnDeg ?? 0) + deg) };
}

/** How far the box round this Shape is turned: its own `turnDeg`, or a Symbol's axes. */
export function shapeTurnDeg(shape: Shape): number {
  if (shape.geom.kind === "symbol") {
    const u = shape.geom.u;
    return Math.hypot(u.xIn, u.yIn) > 1e-9 ? normalTurn((Math.atan2(u.yIn, u.xIn) * 180) / Math.PI) : 0;
  }
  return keepsTurn(shape.geom) ? shape.turnDeg ?? 0 : 0;
}

/**
 * The box round a Shape in its own turned frame, Survey's selection box: `box`
 * is the upright box (padded as `shapeBox`) centered where the Shape's middle
 * is, and turning it `deg` about that middle lays it over the Shape.
 */
export type ShapeFrame = { readonly box: Box; readonly deg: number };

export function shapeFrame(shape: Shape): ShapeFrame {
  const deg = shapeTurnDeg(shape);
  if (!deg) return { box: shapeBox(shape), deg: 0 };
  const origin = { xIn: 0, yIn: 0 };
  const upright = shapeBox(turnShapeGeom(shape, -deg, origin));
  const middle = turnPoint({ xIn: upright.xIn + upright.widthIn / 2, yIn: upright.yIn + upright.heightIn / 2 }, deg, origin);
  return { box: { ...upright, xIn: middle.xIn - upright.widthIn / 2, yIn: middle.yIn - upright.heightIn / 2 }, deg };
}

/**
 * A turned Rectangle: four corners, closed, square to its own turn. Plot keeps
 * it as a Polyline of its turned corners with `turnDeg`, and it is still a
 * Rectangle to him, so it starts on its box (Survey's turned rectangle).
 */
export function isTurnedRectangle(shape: Shape): boolean {
  const geom = shape.geom;
  if (geom.kind !== "polyline" || !geom.closed || geom.points.length !== 4 || !shape.turnDeg || geom.region) return false;
  const local = geom.points.map((point) => turnPoint(point, -shape.turnDeg!, geom.points[0]!));
  const xs = local.map((point) => point.xIn);
  const ys = local.map((point) => point.yIn);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const tol = Math.max(1e-6, (x1 - x0 + y1 - y0) * 1e-6);
  const on = (v: number, a: number, b: number): boolean => Math.abs(v - a) < tol || Math.abs(v - b) < tol;
  return local.every((point) => on(point.xIn, x0, x1) && on(point.yIn, y0, y1)) && new Set(local.map((p) => `${Math.abs(p.xIn - x0) < tol}${Math.abs(p.yIn - y0) < tol}`)).size === 4;
}

/** Where a Shape's pin sits on the paper (its middle when it has none). */
export function shapePinPoint(shape: Shape): Point {
  const frame = shapeFrame(shape);
  const pin = shape.pin ?? { fx: 0.5, fy: 0.5 };
  return frameToPaper(frame, { xIn: frame.box.xIn + frame.box.widthIn * pin.fx, yIn: frame.box.yIn + frame.box.heightIn * pin.fy });
}

/** The Shape with its pin on this spot of the paper; the middle drops the field. */
export function withShapePinAt(shape: Shape, point: Point): Shape {
  const frame = shapeFrame(shape);
  const local = paperToFrame(frame, point);
  const share = (v: number, from: number, size: number): number => (size > 1e-9 ? Math.round(((v - from) / size) * 1e6) / 1e6 : 0.5);
  return withShapePin(shape, { fx: share(local.xIn, frame.box.xIn, frame.box.widthIn), fy: share(local.yIn, frame.box.yIn, frame.box.heightIn) });
}

/** The Shape with this pin (shares of its framed box); null or the middle drops the field. */
export function withShapePin(shape: Shape, pin: ShapePin | null): Shape {
  const { pin: _old, ...rest } = shape;
  if (!pin || (Math.abs(pin.fx - 0.5) < 1e-6 && Math.abs(pin.fy - 0.5) < 1e-6)) return rest;
  return { ...rest, pin: { fx: pin.fx, fy: pin.fy } };
}

/** After a turn or a mirror, the pin goes where its spot on the paper went. */
function carryPin(was: Shape, next: Shape, move: (point: Point) => Point): Shape {
  if (!was.pin || next === was) return next;
  return withShapePinAt(next, move(shapePinPoint(was)));
}

export function parseShapePin(value: unknown): { pin?: ShapePin } {
  if (!value || typeof value !== "object") return {};
  const { fx, fy } = value as { fx?: unknown; fy?: unknown };
  if (typeof fx !== "number" || typeof fy !== "number" || !Number.isFinite(fx) || !Number.isFinite(fy)) return {};
  const hold = (v: number): number => Math.round(Math.min(2.5, Math.max(-1.5, v)) * 1e6) / 1e6;
  const pin = { fx: hold(fx), fy: hold(fy) };
  return Math.abs(pin.fx - 0.5) < 1e-6 && Math.abs(pin.fy - 0.5) < 1e-6 ? {} : { pin };
}

/** A point turned `deg` about `about` (model degrees: clockwise on the page). */
export function turnPoint(point: Point, deg: number, about: Point): Point {
  if (!deg) return point;
  const rad = (deg * Math.PI) / 180;
  const dx = point.xIn - about.xIn;
  const dy = point.yIn - about.yIn;
  return { xIn: about.xIn + dx * Math.cos(rad) - dy * Math.sin(rad), yIn: about.yIn + dx * Math.sin(rad) + dy * Math.cos(rad) };
}

/** A frame's middle on the paper. */
export function frameMiddle(frame: ShapeFrame): Point {
  return { xIn: frame.box.xIn + frame.box.widthIn / 2, yIn: frame.box.yIn + frame.box.heightIn / 2 };
}

/** A point in the frame's upright box, laid onto the paper. */
export function frameToPaper(frame: ShapeFrame, point: Point): Point {
  return turnPoint(point, frame.deg, frameMiddle(frame));
}

/** A point on the paper, in the frame's upright box. */
export function paperToFrame(frame: ShapeFrame, point: Point): Point {
  return turnPoint(point, -frame.deg, frameMiddle(frame));
}

/** Drag one end of a Line or an Arrow. Spec 5.5. */
export function setShapeEnd(shape: Shape, end: ShapeEnd, point: Point): Shape {
  if (shape.geom.kind === "wall") {
    return { ...shape, geom: setWallEnd(shape.geom, end, requirePoint(point, "Wall end")) };
  }
  if (shape.geom.kind === "divider") {
    return { ...shape, geom: { ...shape.geom, [end]: requirePoint(point, "Location divider end") } };
  }
  if (shape.geom.kind === "matchline") {
    return { ...shape, geom: { ...shape.geom, [end]: requirePoint(point, "Match line end") } };
  }
  if (shape.geom.kind !== "line" && shape.geom.kind !== "arrow") {
    throw new Error("Only a Line or an Arrow has ends to drag");
  }
  requirePoint(point, "Annotation end");
  return { ...shape, geom: { ...shape.geom, [end]: point } };
}

function replaceShape(sheet: Sheet, shapeId: string, change: (shape: Shape) => Shape): Sheet {
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (!found) {
    throw new Error("That Annotation is not on this Page");
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === shapeId ? change(shape) : shape)) };
}

export function moveShapesOn(sheet: Sheet, shapeIds: readonly string[], dxIn: number, dyIn: number): Sheet {
  const wanted = new Set(shapeIds);
  if (wanted.size === 0) {
    throw new Error("Pick an Annotation before you move it");
  }
  for (const id of wanted) {
    if (!sheet.shapes.some((shape) => shape.id === id)) {
      throw new Error("That Annotation is not on this Page");
    }
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => (wanted.has(shape.id) ? translateShape(shape, dxIn, dyIn) : shape)) };
}

export function resizeShapeOn(sheet: Sheet, shapeId: string, box: Box, words = false): Sheet {
  requireSize(Math.max(box.widthIn, MIN_SHAPE_IN), Math.max(box.heightIn, MIN_SHAPE_IN), "Annotation");
  return replaceShape(sheet, shapeId, (shape) => (words && shape.geom.kind === "callout" ? { ...shape, geom: calloutWithBox(shape.geom, box) } : resizeInFrame(shape, box)));
}

/**
 * Survey's resize of a turned Shape: `box` is the new upright box in the
 * Shape's own frame (centered on its middle, as `shapeFrame` gives it). The
 * Shape stands upright, stretches onto it, and turns back about its middle,
 * so it grows along its own sides, never along the page's.
 */
export function resizeInFrame(shape: Shape, box: Box): Shape {
  const deg = shapeTurnDeg(shape);
  if (!deg) return fitShapeToBox(shape, box);
  const middle = frameMiddle(shapeFrame(shape));
  const upright = rotateShapeAbout(shape, -deg, middle);
  const fitted = fitShapeToBox(upright, box);
  const back = rotateShapeAbout(fitted, deg, { xIn: box.xIn + box.widthIn / 2, yIn: box.yIn + box.heightIn / 2 }, true);
  // A Symbol's turn lives on its axes; the rest carry it as `turnDeg`, which the round trip restored.
  return back;
}

export function rotateShapeOn(sheet: Sheet, shapeId: string, deg: number, center?: Point): Sheet {
  return replaceShape(sheet, shapeId, (shape) => rotateShapeAbout(shape, deg, center, true));
}

export function scaleShapeOn(sheet: Sheet, shapeId: string, ratio: number, origin: Point): Sheet {
  return replaceShape(sheet, shapeId, (shape) => scaleShapeAbout(shape, ratio, origin));
}

export function mirrorShapeOn(sheet: Sheet, shapeId: string, a: Point, b: Point): Sheet {
  return replaceShape(sheet, shapeId, (shape) => mirrorShapeAbout(shape, a, b));
}

export function setShapeEndOn(sheet: Sheet, shapeId: string, end: ShapeEnd, point: Point): Sheet {
  return replaceShape(sheet, shapeId, (shape) => setShapeEnd(shape, end, point));
}

export function bendLineGeom(geom: LineGeom | ArrowGeom, mid: Point | null): LineGeom | ArrowGeom {
  if (geom.kind === "line") {
    return { ...geom, mid };
  }
  return { ...geom, mid };
}

/** What the Ellipse tool draws: an ellipse in a dragged box, or a true circle by any other way. */
export function ellipseFromConstruction(construction: CircleConstruction, points: readonly Point[]): CircleGeom | EllipseGeom {
  if (construction !== "box") return circleFromConstruction(construction, points);
  const [a, b] = points;
  if (!a || !b) throw new Error("Ellipse needs two corners");
  requireSize(Math.abs(b.xIn - a.xIn), Math.abs(b.yIn - a.yIn), "Ellipse");
  return ellipseInBox(a, b);
}

export function circleFromConstruction(construction: Exclude<CircleConstruction, "box">, points: readonly Point[]): CircleGeom {
  if (construction === "radius") {
    const center = points[0];
    const rim = points[1];
    if (!center || !rim) {
      throw new Error("Circle radius needs a center and a point");
    }
    const r = distance(center, rim);
    if (r < MIN_SEGMENT_IN) {
      throw new Error("Circle is too small");
    }
    return { kind: "circle", cx: center.xIn, cy: center.yIn, r, construction };
  }
  if (construction === "diameter") {
    const center = points[0];
    const far = points[1];
    if (!center || !far) {
      throw new Error("Circle diameter needs a center and a point");
    }
    const r = distance(center, far) / 2;
    if (r < MIN_SEGMENT_IN) {
      throw new Error("Circle is too small");
    }
    return { kind: "circle", cx: center.xIn, cy: center.yIn, r, construction };
  }
  if (construction === "2point") {
    const a = points[0];
    const b = points[1];
    if (!a || !b) {
      throw new Error("2-point Circle needs two points");
    }
    const built = circleFrom2Points(a, b);
    return { kind: "circle", ...built, construction };
  }
  const a = points[0];
  const b = points[1];
  const c = points[2];
  if (!a || !b || !c) {
    throw new Error("3-point Circle needs three points");
  }
  const built = circleFrom3Points(a, b, c);
  return { kind: "circle", ...built, construction };
}

export function arcFromConstruction(construction: ArcConstruction, points: readonly Point[]): ArcGeom {
  if (construction === "cse") {
    const center = points[0];
    const start = points[1];
    const end = points[2];
    if (!center || !start || !end) {
      throw new Error("Arc needs a center, start, and end");
    }
    const r = distance(center, start);
    if (r < MIN_SEGMENT_IN) {
      throw new Error("Arc is too small");
    }
    if (samePoint(start, end)) {
      throw new Error("Arc start and end are the same place");
    }
    const startRad = Math.atan2(start.yIn - center.yIn, start.xIn - center.xIn);
    const endRad = Math.atan2(end.yIn - center.yIn, end.xIn - center.xIn);
    if (sweepCcw(startRad, endRad) < 1e-6) {
      throw new Error("Arc is too small");
    }
    return { kind: "arc", cx: center.xIn, cy: center.yIn, r, startRad, endRad, construction };
  }
  const a = points[0];
  const b = points[1];
  const c = points[2];
  if (!a || !b || !c) {
    throw new Error("3-point Arc needs three points");
  }
  const built = circleFrom3Points(a, b, c);
  const startRad = Math.atan2(a.yIn - built.cy, a.xIn - built.cx);
  const throughRad = Math.atan2(b.yIn - built.cy, b.xIn - built.cx);
  const endRad = Math.atan2(c.yIn - built.cy, c.xIn - built.cx);
  const ccw = sweepCcw(startRad, endRad);
  const through = normalizeAngle(throughRad - normalizeAngle(startRad));
  if (through <= ccw + 1e-9) {
    return { kind: "arc", ...built, startRad, endRad, construction };
  }
  return { kind: "arc", ...built, startRad: endRad, endRad: startRad, construction };
}

export function dropTestShapeOn(sheet: Sheet, xIn: number, yIn: number): Sheet {
  const point = requireViewportDrop(sheet, xIn, yIn, "Annotation");
  const half = TEST_SHAPE_IN / 2;
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: defaultStroke(),
    geom: {
      kind: "rectangle",
      a: { xIn: point.xIn - half, yIn: point.yIn - half },
      b: { xIn: point.xIn + half, yIn: point.yIn + half },
    },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function deleteShapeOn(sheet: Sheet, shapeId: string): Sheet {
  if (!sheet.shapes.some((shape) => shape.id === shapeId)) {
    throw new Error("That Annotation is not on this Page");
  }
  return { ...sheet, shapes: sheet.shapes.filter((shape) => shape.id !== shapeId) };
}

function padBox(box: Box, pad: number): Box {
  return {
    xIn: box.xIn - pad,
    yIn: box.yIn - pad,
    widthIn: box.widthIn + pad * 2,
    heightIn: box.heightIn + pad * 2,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDash(value: unknown): readonly number[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("An Annotation's dash pattern is damaged.");
  }
  return value.map((item) => {
    if (typeof item !== "number" || !Number.isFinite(item) || item < 0) {
      throw new Error("An Annotation's dash pattern is damaged.");
    }
    return item;
  });
}

function parseStroke(value: unknown): StrokeStyle {
  if (!isRecord(value)) {
    return defaultStroke();
  }
  return defaultStroke({
    weightIn: typeof value.weightIn === "number" ? value.weightIn : DEFAULT_WEIGHT_IN,
    dash: parseDash(value.dash),
    color: typeof value.color === "string" ? value.color : "#16324f",
    ...(typeof value.opacity === "number" && Number.isFinite(value.opacity) && value.opacity >= 0 && value.opacity < 1 ? { opacity: value.opacity } : {}),
    ...(typeof value.letters === "string" ? { letters: value.letters } : {}),
    ...(value.blend === "multiply" ? { blend: "multiply" as const } : {}),
    ...(typeof value.bumpIn === "number" ? { bumpIn: value.bumpIn } : {}),
    byLayer: cleanByLayer(value.byLayer),
  });
}

function parseHeads(value: unknown): Arrowheads {
  if (!isRecord(value)) {
    return defaultHeads();
  }
  return defaultHeads({
    start: value.start === true,
    end: value.end !== false,
    sizeIn: typeof value.sizeIn === "number" ? value.sizeIn : DEFAULT_ARROW_IN,
    ...(isHeadStyle(value.startStyle) ? { startStyle: value.startStyle } : {}),
    ...(isHeadStyle(value.endStyle) ? { endStyle: value.endStyle } : {}),
  });
}

/** A region's islands, read leniently: a damaged ring is dropped. */
function parseHoles(value: unknown): { holes?: Point[][] } {
  if (!Array.isArray(value)) return {};
  const holes = value.flatMap((ring): Point[][] => {
    if (!Array.isArray(ring) || ring.length < 3) return [];
    try {
      return [ring.map((point, index) => requirePoint(point, `Hole point ${index + 1}`))];
    } catch {
      return [];
    }
  });
  return holes.length > 0 ? { holes } : {};
}

function parseGlue(key: "aGlue" | "bGlue", value: unknown): { aGlue?: LineGlue } | { bGlue?: LineGlue } {
  if (!isRecord(value) || typeof value.shapeId !== "string" || typeof value.dxIn !== "number" || typeof value.dyIn !== "number") return {};
  if (!Number.isFinite(value.dxIn) || !Number.isFinite(value.dyIn)) return {};
  return { [key]: { shapeId: value.shapeId, dxIn: value.dxIn, dyIn: value.dyIn } };
}

function parseGeom(value: unknown): ShapeGeom {
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new Error("An Annotation's drawing is damaged.");
  }
  if (value.kind === "line" || value.kind === "arrow") {
    const a = requirePoint(value.a, "Annotation start");
    const b = requirePoint(value.b, "Annotation end");
    const mid = value.mid == null ? null : requirePoint(value.mid, "Annotation bend");
    const curved = value.curved === true && mid ? { curved: true as const } : {};
    if (value.kind === "arrow") {
      return { kind: "arrow", a, b, mid, ...curved, heads: parseHeads(value.heads), ...parseGlue("aGlue", value.aGlue), ...parseGlue("bGlue", value.bGlue) };
    }
    return { kind: "line", a, b, mid, ...curved, ...parseGlue("aGlue", value.aGlue), ...parseGlue("bGlue", value.bGlue) };
  }
  if (value.kind === "polyline") {
    if (!Array.isArray(value.points) || value.points.length < 2) {
      throw new Error("A polyline is damaged.");
    }
    const fill = value.closed === true ? parsePolylineFill(value.fill) : undefined;
    return {
      kind: "polyline",
      points: value.points.map((point, index) => requirePoint(point, `Polyline point ${index + 1}`)),
      closed: value.closed === true,
      ...(fill ? { fill } : {}),
      ...(value.source === "osm" ? { source: "osm" as const } : {}),
      ...(value.closed === true && value.region === "hatch" ? { region: "hatch" as const } : {}),
      ...(value.closed === true && value.region === "hatch" && Array.isArray(value.boundBy)
        ? { boundBy: value.boundBy.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 80).slice(0, 200) }
        : {}),
      ...(value.closed === true ? parseHoles(value.holes) : {}),
      ...polylineBulges(value),
    };


  }
  if (value.kind === "rectangle") {
    return { kind: "rectangle", a: requirePoint(value.a, "Rectangle corner"), b: requirePoint(value.b, "Rectangle corner") };
  }
  if (value.kind === "image") {
    const mimeType = value.mimeType === "image/png" ? ("image/png" as const) : value.mimeType === "image/jpeg" ? ("image/jpeg" as const) : null;
    const widthPx = Number(value.widthPx);
    const heightPx = Number(value.heightPx);
    if (!mimeType || typeof value.bytesBase64 !== "string" || !value.bytesBase64 || !(widthPx > 0) || !(heightPx > 0)) throw new Error("A picture is damaged.");
    return { kind: "image", a: requirePoint(value.a, "Picture corner"), b: requirePoint(value.b, "Picture corner"), mimeType, bytesBase64: value.bytesBase64, widthPx, heightPx };
  }
  if (value.kind === "circle") {
    const construction = value.construction;
    if (construction !== "radius" && construction !== "diameter" && construction !== "2point" && construction !== "3point") {
      throw new Error("A circle is damaged.");
    }
    return {
      kind: "circle",
      cx: requireFinite(value.cx as number, "Circle center X"),
      cy: requireFinite(value.cy as number, "Circle center Y"),
      r: requireFinite(value.r as number, "Circle radius"),
      construction,
    };
  }
  if (value.kind === "arc") {
    const construction = value.construction;
    if (construction !== "3point" && construction !== "cse") {
      throw new Error("An arc is damaged.");
    }
    return {
      kind: "arc",
      cx: requireFinite(value.cx as number, "Arc center X"),
      cy: requireFinite(value.cy as number, "Arc center Y"),
      r: requireFinite(value.r as number, "Arc radius"),
      startRad: requireFinite(value.startRad as number, "Arc start"),
      endRad: requireFinite(value.endRad as number, "Arc end"),
      construction,
    };
  }
  if (value.kind === "pen") {
    if (!Array.isArray(value.points) || value.points.length < 2) {
      throw new Error("A Pen stroke is damaged.");
    }
    return { kind: "pen", points: value.points.map((point, index) => requirePoint(point, `Pen point ${index + 1}`)), ...parseInk(value, value.points.length) };
  }
  if (value.kind === "curve") {
    return { kind: "curve", cubics: parseCubics(value.cubics), ...(value.spline === true ? { spline: true as const } : {}), ...(value.ellipse === true ? { ellipse: true as const } : {}) };
  }
  if (value.kind === "cloud") {
    const a = requirePoint(value.a, "Cloud corner");
    const b = requirePoint(value.b, "Cloud corner");
    if (Array.isArray(value.points) && value.points.length >= 3) {
      return cloudFromRing(value.points.map((point: unknown, index: number) => requirePoint(point, `Cloud corner ${index + 1}`)));
    }
    return { kind: "cloud", a, b };
  }
  if (value.kind === "wall") {
    return parseWallGeom(value);
  }
  if (value.kind === "zone") {
    return parseZoneGeom(value);
  }
  if (value.kind === "matchline") {
    return parseMatchLineGeom(value);
  }
  if (value.kind === "divider") {
    return parseDividerGeom(value);
  }
  if (value.kind === "symbol") {
    return parseSymbolGeom(value);
  }
  if (value.kind === "text" || value.kind === "callout") {
    const origin = requirePoint(value.origin, value.kind === "text" ? "Text box" : "Callout box");
    const widthIn = requireFinite(value.widthIn as number, "Text width");
    const heightIn = requireFinite(value.heightIn as number, "Text height");
    const text = typeof value.text === "string" ? value.text : "";
    const background = parseTextBackground(value.background);
    const keep = background ? { background } : {};
    // A file saved before type was paper-sized may hold a box too short for its words.
    if (value.kind === "callout") {
      return fitTextGeom<CalloutGeom>({
        kind: "callout",
        tip: requirePoint(value.tip, "Callout tip"),
        ...(isRecord(value.knee) && Number.isFinite(value.knee.xIn) && Number.isFinite(value.knee.yIn) ? { knee: { xIn: value.knee.xIn as number, yIn: value.knee.yIn as number } } : {}),
        ...(isRecord(value.measure) && Number.isFinite(value.measure.xIn) && Number.isFinite(value.measure.yIn) ? { measure: { xIn: value.measure.xIn as number, yIn: value.measure.yIn as number } } : {}),
        ...parseCalloutMore(value.more),
        origin,
        widthIn,
        heightIn,
        text,
        ...keep,
        ...(parseTextSize(value.sizePt) !== null ? { sizePt: parseTextSize(value.sizePt) as number } : {}),
        ...(value.weight === "regular" ? { weight: "regular" as const } : {}),
        ...(value.align === "center" || value.align === "right" ? { align: value.align } : {}),
        ...(isTextRow(value.valign) ? { valign: value.valign } : {}),
        ...(isCalloutHead(value.head) && value.head !== "solid" ? { head: value.head } : {}),
        ...parseWordMarks(value),
      });
    }
    // Words lifted off a page (Detach) keep the page's own small sizes, down to 3 pt.
    // A cover's big title lifted off its page keeps its size too (up to 144 pt) when it carries the page's face.
    const most = TEXT_FACES.includes(value.face as TextFace) ? 144 : TEXT_SIZE_MAX_PT;
    const sizePt = typeof value.sizePt === "number" && Number.isFinite(value.sizePt) && value.sizePt >= 3 && value.sizePt <= most ? { sizePt: value.sizePt } : {};
    const face = TEXT_FACES.includes(value.face as TextFace) ? { face: value.face as TextFace } : {};
    const rot = face.face && typeof value.rotDeg === "number" && Number.isFinite(value.rotDeg) && value.rotDeg !== 0 ? { rotDeg: value.rotDeg } : {};
    const family = face.face && TEXT_FAMILIES.includes(value.family as TextFamily) ? { family: value.family as TextFamily } : {};
    const align = !face.face && isTextSide(value.align) ? { align: value.align } : {};
    const valign = !face.face && isTextRow(value.valign) ? { valign: value.valign } : {};
    const weight = !face.face && value.weight === "regular" ? { weight: "regular" as const } : {};
    return fitTextGeom<TextGeom>({ kind: "text", origin, widthIn, heightIn, text, ...keep, ...sizePt, ...align, ...valign, ...weight, ...face, ...rot, ...family, ...(face.face && value.halo === true ? { halo: true as const } : {}), ...(face.face && typeof value.stretch === "number" && value.stretch >= 0.3 && value.stretch <= 3 ? { stretch: value.stretch } : {}), ...parseWordMarks(value) });
  }
  if (value.kind === "dimension") {
    return parseDimensionGeom(value);
  }
  throw new Error("An Annotation's drawing is damaged.");
}

function finitePoint(value: unknown): Point | null {
  return isRecord(value) && Number.isFinite(value.xIn) && Number.isFinite(value.yIn) ? { xIn: value.xIn as number, yIn: value.yIn as number } : null;
}

/** A Callout's extra arrows; an arrow whose tip is damaged is left out rather than losing the Callout. */
function parseCalloutMore(value: unknown): { more?: CalloutLeader[] } {
  if (!Array.isArray(value)) return {};
  const more = value.flatMap((item: unknown): CalloutLeader[] => {
    const tip = isRecord(item) ? finitePoint(item.tip) : null;
    const knee = isRecord(item) ? finitePoint(item.knee) : null;
    return tip ? [{ tip, ...(knee ? { knee } : {}) }] : [];
  });
  return more.length ? { more } : {};
}

export function parseShape(value: unknown): Shape {
  if (!isRecord(value) || typeof value.id !== "string") {
    throw new Error("An Annotation is damaged.");
  }
  if (value.geom !== undefined) {
    const geom = parseGeom(value.geom);
    // A cloud, Wipeout or picture an older job kept on Annotations opens on its own Layer (layers-gap.md).
    const own = shapeLayerFor({ geom, ...(value.wipeout === true ? { wipeout: true as const } : {}) });
    return {
      id: value.id,
      layerId: typeof value.layerId === "string" && value.layerId !== LAYER_SHAPES ? value.layerId : own,
      stroke: parseStroke(value.stroke),
      geom,
      ...(value.border === "cloud" ? { border: "cloud" as const } : {}),
      ...(parseFillStyle(value.fill) ? { fill: parseFillStyle(value.fill)! } : {}),
      ...(typeof value.revision === "string" && value.revision.trim() ? { revision: value.revision.trim().slice(0, 4) } : {}),
      ...parseAnchor(value.anchor),
      ...withTurn(typeof value.turnDeg === "number" ? value.turnDeg : 0),
      ...parseShapePin(value.pin),
      ...(value.wipeout === true ? { wipeout: true as const } : {}),
      ...parseMarkFacts(value),
      ...parsePlacedMark(value),
    };
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  const widthIn = value.widthIn;
  const heightIn = value.heightIn;
  if (
    typeof xIn !== "number" ||
    !Number.isFinite(xIn) ||
    typeof yIn !== "number" ||
    !Number.isFinite(yIn) ||
    typeof widthIn !== "number" ||
    !Number.isFinite(widthIn) ||
    widthIn <= 0 ||
    typeof heightIn !== "number" ||
    !Number.isFinite(heightIn) ||
    heightIn <= 0
  ) {
    throw new Error("An Annotation is damaged.");
  }
  return {
    id: value.id,
    layerId: typeof value.layerId === "string" ? value.layerId : LAYER_SHAPES,
    stroke: parseStroke(value.stroke),
    geom: {
      kind: "rectangle",
      a: { xIn, yIn },
      b: { xIn: xIn + widthIn, yIn: yIn + heightIn },
    },
  };
}

export function parseShapes(value: unknown): Shape[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("The Annotations are damaged.");
  }
  return value.filter((item) => !isUnknownDimension(item)).map(parseShape);
}

/** A Cloud with its own ring, its box kept in step so older readers still see its extent. */
export function cloudFromRing(points: readonly Point[]): CloudGeom {
  const xs = points.map((point) => point.xIn);
  const ys = points.map((point) => point.yIn);
  return {
    kind: "cloud",
    a: { xIn: Math.min(...xs), yIn: Math.min(...ys) },
    b: { xIn: Math.max(...xs), yIn: Math.max(...ys) },
    points: [...points],
  };
}

/**
 * AutoCAD's STRETCH on one Shape ("STRETCH (Command)", Autodesk Help): only
 * the vertices and endpoints `inside` the crossing move, the rest stay put.
 * Shapes that cannot be stretched (Autodesk: "circles, ellipses, and
 * blocks") move whole when their center or insertion point is inside: here
 * Circles, Arcs, Text boxes, Symbols and Images. A Callout's tip and knee
 * stretch; its box moves with its corner. A Rectangle whose moved corners
 * leave it out of square becomes a closed Polyline, as AutoCAD's rectangle
 * is a polyline.
 */
export function stretchShape(shape: Shape, inside: (point: Point) => boolean, dxIn: number, dyIn: number): Shape {
  requireFinite(dxIn, "Stretch distance");
  requireFinite(dyIn, "Stretch distance");
  const move = (point: Point): Point => (inside(point) ? { xIn: point.xIn + dxIn, yIn: point.yIn + dyIn } : point);
  const geom = shape.geom;
  const whole = (at: Point): Shape => (inside(at) ? translateShape(shape, dxIn, dyIn) : shape);
  switch (geom.kind) {
    case "circle":
    case "arc":
      return whole({ xIn: geom.cx, yIn: geom.cy });
    case "text":
      return whole(geom.origin);
    case "symbol":
      return whole(geom.at);
    case "image":
      return whole(geom.a);
    case "callout": {
      const boxed = inside(geom.origin) ? translateShape(shape, dxIn, dyIn) : shape;
      const g = boxed.geom as CalloutGeom;
      return { ...boxed, geom: calloutFollowing(geom, { ...g, tip: move(geom.tip), ...(geom.knee ? { knee: move(geom.knee) } : {}), ...mapCalloutMore(geom, move), ...(geom.measure ? { measure: move(geom.measure) } : {}) }) };
    }
    case "rectangle":
    case "cloud": {
      if (geom.kind === "cloud" && geom.points && geom.points.length >= 3) return { ...shape, geom: cloudFromRing(geom.points.map(move)) };
      const ring = rectCorners(geom.a, geom.b).map(move);
      const xs = new Set(ring.map((p) => Math.round(p.xIn * 1e6)));
      const ys = new Set(ring.map((p) => Math.round(p.yIn * 1e6)));
      const square = xs.size <= 2 && ys.size <= 2;
      if (square) {
        const a = { xIn: Math.min(...ring.map((p) => p.xIn)), yIn: Math.min(...ring.map((p) => p.yIn)) };
        const b = { xIn: Math.max(...ring.map((p) => p.xIn)), yIn: Math.max(...ring.map((p) => p.yIn)) };
        return { ...shape, geom: { ...geom, a, b } };
      }
      return { ...shape, geom: geom.kind === "cloud" ? cloudFromRing(ring) : { kind: "polyline", points: ring, closed: true } };
    }
    default:
      return { ...shape, geom: mapGeom(geom, move, (length) => length) };
  }
}

/** A saved Polyline's bulges, kept only when there is one per point and the outline is a line, not a hatch region. */
function polylineBulges(value: Record<string, unknown>): { bulges?: readonly number[] } {
  if (value.region === "hatch" || !Array.isArray(value.points)) return {};
  const bulges = parseBulges(value.bulges, value.points.length);
  return bulges ? { bulges } : {};
}
