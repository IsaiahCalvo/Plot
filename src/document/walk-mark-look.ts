import type { FieldFacts } from "./field-mark-memory.ts";
import { DEFAULT_HATCH, MAX_HATCH_SCALE, MIN_HATCH_SCALE } from "./hatch.ts";
import { normalizeHex, type FillStyle } from "./fill-style.ts";
import type { KvjobMarkup } from "./field-changes.ts";
import { SHAPE_TEXT_PAD_X_IN, shapeTextHeightIn, widestWordBoxIn } from "./print-text.ts";
import { cleanDimensionWords, DEFAULT_DIMENSION_STYLE, DIMENSION_WEIGHT_IN } from "./dimension.ts";
import type { CalloutHead } from "./callout-head.ts";
import { parseInk } from "./pen-type.ts";
import { type Arrowheads, defaultHeads, isTextRow, isTextSide, MAX_WEIGHT_IN, MIN_WEIGHT_IN, normalTurn, type HeadStyle, type Point, type Shape, type StrokeStyle } from "./shapes.ts";
import { cleanBump, CLOUD_SCALLOP_IN } from "./cloud.ts";
import { drawsCloud } from "./cloud-border.ts";
import { storedDash } from "./dash-presets.ts";
import { cardFill, TEXT_KNOCKOUT_FILL, textBordered } from "./text-background.ts";
import { insideRing } from "./camera-area.ts";
import { TEXT_SIZE_MAX_PT, TEXT_SIZE_MIN_PT, textRowOf, textSideOf } from "./text-size.ts";
import { parseWordMarks } from "./word-marks.ts";

/**
 * How a mark drawn in Walkthru looks: its width, dashes, Fill, ink and arrowheads, which the
 * job file carries in `style` (KAL-1000). A file from before has no `style` and keeps the plain red line.
 */

type Fraction = { readonly x: number; readonly y: number };
type Look = {
  readonly width?: number; readonly opacity?: number; readonly dash?: string; readonly fill?: string; readonly fillOpacity?: number;
  readonly hatch?: string; readonly highlighter?: boolean; readonly ink?: boolean; readonly startHead?: string; readonly endHead?: string;
  readonly midpoint?: Fraction; readonly cloud?: number;
  /** The share of their usual size a cloud's bumps have, when the plan was made smaller or bigger with the cloud on it. */
  readonly cloudUnit?: number;
  readonly fontSize?: number; readonly bold?: boolean; readonly align?: string; readonly valign?: string; readonly border?: string; readonly borderWidth?: number;
  readonly lineStep?: number; readonly padding?: number;
  readonly italic?: boolean; readonly underline?: boolean; readonly strike?: boolean;
  /** Pro or Calligraphy, and the share of the width at each point. */
  readonly penType?: string; readonly penWidths?: readonly number[];
  /** A Hyperlink's line: box, dashed, underline or none. */
  readonly link?: string;
  /** A sticky note's color. Its words are its note. */
  readonly sticky?: string;
};
export type LookedMarkup = Omit<KvjobMarkup, "shape"> & {
  readonly shape: KvjobMarkup["shape"] | "highlight" | "underline" | "strikeout" | "squiggly" | "link" | "image";
  readonly style?: Look; readonly rotationDeg?: number; readonly outline?: string; readonly box?: readonly Fraction[]; readonly rings?: readonly (readonly Fraction[])[];
  readonly boxes?: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[];
  /** The same lines of words as four corners each, from the words' own top left round, when they don't run level. */
  readonly quads?: readonly (readonly Fraction[])[];
  /** A measurement, and what it says in Walkthru, at the scale it was drawn at ("12'-6\""). */
  readonly measure?: { readonly kind?: string; readonly dim?: { readonly leader?: number; readonly size?: number } };
  readonly reading?: string;
  /** A Hyperlink's target. An area is a share of its page before that page's /Rotate, as points are. */
  readonly link?: { readonly kind: "url"; readonly href: string } | { readonly kind: "page"; readonly pageId: string }
    | { readonly kind: "area"; readonly pageId: string; readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } };
  /** A picture: its bytes in a data URL, and its size in pixels. */
  readonly image?: { readonly src?: string; readonly width?: number; readonly height?: number };
  /** The recording an audio note plays. Its picture is the microphone. */
  readonly audio?: object;
  readonly note?: string; readonly subject?: string;
  readonly groupId?: string; readonly locked?: boolean;
  /** Survey says it is as Plot, or the walk, sent it. */
  readonly untouched?: boolean;
  /** How it looks in Survey, in a few letters, when the field changed it. */
  readonly print?: string;
  /** Which of "spot", "look" and "words" the field changed since the job came there. A file from an older Survey doesn't say. */
  readonly changedParts?: readonly string[];
  /** The field changed how it looks, told, and put it back, all since the last job came to it. */
  readonly undone?: boolean;
  /** When a look of it was last taken here, as far as that job knew. A file from an older Survey doesn't say. */
  readonly takenSeen?: string;
  /** Which of Survey's looks was taken here last. */
  readonly taken?: { readonly said: string; readonly at: string };
  /** Whether its Note or Subject changed in Survey since the job came there. A file from an older Survey doesn't say. */
  readonly changedFacts?: readonly string[];
  /** When Plot made its last take that the job in Survey knew of. */
  readonly factsSeen?: string;
  /** The Note and Subject taken here from Survey last. */
  readonly factsTaken?: FieldFacts;
  /** The walk's own id for a mark that reached Survey from the walk and not from this job. */
  readonly walkMarkId?: string;
  /** A mark on words in Survey: highlight, underline, strikeout or squiggly. */
  readonly wordMark?: string;
  /** The mark's points with the parts past the page's edge, when it runs off it. */
  readonly bleed?: readonly Fraction[];
};

/** Survey's dashes in points, on and off (src/utils/lineStyleOptions.js); a line over 2 pt stretches them. */
const DASHES: Readonly<Record<string, readonly number[]>> = { dashed: [6, 4], dotted: [2, 4], longDash: [13, 6], dashDot: [11, 4, 2, 4] };
/** The plain red line's width (markupShape in field-changes.ts). */
const FIELD_MARK_WEIGHT_IN = 0.02;
/** Survey's six patterns (hatchFill.js) as ANSI31's lines or ANSI37's cross, turned. */
const HATCHES: Readonly<Record<string, { readonly pattern: string; readonly angleDeg: number }>> = {
  diagonal: { pattern: DEFAULT_HATCH, angleDeg: 0 }, "back-diagonal": { pattern: DEFAULT_HATCH, angleDeg: 90 },
  vertical: { pattern: DEFAULT_HATCH, angleDeg: 45 }, horizontal: { pattern: DEFAULT_HATCH, angleDeg: 135 },
  crosshatch: { pattern: "ANSI37", angleDeg: 0 }, grid: { pattern: "ANSI37", angleDeg: 45 },
};
/** Points between their lines there, and inches between ANSI31's at scale 1. */
const [HATCH_STEP_PT, ANSI_STEP_IN] = [6, 0.125];
/** Survey's name for a hatch on its way out: the nearest eighth of a turn. */
function hatchName(pattern: string, angleDeg: number): string {
  const cross = pattern === "ANSI37";
  const turn = (Math.round(angleDeg / 45) * 45) % (cross ? 90 : 180);
  return Object.keys(HATCHES).find((name) => (HATCHES[name]!.pattern === "ANSI37") === cross && HATCHES[name]!.angleDeg === turn) ?? "diagonal";
}
/** Survey's names for its Endings (LineEndingsPicker.jsx), with Plot's head for each. */
const HEADS: Readonly<Record<string, HeadStyle>> = {
  solidTriangle: "closedArrow", vShape: "vShape", openTriangle: "openTriangle", openCircle: "circle", rOpenArrow: "rOpenArrow",
  rClosedArrow: "rClosedArrow", horizontalLine: "butt", diamond: "diamond", square: "square", slash: "slash",
};
/** A Callout's six. One Plot's Callouts don't have (a diamond off another maker's PDF) comes in Filled. */
const CALLOUT_HEADS_IN: Readonly<Record<string, CalloutHead>> = { none: "none", vShape: "vShape", openCircle: "circle", square: "square", horizontalLine: "butt" };
/** Every head on its way out. `solid` and `openCircle` are Plot's own older ones. */
const headName = (style: string = "solid"): string =>
  style === "solid" ? "solidTriangle" : style === "openCircle" ? "openCircle" : Object.keys(HEADS).find((name) => HEADS[name] === style) ?? "none";

/** Survey's cloud, a number from 1: each step is a bump 14 pt wider, up to 80 (cloudBorderGeometry.js). */
const [BUMP_PT, WIDEST_BUMP_PT] = [14, 80];
function cloudBump(level: number | undefined, inPerPt: number, unit?: number): { bumpIn?: number } | null {
  if (!level || !Number.isFinite(level)) return null;
  const bumpIn = cleanBump(Math.min(WIDEST_BUMP_PT, BUMP_PT * Math.max(1, level)) * cloudUnitOf(unit) * inPerPt);
  return bumpIn === undefined ? {} : { bumpIn };
}
const cloudUnitOf = (unit: unknown): number => (typeof unit === "number" && unit > 0 && Number.isFinite(unit) ? unit : 1);
/** A cloud as the other apps say it: the nearest whole step, and what the bumps are of that step's size when it is off. */
function cloudOut(stroke: StrokeStyle, ptPerIn: number): Pick<Look, "cloud" | "cloudUnit"> {
  const cloud = cloudLevel(stroke, ptPerIn);
  const unit = ((stroke.bumpIn ?? CLOUD_SCALLOP_IN) * ptPerIn) / Math.min(WIDEST_BUMP_PT, BUMP_PT * cloud);
  return { cloud, ...(Math.abs(unit - 1) > 0.03 ? { cloudUnit: round(unit) } : {}) };
}
const cloudLevel = (stroke: StrokeStyle, ptPerIn: number): number => Math.min(6, Math.max(1, Math.round(((stroke.bumpIn ?? CLOUD_SCALLOP_IN) * ptPerIn) / BUMP_PT)));

/** The upright box a mark's corners make about their middle, and how far it is turned. */
export function turnedBox(corners: readonly Point[]): { readonly a: Point; readonly b: Point; readonly deg: number } | null {
  const [tl, tr, br, bl] = corners;
  if (!tl || !tr || !br || !bl) return null;
  const [w, h] = [Math.hypot(tr.xIn - tl.xIn, tr.yIn - tl.yIn) / 2, Math.hypot(bl.xIn - tl.xIn, bl.yIn - tl.yIn) / 2];
  if (!(w > 0) || !(h > 0)) return null;
  const [x, y] = [(tl.xIn + br.xIn) / 2, (tl.yIn + br.yIn) / 2];
  const deg = normalTurn((Math.atan2(tr.yIn - tl.yIn, tr.xIn - tl.xIn) * 180) / Math.PI);
  // A page's own size is rounded to a point, so an upright box can read a hair off.
  return { a: { xIn: x - w, yIn: y - h }, b: { xIn: x + w, yIn: y + h }, deg: Math.abs(deg) < 0.01 ? 0 : deg };
}

const share = (value: unknown, or: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : or);
const seeThrough = (opacity: number) => (opacity < 1 ? { opacity: Math.round(opacity * 100) / 100 } : {});

/**
 * The kind of Shape that holds the mark's own corners. A turned rectangle, a turned ellipse and a cloud
 * round anything but a box would each come in as the upright box around them.
 */
export function markKind(mark: LookedMarkup): KvjobMarkup["shape"] {
  const turned = Boolean(mark.rotationDeg) || mark.outline === "polygon";
  const kind = mark.shape as KvjobMarkup["shape"];
  // A cloud follows its own outline. Bumps round an open line are not Plot's, so that one keeps its path as a plain line.
  if (kind === "cloud" && mark.outline === "polyline") return "polyline";
  if (kind === "cloud" && mark.outline === "ellipse") return "polygon";
  return (turned && (kind === "rectangle" || kind === "cloud") && mark.points.length >= 4) || (kind === "ellipse" && mark.points.length > 8) ? "polygon" : kind;
}

/** The corner of a turned box that had to grow for its words, so the corner it grew from stays put on the page. */
function grownFrom({ a, b, deg }: { readonly a: Point; readonly b: Point; readonly deg: number }, widthIn: number, heightIn: number): Point {
  const [moreW, moreH] = [(widthIn - (b.xIn - a.xIn)) / 2, (heightIn - (b.yIn - a.yIn)) / 2];
  const rad = (deg * Math.PI) / 180;
  const middle = { xIn: (a.xIn + b.xIn) / 2 + moreW * Math.cos(rad) - moreH * Math.sin(rad), yIn: (a.yIn + b.yIn) / 2 + moreW * Math.sin(rad) + moreH * Math.cos(rad) };
  return { xIn: middle.xIn - widthIn / 2, yIn: middle.yIn - heightIn / 2 };
}

/** A Text box or a Callout at its own size: the type, how its words are marked, the box round it, and a border only where it had one. */
function wordsLook(shape: Shape, mark: LookedMarkup, inPerPt: number, toPlan: (point: Fraction) => Point): Shape {
  const { geom } = shape;
  const { style: look, box } = mark;
  if ((geom.kind !== "text" && geom.kind !== "callout") || !look?.fontSize) return shape;
  const sizePt = Math.min(TEXT_SIZE_MAX_PT, Math.max(TEXT_SIZE_MIN_PT, look.fontSize * inPerPt * 72));
  const corners = (box ?? []).map(toPlan);
  if (corners.length < 4) return shape;
  const regular = !look.bold;
  const least = widestWordBoxIn(geom.text, sizePt, regular);
  // A Text box turned on site keeps its own size and stands turned. A Callout's box never turns.
  const turned = geom.kind === "text" ? turnedBox(corners) : null;
  const [xs, ys] = [corners.map((point) => point.xIn), corners.map((point) => point.yIn)];
  const outer = turned?.deg ? turned : { a: { xIn: Math.min(...xs), yIn: Math.min(...ys) }, b: { xIn: Math.max(...xs), yIn: Math.max(...ys) } };
  // Words with nothing drawn round them stay where they were: the other app keeps them further off the box's edge.
  const bare = geom.kind === "text" && !look.border && !look.fill && Number.isFinite(look.padding);
  const inset = bare ? Math.max(0, look.padding! * inPerPt - SHAPE_TEXT_PAD_X_IN) : 0;
  const upright = { ...outer, a: { xIn: outer.a.xIn + inset, yIn: outer.a.yIn + inset }, b: { xIn: outer.b.xIn - inset, yIn: outer.b.yIn - inset } };
  const widthIn = Math.max(upright.b.xIn - upright.a.xIn, least);
  const heightIn = Math.max(upright.b.yIn - upright.a.yIn, shapeTextHeightIn(geom.text, widthIn, sizePt, regular));
  const origin = turned?.deg ? grownFrom({ ...upright, deg: turned.deg }, widthIn, heightIn) : upright.a;
  const { weight: _bold, ...rest } = geom;
  // The mark's color is its words'. The Shape's own line is the border and the arrow.
  const words = shape.stroke.color;
  const line = normalizeHex(look.border) ?? words;
  const align = isTextSide(look.align) ? look.align : "left";
  // Words with no place up and down sit at the top of their box in a walk, centered ones too.
  const valign = isTextRow(look.valign) ? look.valign : geom.kind === "text" && align === "center" ? "top" as const : undefined;
  const head = CALLOUT_HEADS_IN[look.endHead ?? ""];
  const sized = {
    ...rest, origin, widthIn, heightIn, sizePt, ...(regular ? { weight: "regular" as const } : {}),
    background: look.border ? (look.fill ? "border" as const : "outline" as const) : look.fill ? "white" as const : "none" as const,
    ...(geom.kind === "text" || align !== "left" ? { align } : {}), ...(valign ? { valign } : {}),
    ...(geom.kind === "callout" && head ? { head } : {}),
    ...parseWordMarks({ ...look, ink: geom.kind === "callout" || line.toLowerCase() !== words.toLowerCase() ? words : undefined }),
  };
  // White is the box's own (text-background.ts); any other color, or a see-through one, stays on it.
  const fill = normalizeHex(look.fill);
  const see = seeThrough(share(look.fillOpacity, 1));
  const colored = fill && (fill !== TEXT_KNOCKOUT_FILL || see.opacity !== undefined) ? { fill: { kind: "solid" as const, color: fill, ...see } } : {};
  const clouded = look.border ? cloudBump(look.cloud, inPerPt) : null;
  return {
    ...shape, stroke: { ...shape.stroke, color: line, ...clouded }, geom: sized as Shape["geom"], ...colored,
    ...(clouded ? { border: "cloud" as const } : {}), ...(turned?.deg ? { turnDeg: turned.deg } : {}),
  };
}

/** How far a Text box's size may be off before it counts as resized: the two apps keep its words a little closer to, or further off, its edge. */
const TEXT_BOX_SLACK_PT = 10;

/**
 * A Text box or a Callout the field gave another size of type, side, border, Fill or box: the Shape with the look the
 * field has now, and all that was its own. Null when it looks the same. `looked` is the field's mark as Plot draws it.
 */
export function rewordedLook(shape: Shape, looked: Shape, inPerPt: number): Shape | null {
  const [was, now] = [lookOf(shape, 1 / inPerPt), lookOf(looked, 1 / inPerPt)];
  const [a, b] = [shape.geom, looked.geom];
  if (!was || !now || (a.kind !== "text" && a.kind !== "callout") || (b.kind !== "text" && b.kind !== "callout") || a.kind !== b.kind) return null;
  const same = (one: unknown, other: unknown) => (typeof one === "number" && typeof other === "number"
    ? Math.abs(one - other) <= Math.max(0.05, Math.abs(one) * 0.03) : one === other);
  // The color is told on its own.
  const { border: wasBorder, ...wasRest } = was as Record<string, unknown>;
  const { border: nowBorder, ...nowRest } = now as Record<string, unknown>;
  const names = new Set([...Object.keys(wasRest), ...Object.keys(nowRest)]);
  const sized = [[a.widthIn, b.widthIn], [a.heightIn, b.heightIn]].some(([one, other]) => Math.abs((one ?? 0) - (other ?? 0)) > TEXT_BOX_SLACK_PT * inPerPt);
  if (!sized && Boolean(wasBorder) === Boolean(nowBorder) && [...names].every((name) => same(wasRest[name], nowRest[name]))) return null;
  const { fill: _fill, border: _border, turnDeg: _turn, ...rest } = shape;
  const { fill, border, turnDeg } = looked;
  return { ...rest, geom: b, stroke: looked.stroke, ...(fill ? { fill } : {}), ...(border ? { border } : {}), ...(turnDeg ? { turnDeg } : {}) } as Shape;
}

/** `inPerPt`: how many inches of the plan one point of the mark's own page covers. */
export function markLook(shape: Shape, mark: LookedMarkup, inPerPt: number, toPlan: (point: Fraction) => Point): Shape {
  const look = mark.style;
  if (!look || typeof look !== "object") return shape;
  const drawn = look.width ?? look.borderWidth;
  const width = typeof drawn === "number" && drawn > 0 ? drawn : null;
  const weightIn = width ? Math.min(MAX_WEIGHT_IN, Math.max(MIN_WEIGHT_IN, width * inPerPt)) : shape.stroke.weightIn;
  const stroke: StrokeStyle = {
    ...shape.stroke,
    weightIn,
    ...(look.dash && DASHES[look.dash] ? { dash: storedDash(DASHES[look.dash]!.map((run) => run * Math.max(1, (width ?? 1) / 2) * inPerPt), weightIn) } : {}),
    ...seeThrough(share(look.opacity, 1)),
    ...(look.highlighter ? { blend: "multiply" as const } : {}),
    ...(mark.shape === "cloud" ? cloudBump(look.cloud, inPerPt, look.cloudUnit) : {}),
  };
  if (shape.geom.kind === "text" || shape.geom.kind === "callout") return wordsLook({ ...shape, stroke }, mark, inPerPt, toPlan);
  let { geom } = shape;
  let fill: FillStyle | undefined;
  const closed = geom.kind === "rectangle" || geom.kind === "cloud" || (geom.kind === "polyline" && geom.closed);
  const fillColor = normalizeHex(look.fill);
  if (closed && look.hatch) {
    const under = fillColor ? { under: { color: fillColor, ...seeThrough(share(look.fillOpacity, 1)) } } : {};
    const scale = Math.min(MAX_HATCH_SCALE, Math.max(MIN_HATCH_SCALE, (HATCH_STEP_PT * inPerPt) / ANSI_STEP_IN));
    fill = { kind: "hatch", ...(HATCHES[look.hatch] ?? HATCHES.diagonal!), color: stroke.color, scale, ...under };
  } else if (closed && fillColor) fill = { kind: "solid", color: fillColor, ...seeThrough(share(look.fillOpacity, 1)) };
  // Ink the eraser cut is an outline with its holes, already as wide as the ink was.
  if (geom.kind === "polyline" && geom.closed && look.ink) {
    const holes = (mark.rings ?? []).slice(1).map((ring) => ring.map(toPlan));
    if (holes.length) geom = { ...geom, holes };
    return { ...shape, geom, stroke: { ...stroke, weightIn: MIN_WEIGHT_IN, dash: [] }, ...(fill ? { fill } : {}) };
  }
  if (geom.kind === "line" || geom.kind === "arrow") {
    const mid = look.midpoint && Number.isFinite(look.midpoint.x) && Number.isFinite(look.midpoint.y) ? toPlan(look.midpoint) : geom.mid;
    // Survey's bend runs smoothly through its middle point.
    const bend = { mid, ...(mid ? { curved: true as const } : {}) };
    const [start, end] = [HEADS[look.startHead ?? ""], HEADS[look.endHead ?? ""]];
    if (start || end) geom = { ...geom, kind: "arrow", ...bend, heads: { ...defaultHeads({ start: Boolean(start), end: Boolean(end) }), ...(start ? { startStyle: start } : {}), ...(end ? { endStyle: end } : {}) } };
    else if (look.endHead === "none") geom = { kind: "line", a: geom.a, b: geom.b, ...bend };
    else geom = { ...geom, ...bend };
  }
  if (geom.kind === "pen" && !look.highlighter && Array.isArray(look.penWidths)) {
    geom = { ...geom, ...parseInk({ pen: look.penType, widths: look.penWidths.map((share) => Math.min(4, share)) }, geom.points.length) };
  }
  const cloud = mark.shape === "cloud" && geom.kind === "polyline" && geom.closed ? { border: "cloud" as const } : {};
  return { ...shape, geom, stroke, ...(fill ? { fill } : {}), ...cloud };
}

function headsOf(heads: Arrowheads): Pick<Look, "startHead" | "endHead"> {
  return { ...(heads.start ? { startHead: headName(heads.startStyle) } : {}), ...(heads.end ? { endHead: headName(heads.endStyle) } : {}) };
}

const round = (value: number) => Math.round(value * 100) / 100;
function dashName(dash: readonly number[]): string {
  const [on = 0, off = 1] = dash;
  return dash.length > 2 ? "dashDot" : on < off ? "dotted" : on > off * 2 ? "longDash" : "dashed";
}

/**
 * Ink the eraser cut is a filled outline with no line of its own. Its other pieces are rings of the same Shape (even-odd),
 * so it moves, changes and goes as one mark (KAL-1055).
 */
export function isErasedInk({ geom, fill, stroke }: Shape): boolean {
  if (geom.kind !== "polyline" || !geom.closed) return false;
  return Boolean(geom.holes?.length) || (stroke.weightIn === MIN_WEIGHT_IN && !stroke.dash.length && fill?.kind === "solid"
    && fill.color.toLowerCase() === stroke.color.toLowerCase() && (fill.opacity ?? 1) === (stroke.opacity ?? 1));
}

const INK_PIECE = /:outline:\d+$/;
/** The mark this id is a piece of, or null: another app names the pieces the eraser left after the first one. */
export const inkPieceOf = (id: string): string | null => (INK_PIECE.test(id) ? id.replace(INK_PIECE, "") : null);

type InkRing = readonly { readonly xIn: number; readonly yIn: number }[];
/** Its rings a piece at a time: an outline, then the holes in it. A ring inside an even number of others is an outline. */
export function inkPieces(rings: readonly InkRing[]): InkRing[][] {
  const inside = (ring: InkRing, other: InkRing) => ring.filter((point) => insideRing(point, other)).length * 2 > ring.length;
  const around = rings.map((ring) => rings.filter((other) => other !== ring && inside(ring, other)));
  return rings.flatMap((ring, index) => (around[index]!.length % 2 ? [] : [[
    ring, ...rings.filter((_hole, at) => around[at]!.length === around[index]!.length + 1 && around[at]!.includes(ring)),
  ]]));
}

/** A file's marks with the pieces of erased ink put back on the first one, as more of its rings. */
export function inkInOnePiece<Mark>(marks: readonly Mark[]): readonly Mark[] {
  type Piece = Pick<LookedMarkup, "id" | "pageId" | "points" | "rings" | "style">;
  const isInk = (mark: Piece | null | undefined): mark is Piece & { readonly id: string } => Boolean(mark?.style?.ink && typeof mark.id === "string" && Array.isArray(mark.points));
  const keyOf = (pageId: unknown, id: string) => JSON.stringify([pageId, id]);
  const pieces = new Map<string, (readonly Fraction[])[]>();
  const firsts = new Set(marks.flatMap((raw) => { const mark = raw as Piece | null; return isInk(mark) && !inkPieceOf(mark.id) ? [keyOf(mark.pageId, mark.id)] : []; }));
  const ringsOf = (mark: Piece) => (mark.rings?.length ? mark.rings : [mark.points]);
  const kept = marks.filter((raw) => {
    const mark = raw as Piece | null;
    const whole = isInk(mark) ? inkPieceOf(mark.id) : null;
    const key = whole && keyOf(mark!.pageId, whole);
    if (!key || !firsts.has(key)) return true;
    pieces.set(key, [...(pieces.get(key) ?? []), ...ringsOf(mark!)]);
    return false;
  });
  if (!pieces.size) return marks;
  return kept.map((raw) => {
    const mark = raw as Piece | null;
    const more = isInk(mark) ? pieces.get(keyOf(mark.pageId, mark.id)) : undefined;
    return more ? { ...raw, rings: [...ringsOf(mark!), ...more] } : raw;
  });
}

/** A field mark's look on its way out to Survey, so what came in from a walk reads the same there. Undefined for the plain red line. */
export function lookOf(shape: Shape, ptPerIn: number): Look | undefined {
  const { stroke, fill, geom } = shape;
  if (geom.kind === "text" || geom.kind === "callout") {
    // Words with no size of their own, or a leader with no bend, go out as they always have.
    if (geom.sizePt === undefined || (geom.kind === "callout" && !geom.knee)) return undefined;
    const card = cardFill(shape);
    return {
      opacity: stroke.opacity ?? 1, fontSize: round((geom.sizePt / 72) * ptPerIn), lineStep: 1.25, padding: round(SHAPE_TEXT_PAD_X_IN * ptPerIn),
      ...(geom.weight === "regular" ? {} : { bold: true }), ...(textSideOf(geom) === "left" ? {} : { align: textSideOf(geom) }),
      // Said for every Callout: Survey puts one that says nothing in the middle.
      ...(geom.kind === "callout" || textRowOf(geom) !== "top" ? { valign: textRowOf(geom) } : {}),
      ...(geom.italic ? { italic: true } : {}), ...(geom.underline ? { underline: true } : {}), ...(geom.strike ? { strike: true } : {}),
      ...(geom.kind === "callout" && geom.head ? { endHead: headName(geom.head) } : {}),
      ...(textBordered(geom) ? { border: stroke.color, borderWidth: round(stroke.weightIn * ptPerIn), ...(stroke.dash.length ? { dash: dashName(stroke.dash) } : {}) } : {}),
      ...(drawsCloud(shape) ? { cloud: cloudLevel(stroke, ptPerIn) } : {}),
      ...(card ? { fill: card.color, fillOpacity: card.opacity ?? 1 } : {}),
    };
  }
  if (!shape.link && shape.border !== "cloud" && stroke.weightIn === FIELD_MARK_WEIGHT_IN && !stroke.dash.length && stroke.opacity === undefined && !stroke.blend && (!fill || fill.kind === "none") && !(geom.kind === "pen" && geom.pen)) return undefined;
  return {
    width: round(stroke.weightIn * ptPerIn),
    opacity: stroke.opacity ?? 1,
    ...(stroke.dash.length ? { dash: dashName(stroke.dash) } : {}),
    ...(isErasedInk(shape) ? { ink: true } : {}),
    ...(shape.border === "cloud" || geom.kind === "cloud" ? cloudOut(stroke, ptPerIn) : {}),
    ...(geom.kind === "arrow" ? headsOf(geom.heads) : {}),
    ...(stroke.blend === "multiply" && geom.kind === "pen" ? { highlighter: true } : {}),
    ...(geom.kind === "pen" && geom.pen && geom.widths ? { penType: geom.pen, penWidths: geom.widths } : {}),
    ...(fill?.kind === "solid" ? { fill: fill.color, fillOpacity: fill.opacity ?? 1 } : {}),
    ...(fill?.kind === "hatch" ? { hatch: hatchName(fill.pattern, fill.angleDeg), ...(fill.under ? { fill: fill.under.color, fillOpacity: fill.under.opacity ?? 1 } : {}) } : {}),
  };
}

/** A line or an arrow with the ends and the bend the field has on it now, at the spot it has here. Null when they are the same. */
function endsNow(geom: Shape["geom"], looked: Shape["geom"], now: Look, inPerPt: number): Shape["geom"] | null {
  if ((geom.kind !== "line" && geom.kind !== "arrow") || (looked.kind !== "line" && looked.kind !== "arrow") || geom === looked) return null;
  const endsOf = (one: typeof geom) => JSON.stringify(one.kind === "arrow" ? headsOf(one.heads) : {});
  // A file that says nothing about the ends leaves them.
  const said = now.startHead !== undefined || now.endHead !== undefined || looked.kind === "line";
  const [was, is] = [geom.mid, looked.mid];
  const bent = was && is ? Math.hypot(was.xIn - is.xIn, was.yIn - is.yIn) > 2 * inPerPt : Boolean(was) !== Boolean(is);
  if (!bent && (!said || endsOf(geom) === endsOf(looked))) return null;
  const { mid: _mid, ...line } = geom;
  return { a: line.a, b: line.b, ...(said ? (looked.kind === "arrow" ? { kind: "arrow", heads: looked.heads } : { kind: "line" }) : geom.kind === "arrow" ? { kind: "arrow", heads: geom.heads } : { kind: "line" }), mid: is, ...("curved" in looked && looked.curved ? { curved: true } : {}) } as Shape["geom"];
}

/**
 * A field mark with the line and Fill the field gave it since Plot sent it, or null when it looks as it did: a width, an
 * opacity, a line style, a Fill or a hatch (KAL-1055). Its spot, color and heads aren't judged here. Sizes come back a
 * little off, so only a change someone would see counts.
 */
export function restyled(shape: Shape, mark: LookedMarkup, inPerPt: number, looked: Shape = shape): Shape | null {
  const { style: now } = mark;
  const { geom } = shape;
  const drawn = ["line", "arrow", "rectangle", "cloud", "pen"].includes(geom.kind) || (geom.kind === "polyline" && !geom.holes?.length);
  if (!now || typeof now !== "object" || !drawn || shape.link || !(inPerPt > 0)) return null;
  // Survey draws a plain red line 1 pt wide.
  const was = lookOf(shape, 1 / inPerPt) ?? { width: 1, opacity: 1 };
  const off = (a: number, b: number) => Math.abs(a - b) > 0.04;
  const wide = typeof now.width === "number" && now.width > 0 && Math.abs(now.width - was.width!) > Math.max(0.2, was.width! * 0.15);
  const seen = off(share(now.opacity, 1), share(was.opacity, 1));
  const dashed = (now.dash ?? "") !== (was.dash ?? "") && !(now.dash && !DASHES[now.dash]);
  const closed = geom.kind === "rectangle" || geom.kind === "cloud" || (geom.kind === "polyline" && geom.closed);
  const [fill, before] = [normalizeHex(now.fill), normalizeHex(was.fill)];
  const filled = closed && (fill !== before || (now.hatch ?? "") !== (was.hatch ?? "") || Boolean(fill && off(share(now.fillOpacity, 1), share(was.fillOpacity, 1))));
  const ends = endsNow(geom, looked.geom, now, inPerPt);
  const cloudy = geom.kind === "cloud" || shape.border === "cloud";
  const bumps = cloudy && looked !== shape && typeof now.cloud === "number" ? cloudBump(now.cloud, inPerPt, now.cloudUnit) : null;
  // One that says only its step is told by the step.
  const bumped = bumps && (now.cloudUnit === undefined
    ? Math.max(1, Math.min(6, Math.round(now.cloud!))) !== cloudLevel(shape.stroke, 1 / inPerPt)
    : Math.abs((bumps.bumpIn ?? CLOUD_SCALLOP_IN) / (shape.stroke.bumpIn ?? CLOUD_SCALLOP_IN) - 1) > 0.08);
  if (!wide && !seen && !dashed && !filled && !ends && !bumped) return null;
  const next = markLook({ ...shape, fill: undefined } as Shape, { ...mark, style: { width: wide ? now.width : was.width, opacity: now.opacity, dash: now.dash, fill: now.fill, fillOpacity: now.fillOpacity, hatch: now.hatch } } as LookedMarkup, inPerPt, () => ({ xIn: 0, yIn: 0 }));
  const { opacity: _opacity, ...stroke } = shape.stroke;
  const { fill: _fill, ...rest } = shape;
  return {
    ...rest,
    ...(ends ? { geom: ends } : {}),
    stroke: {
      ...stroke,
      ...(bumped ? { bumpIn: bumps!.bumpIn } : {}),
      ...(wide ? { weightIn: next.stroke.weightIn } : {}),
      ...(dashed ? { dash: now.dash ? next.stroke.dash : [] } : {}),
      ...seeThrough(seen ? share(now.opacity, 1) : share(shape.stroke.opacity, 1)),
    },
    ...(filled ? (next.fill ? { fill: next.fill } : {}) : shape.fill ? { fill: shape.fill } : {}),
  };
}

/**
 * Quarter turns the words run clockwise from left to right. The boxes are upright on the page before its /Rotate, where a
 * sideways page's words run up or down. The mark's points still start at the words' own top left and run along their top.
 */
function wordTurns(points: readonly Fraction[] | undefined): number {
  const [from, to] = points ?? [];
  if (!from || !to || points!.length < 4) return 0;
  const [across, down] = [to.x - from.x, to.y - from.y];
  return Math.abs(across) >= Math.abs(down) ? (across < 0 ? 2 : 0) : down > 0 ? 1 : 3;
}

/** A mark on words, a line of words at a time: a highlight lies over them see-through, the others are lines. Null for any other mark. */
export function wordMarkShapes(base: Shape, mark: LookedMarkup, inPerPt: number, toPlan: (point: Fraction) => Point): Shape[] | null {
  const { shape: kind, boxes } = mark;
  if (kind !== "highlight" && kind !== "underline" && kind !== "strikeout" && kind !== "squiggly") return null;
  const turns = wordTurns(mark.points);
  return (boxes ?? []).flatMap((box, index): Shape[] => {
    if (![box.x, box.y, box.width, box.height].every(Number.isFinite)) return [];
    const corners = mark.quads?.[index];
    const quad = corners?.length === 4 && corners.every((one) => Number.isFinite(one?.x) && Number.isFinite(one?.y)) ? corners : null;
    const at = (across: number, down: number) => {
      if (quad) {
        const [tl, tr, , bl] = quad as [Fraction, Fraction, Fraction, Fraction];
        return toPlan({ x: tl.x + (tr.x - tl.x) * across + (bl.x - tl.x) * down, y: tl.y + (tr.y - tl.y) * across + (bl.y - tl.y) * down });
      }
      const [x, y] = ([[across, down], [1 - down, across], [1 - across, 1 - down], [down, 1 - across]] as const)[turns]!;
      return toPlan({ x: box.x + box.width * x, y: box.y + box.height * y });
    };
    const id = index ? `${base.id}:line:${index}` : base.id;
    const see = seeThrough(share(mark.style?.opacity, 1));
    if (kind === "highlight") {
      const geom = { kind: "polyline" as const, points: [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], closed: true };
      // The Fill has no blend of its own, so it is never solid over the words.
      const opacity = Math.min(share(mark.style?.opacity, 0.5), 0.5);
      return [{ ...base, id, geom, stroke: { ...base.stroke, weightIn: MIN_WEIGHT_IN, opacity: 0 }, fill: { kind: "solid" as const, color: base.stroke.color, opacity } }];
    }
    const down = kind === "strikeout" ? 0.55 : 0.95;
    const stroke = { ...base.stroke, weightIn: Math.max(MIN_WEIGHT_IN, 1.2 * inPerPt), ...see };
    if (kind !== "squiggly") return [{ ...base, id, stroke, geom: { kind: "line" as const, a: at(0, down), b: at(1, down), mid: null } }];
    const steps = 24;
    const points = Array.from({ length: steps + 1 }, (_, step) => at(step / steps, step % 2 ? 1 : 0.88));
    return [{ ...base, id, stroke, geom: { kind: "polyline" as const, points, closed: false } }];
  });
}

/** Survey's own dimension line (src/utils/measure/dimensionLine.js), in points. */
const DIMENSION_LEADER_PT = 15.31;
const DIMENSION_CAPTION_PT = 9;

/**
 * A measurement with what it says: a length is a Dimension, any other the mark and its words in the middle.
 * The words are the walk's own, so a Sheet at another scale never changes a number read on site.
 */
export function measureShapes(shape: Shape, mark: LookedMarkup, inPerPt: number): Shape[] {
  const words = cleanDimensionWords(mark.reading)?.replaceAll("<>", "");
  if (!mark.measure || !words) return [shape];
  const { geom } = shape;
  const { leader, size } = mark.measure.dim ?? {};
  const textPt = Math.min(TEXT_SIZE_MAX_PT, Math.max(TEXT_SIZE_MIN_PT, (typeof size === "number" && size > 0 ? size : DIMENSION_CAPTION_PT) * inPerPt * 72));
  if (mark.measure.kind === "length" && (geom.kind === "line" || geom.kind === "arrow")) {
    const offsetIn = (typeof leader === "number" && Number.isFinite(leader) ? leader : DIMENSION_LEADER_PT) * inPerPt;
    // A Dimension keeps its own thin line: the arrowheads and the gap under the words are cut for it.
    return [{ ...shape, stroke: { ...shape.stroke, dash: [], weightIn: DIMENSION_WEIGHT_IN }, geom: { kind: "dimension", a: geom.a, b: geom.b, angleRad: null, offsetIn, textPt, ends: "arrow", roundIn: DEFAULT_DIMENSION_STYLE.roundIn, aLink: null, bLink: null, words } }];
  }
  if (geom.kind !== "polyline" || !geom.points.length) return [shape];
  // An angle reads at its corner; the rest read in the middle.
  const at = mark.measure.kind === "angle" ? [geom.points[1] ?? geom.points[0]!] : geom.points;
  const middle = (axis: "xIn" | "yIn") => at.reduce((sum, point) => sum + point[axis], 0) / at.length;
  const widthIn = widestWordBoxIn(words.replaceAll(" ", "0"), textPt, true);
  const heightIn = shapeTextHeightIn(words, widthIn, textPt, true);
  const origin = { xIn: middle("xIn") - widthIn / 2, yIn: middle("yIn") - heightIn / 2 };
  const { fill: _fill, border: _border, ...plain } = shape;
  return [shape, { ...plain, id: `${shape.id}:reading`, stroke: { ...shape.stroke, dash: [], weightIn: MIN_WEIGHT_IN }, geom: { kind: "text", origin, widthIn, heightIn, text: words, sizePt: textPt, weight: "regular", align: "center", background: "white" } }];
}

const NAMES: Readonly<Record<string, readonly [string, string]>> = { counter: ["counter pin", "counter pins"], link: ["link", "links"], image: ["picture", "pictures"] };

/** What Plot can't draw of a page's marks, in one note a page. */
export function marksLeftOutWords(kinds: readonly string[], page: string, app: string): string {
  const words = Object.entries(NAMES).flatMap(([kind, [one, many]]) => {
    const count = kinds.filter((entry) => entry === kind).length;
    return count ? [`${count} ${count === 1 ? one : many}`] : [];
  });
  const list = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
  return `Plot can't draw ${list} on ${page}, so ${kinds.length === 1 ? "it stays" : "they stay"} in ${app}.`;
}
export const isKnownLeftOut = (kind: unknown): kind is string => typeof kind === "string" && kind in NAMES;
