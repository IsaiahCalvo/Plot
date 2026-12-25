import { distance, type Point } from "./geom.ts";
import { isLayerHidden, isDeviceHidden } from "./layers.ts";
import { textBackgroundOf } from "./text-background.ts";
import { textInkBoxes } from "./text-ink.ts";
import { planScaleOf, polylineLengthIn, spacingOf, trunkOf, type Pathway } from "./pathways.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import type { Device } from "./device.ts";
import { existingConduitFill, type ExistingFill } from "./conduit-size.ts";
import type { Sheet } from "./sheet.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { canvasPt, TYPE } from "./paper-tokens.ts";

/**
 * What each Pathway paints, in paper inches inside the Viewport. The desk
 * (src/sheet/pathway-layer.ts) and the issued PDF (print-pathways.ts) both
 * draw exactly this, so print matches the screen:
 *
 * - Home run: a solid line with an arrowhead at the closet end and TO IDF-1 beside it.
 * - Conduit: a heavier solid line with its size along it, 3/4"C.
 * - J-hooks: a dashed line with a small hook at every spacing.
 * - Cable tray: two thin parallel lines, as wide as the tray at the plan's scale.
 */

export type PathwayStroke = { readonly points: readonly Point[]; readonly weightIn: number; readonly dash: readonly number[] };
/** Left end of the baseline, as a PDF text run and an SVG `<text>` both place it. */
export type PathwayLabel = { readonly text: string; readonly xIn: number; readonly yIn: number; readonly sizePt: number; readonly bold: boolean };
export type PathwayDrawing = {
  readonly id: string;
  readonly strokes: readonly PathwayStroke[];
  /** Solid shapes: the home run's arrowhead. */
  readonly fills: readonly (readonly Point[])[];
  /**
   * Paper inches of white each side of the strokes and fills, under them: a home run on a photo
   * (an aerial) wears one so it reads over dark roofs and lots (UI audit 17). Absent: none.
   */
  readonly haloIn?: number;
  readonly labels: readonly PathwayLabel[];
};

/** A home run that leaves this floor for a closet above or below, and the Sheet that shows the closet (pathway-floors.ts). */
export type RunLeave = { readonly way: "up" | "down"; readonly see?: string };

/** The riser mark a run that leaves the floor ends on: a ring, with a dot for up and a cross for down, as a conduit turned up or down is drawn. */
export const RISER_MARK_R_IN = 0.08;

export const HOME_RUN_IN = 0.02;
/** A home run's white edge on a photo: about 0.6 pt each side, the width of a label's halo at 3 pt type. */
export const HOME_RUN_HALO_IN = 0.008;
export const CONDUIT_IN = 0.035;
/**
 * A J-hook route is the job's pathway for a backbone, so it prints at a conduit's weight in long dashes: at 0.015 in with
 * short dashes it printed as a faint dotted line, under half a point on 11x17, that a scan lost (Linde Keasbey, blind
 * test set 5 job 03 gap 5; EDC's own layout draws its route bold).
 */
export const JHOOK_IN = CONDUIT_IN;
export const JHOOK_DASH: readonly number[] = [0.2, 0.08];
export const TRAY_RAIL_IN = 0.01;
const ARROW_LONG_IN = 0.13;
const ARROW_HALF_IN = 0.05;
const HOOK_OUT_IN = 0.07;
const HOOK_CURL_IN = 0.03;
/** A route's words and its "TO MDF" print at Schneider's plan note size on 11x17 (6.29 pt), in canvas points (UI audit 18: they printed at 2.7 and 3.2 pt). */
const LABEL_PT = canvasPt(TYPE.planNote);
const CLOSET_PT = canvasPt(TYPE.planNote);
/** Height of a label's capitals on paper, for placing it clear of the line. */
const capIn = (pt: number): number => (pt / 72) * 0.72;

type Unit = { readonly x: number; readonly y: number };

function unit(a: Point, b: Point): Unit {
  const length = distance(a, b) || 1;
  return { x: (b.xIn - a.xIn) / length, y: (b.yIn - a.yIn) / length };
}

const at = (p: Point, u: Unit, d: number): Point => ({ xIn: p.xIn + u.x * d, yIn: p.yIn + u.y * d });

/** A label's box centered so its near edge sits `gapIn` from `from`, out along `u`. */
function labelOut(text: string, from: Point, u: Unit, gapIn: number, sizePt: number, bold: boolean): PathwayLabel {
  const w = bold ? boldWidthIn(text, sizePt) : regularWidthIn(text, sizePt);
  const h = capIn(sizePt);
  const reach = gapIn + Math.abs(u.x) * (w / 2) + Math.abs(u.y) * (h / 2);
  const c = at(from, u, reach);
  return { text, xIn: c.xIn - w / 2, yIn: c.yIn + h / 2, sizePt, bold };
}

/** Real inches from a typed size: 12", 3/4", 1 1/2", or a bare number. Null when it is not one. */
export function sizeInches(size: string | undefined): number | null {
  const match = /^\s*(\d+(?:\.\d+)?)?(?:\s*(\d+)\/(\d+))?\s*(?:"|in)?\s*$/i.exec(size ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  const whole = match[1] ? Number(match[1]) : 0;
  const part = match[2] && match[3] && Number(match[3]) > 0 ? Number(match[2]) / Number(match[3]) : 0;
  const value = whole + part;
  return value > 0 ? value : null;
}

/** The point and direction `d` paper inches along the route. */
function along(points: readonly Point[], d: number): { point: Point; u: Unit } | null {
  let walked = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const length = distance(a, b);
    if (length > 0 && walked + length >= d) return { point: at(a, unit(a, b), d - walked), u: unit(a, b) };
    walked += length;
  }
  return null;
}

/** The route moved `offsetIn` to its left, corners mitered (clamped so a sharp turn cannot spike). */
export function offsetPolyline(points: readonly Point[], offsetIn: number): Point[] {
  const normals = points.slice(1).map((b, i) => {
    const u = unit(points[i]!, b);
    return { x: u.y, y: -u.x };
  });
  return points.map((p, i) => {
    const before = normals[i - 1] ?? normals[i]!;
    const after = normals[i] ?? normals[i - 1]!;
    const mx = before.x + after.x;
    const my = before.y + after.y;
    const ml = Math.hypot(mx, my) || 1;
    const cos = Math.max(0.35, (mx / ml) * after.x + (my / ml) * after.y);
    return { xIn: p.xIn + (mx / ml) * (offsetIn / cos), yIn: p.yIn + (my / ml) * (offsetIn / cos) };
  });
}

function longestSegment(points: readonly Point[]): { a: Point; b: Point } {
  let best = { a: points[0]!, b: points[1] ?? points[0]! };
  for (let i = 1; i < points.length; i += 1) {
    if (distance(points[i - 1]!, points[i]!) > distance(best.a, best.b)) best = { a: points[i - 1]!, b: points[i]! };
  }
  return best;
}

/** A label beside the middle of the longest run, on the side away from the page's bottom right. */
function sideLabel(points: readonly Point[], text: string, gapIn: number): PathwayLabel {
  const { a, b } = longestSegment(points);
  const u = unit(a, b);
  const left = { x: u.y, y: -u.x };
  const side = left.y < 0 || (left.y === 0 && left.x < 0) ? left : { x: -left.x, y: -left.y };
  return labelOut(text, { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 }, side, gapIn, LABEL_PT, false);
}

/**
 * A home run that ends on the panel in the closet stops at the panel's
 * glyph: the arrow touches it and TO IDF-1 sits beside the shaft, never under it.
 */
function homeRunDrawing(pathway: Pathway, clearIn: number, glyphs: readonly GlyphBox[] = [], words: readonly WordBox[] = [], leave?: RunLeave): Omit<PathwayDrawing, "id"> {
  const pts = pathway.points;
  const end = pts[pts.length - 1]!;
  const prev = pts[pts.length - 2]!;
  const u = unit(prev, end);
  const tip = at(end, u, -Math.min(clearIn, distance(prev, end) * 0.5));
  const long = Math.min(ARROW_LONG_IN, distance(prev, tip) * 0.6);
  const base = at(tip, u, -long);
  const n = { x: u.y, y: -u.x };
  const head = [tip, at(base, n, ARROW_HALF_IN), at(base, n, -ARROW_HALF_IN)];
  // The line stops inside the head, so its square end never pokes past the point.
  const line = [...pts.slice(0, -1), at(tip, u, -long * 0.5)];
  const to = pathway.toLabel?.trim();
  // Beside the shaft at the arrow's base, not past the tip: past the tip is
  // the panel and its tag bubble, and the words landed on both.
  const side = n.y < 0 || (n.y === 0 && n.x < 0) ? n : { x: -n.x, y: -n.y };
  const said = to ? `${leave ? `${leave.way.toUpperCase()} ` : ""}TO ${to.toUpperCase()}` : "";
  // Where he put it by hand, else Plot's clear spot beside the shaft.
  const first = !said ? null : pathway.labelAt ? labelCentered(said, pathway.labelAt) : closetLabel(said, base, u, side, distance(prev, base), glyphs, words);
  // The Sheet that shows the closet goes on a second line, so the words stay as narrow as TO MDF was.
  const labels = first ? [first, ...(leave?.see ? [{ ...first, text: `SEE ${leave.see}`, yIn: first.yIn + (first.sizePt * 1.2) / 72 }] : [])] : [];
  return { strokes: [{ points: line, weightIn: HOME_RUN_IN, dash: [] }], fills: [head], labels };
}

/** A closet label where he put it: its words' middle on the spot. */
function labelCentered(text: string, middle: Point): PathwayLabel {
  const w = boldWidthIn(text, CLOSET_PT);
  const h = capIn(CLOSET_PT);
  return { text, xIn: middle.xIn - w / 2, yIn: middle.yIn + h / 2, sizePt: CLOSET_PT, bold: true };
}

/**
 * TO ROOM 120 beside the shaft, clear of every Device glyph: the panel the run
 * ends near printed on its words when the end stopped just short of it
 * (Manchester 13). The usual side first, then the other, then further back
 * along the shaft; when nothing is clear, the usual spot.
 */
/** A Text box on the plan (a closet's name, a note), in Viewport inches: TO MDF keeps off it. */
export type WordBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

function closetLabel(text: string, base: Point, u: Unit, side: Unit, room: number, glyphs: readonly GlyphBox[], words: readonly WordBox[] = []): PathwayLabel {
  const other = { x: -side.x, y: -side.y };
  const w = boldWidthIn(text, CLOSET_PT);
  const h = capIn(CLOSET_PT);
  const pad = 0.04;
  const overlap = (label: PathwayLabel, x0: number, y0: number, x1: number, y1: number): number =>
    Math.max(0, Math.min(label.xIn + w, x1 + pad) - Math.max(label.xIn, x0 - pad)) * Math.max(0, Math.min(label.yIn, y1 + pad) - Math.max(label.yIn - h, y0 - pad));
  // What a spot covers: a Device's symbol counts far more than words, so when no spot is clear
  // the label lands on a room name sooner than on the panel it points at (Rutgers Prep B01).
  const cost = (label: PathwayLabel): number =>
    glyphs.reduce((sum, g) => sum + 20 * overlap(label, g.xIn - g.widthIn / 2, g.yIn - g.heightIn / 2, g.xIn + g.widthIn / 2, g.yIn + g.heightIn / 2), 0) +
    words.reduce((sum, box) => sum + overlap(label, box.x0, box.y0, box.x1, box.y1), 0);
  // Further out from the shaft too: the closet's own name often sits right beside the arrow (Noor-Ul-Iman, third look pass).
  let best: { label: PathwayLabel; cost: number } | null = null;
  for (const out of [0, 0.14, 0.3]) {
    for (const back of [0.04, 0.12, 0.24, 0.4, 0.7, 1.1].filter((d, i) => i === 0 || d < room)) {
      for (const way of [side, other]) {
        const label = labelOut(text, at(base, u, -back), way, ARROW_HALF_IN + 0.04 + out, CLOSET_PT, true);
        const c = cost(label);
        if (c === 0) return label;
        if (!best || c < best.cost - 1e-9) best = { label, cost: c };
      }
    }
  }
  return best!.label;
}

/** A route's own words, then the cables it carries closet to closet ("BB-01 N1, 260 FT"), as one label. */
function withCarried(words: string, carries?: string): string {
  return carries ? (words ? `${words}; ${carries}` : carries) : words;
}

function jHookDrawing(pathway: Pathway, scale: number | null, carries?: string): Omit<PathwayDrawing, "id"> {
  const pts = pathway.points;
  // Real spacing at the plan's scale; an unscaled plan shows a hook every half inch.
  const step = Math.max(0.12, scale ? spacingOf(pathway) * 12 * scale : 0.5);
  const total = polylineLengthIn(pts);
  const hooks: PathwayStroke[] = [];
  for (let d = step / 2; d < total && hooks.length < 400; d += step) {
    const spot = along(pts, d);
    if (!spot) break;
    const n = { x: spot.u.y, y: -spot.u.x };
    const out = at(spot.point, n, HOOK_OUT_IN);
    hooks.push({ points: [spot.point, out, at(out, spot.u, HOOK_CURL_IN)], weightIn: TRAY_RAIL_IN * 1.2, dash: [] });
  }
  // The backbone it carries, tag and length, beside it: EDC tags its route "CP-001 3 Pair ..." (Linde Keasbey layout, round 2 gap 3).
  const labels = carries ? [sideLabel(pts, carries, HOOK_OUT_IN + 0.05)] : [];
  return { strokes: [{ points: pts, weightIn: JHOOK_IN, dash: JHOOK_DASH }, ...hooks], fills: [], labels };
}

function trayDrawing(pathway: Pathway, scale: number | null, carries?: string): Omit<PathwayDrawing, "id"> {
  const real = sizeInches(pathway.size);
  const width = Math.min(0.3, Math.max(0.06, real && scale ? real * scale : 0.08));
  const rails = [offsetPolyline(pathway.points, width / 2), offsetPolyline(pathway.points, -width / 2)];
  const size = pathway.size?.trim();
  const words = withCarried(size ? `${size} TRAY` : "", carries);
  const labels = words ? [sideLabel(pathway.points, words, width / 2 + 0.05)] : [];
  return { strokes: rails.map((points) => ({ points, weightIn: TRAY_RAIL_IN, dash: [] })), fills: [], labels };
}

/**
 * What existing conduit carries, after its size: EDC's Carteret INT p.2 labels each reused run with its cable count and
 * fill ("6-Cat6, EST 44% Conduit Fill"), so the installer sees how full it runs without the Pathway report. Empty while
 * no home run lies along it.
 */
export function existingConduitWords(fill: Pick<ExistingFill, "cables" | "fillPct"> | undefined): string {
  if (!fill || fill.cables === 0) return "";
  const cables = `${fill.cables} CABLE${fill.cables === 1 ? "" : "S"}`;
  return fill.fillPct === null ? cables : `${cables}, ${fill.fillPct}% FILL`;
}

function conduitDrawing(pathway: Pathway, fill?: ExistingFill, carries?: string): Omit<PathwayDrawing, "id"> {
  const size = pathway.size?.trim();
  // Existing conduit draws dashed with "(E)", the trade's mark for what is there today, so it never reads as new work.
  const existing = pathway.kind === "existingConduit";
  const base = size ? `${size}C${existing ? " (E)" : ""}` : existing ? "(E) CONDUIT" : "";
  const carried = existing ? existingConduitWords(fill) : "";
  const words = withCarried(carried ? `${base}, ${carried}` : base, carries);
  const labels = words ? [sideLabel(pathway.points, words, 0.05)] : [];
  return { strokes: [{ points: pathway.points, weightIn: CONDUIT_IN, dash: existing ? [0.12, 0.06] : [] }], fills: [], labels };
}

/** Device glyphs on the Sheet, paper inches from their middles, for a home run's closet end. */
export type GlyphBox = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

/** How far the closet end must stop short: the reach of a glyph it lands on, else nothing. */
export function closetClearIn(end: Point, glyphs: readonly GlyphBox[]): number {
  const hit = glyphs.find((g) => Math.abs(end.xIn - g.xIn) <= g.widthIn / 2 + 1e-6 && Math.abs(end.yIn - g.yIn) <= g.heightIn / 2 + 1e-6);
  return hit ? Math.max(hit.widthIn, hit.heightIn) / 2 + 0.02 : 0;
}

export function pathwayDrawing(pathway: Pathway, scale: number | null, glyphs: readonly GlyphBox[] = [], photo = false, words: readonly WordBox[] = [], leave?: RunLeave, fill?: ExistingFill, carries?: string): PathwayDrawing {
  const body =
    pathway.kind === "homeRun"
      ? homeRunDrawing(pathway, Math.max(closetClearIn(pathway.points[pathway.points.length - 1]!, glyphs), leave ? RISER_MARK_R_IN : 0), glyphs, words, leave)
      : pathway.kind === "jHooks"
        ? jHookDrawing(pathway, scale, carries)
        : pathway.kind === "tray"
          ? trayDrawing(pathway, scale, carries)
          : conduitDrawing(pathway, fill, carries);
  return { id: pathway.id, ...body, ...(photo && pathway.kind === "homeRun" ? { haloIn: HOME_RUN_HALO_IN } : {}) };
}

/** How near a run's end a closet label's arrow must point for the label to name that end. */
const NAMED_END_IN = 0.6;

/** Every Pathway the Sheet shows, in drawing order; none while its Layer is off. */
export function pathwayScene(
  sheet: Pick<Sheet, "id" | "pathways" | "layerStates" | "viewport"> & Partial<Pick<Sheet, "shapes">>,
  devices: readonly { readonly layerId: string; readonly placement: Device["placement"] }[] = [],
  leaving: ReadonlyMap<string, RunLeave> = new Map(),
  planText: readonly PlanTextBox[] = [],
  /** A closet-to-closet route's words by its id: the backbone it carries (backboneRouteLabels). */
  carried: ReadonlyMap<string, string> = new Map(),
): PathwayDrawing[] {
  const scale = planScaleOf(sheet);
  const glyphs = devices.flatMap((device) =>
    device.placement.kind === "placed" && device.placement.sheetId === sheet.id && !isDeviceHidden(sheet.layerStates, device) ? [device.placement] : [],
  );
  const shown = (sheet.pathways ?? []).filter((pathway) => !isLayerHidden(sheet.layerStates, pathway.layerId));
  // Every upright Text box he can see: a closet's name, a note. TO MDF never prints on one.
  const words = (sheet.shapes ?? []).flatMap((shape): WordBox[] => {
    const g = shape.geom;
    if (g.kind !== "text" || g.rotDeg || isLayerHidden(sheet.layerStates, shape.layerId)) return [];
    return [{ x0: g.origin.xIn, y0: g.origin.yIn, x1: g.origin.xIn + g.widthIn, y1: g.origin.yIn + g.heightIn }];
  });
  // The architect's own words too: TO LENS-1-01 printed on "SENIOR LOUNGE" (Rutgers Prep B01, look pass 26).
  words.push(...planText.filter((box) => !box.own));
  const fills = new Map(existingConduitFill(sheet).map((fill) => [fill.pathwayId, fill]));
  const drawings = shown.map((pathway) => {
    const drawing = pathwayDrawing(pathway, scale, glyphs, sheet.viewport.underlay?.source.kind === "image", words, leaving.get(pathway.id), fills.get(pathway.id), carried.get(pathway.id));
    // A branch drawn onto another run carries on along it to the closet: the trunk says where it goes.
    if (pathway.kind === "homeRun" && drawing.labels.length && !pathway.labelAt && trunkOf(shown, pathway)) return { ...drawing, labels: [] };
    return drawing;
  });
  // Runs that come into one closet from different sides each said TO MDF, stacked near each other
  // (Noor-Ul-Iman 4): one label per closet end, the first left after the clearest of touching labels is kept.
  const said: { to: string; end: Point }[] = [];
  const boxes = labelBoxes(sheet);
  const names = wordBoxes(sheet);
  const named = (sheet.shapes ?? []).flatMap((shape) => {
    const g = shape.geom;
    if (g.kind !== "callout" || isLayerHidden(sheet.layerStates, shape.layerId)) return [];
    return [{ words: g.text.trim().toUpperCase(), tips: [g.tip, ...(g.measure ? [g.measure] : []), ...(g.more ?? []).map((leader) => leader.tip)] }];
  });
  const risers = (sheet.shapes ?? []).flatMap((shape) => {
    const g = shape.geom;
    if (g.kind !== "text" || isLayerHidden(sheet.layerStates, shape.layerId)) return [];
    const words = /^RISER (?:UP|DOWN) TO (.+)$/.exec(g.text.trim().toUpperCase());
    return words ? [{ to: words[1]!, at: { xIn: g.origin.xIn + g.widthIn / 2, yIn: g.origin.yIn + g.heightIn / 2 } }] : [];
  });
  // A label he put by hand prints where he put it: no pass below moves or drops it.
  const byHand = new Set(drawings.flatMap((drawing, at) => (shown[at]!.labelAt ? drawing.labels : [])));
  return withoutRepeatedLabels(sharedEnds(shown, drawings, glyphs), byHand).map((drawing) => clearOfBoxes(clearOfBoxes(drawing, boxes), names, true)).map((drawing, at) => {
    const pathway = shown[at]!;
    if (pathway.kind !== "homeRun" || drawing.labels.length === 0) return drawing;
    const to = (pathway.toLabel ?? "").trim().toUpperCase();
    const end = pathway.points[pathway.points.length - 1]!;
    // The closet's own label points at this end with its arrow ("IT Rack (IT Office 227D)"): TO IT RACK beside
    // it says the same twice, and on Roosevelt B04 it sat on the architect's own words (look pass 19).
    if (pathway.labelAt) {
      said.push({ to, end });
      return drawing;
    }
    if (to && named.some((tag) => tag.words.startsWith(to) && tag.tips.some((tip) => distance(tip, end) <= NAMED_END_IN))) return { ...drawing, labels: [] };
    if (said.some((item) => item.to === to && distance(item.end, end) <= ONE_CLOSET_IN)) return { ...drawing, labels: [] };
    said.push({ to, end });
    const leave = leaving.get(pathway.id);
    // A riser tag there ("RISER DOWN TO IDF 1", Mt Vernon gap 8) already says where the cables go: the ring stays, the words go.
    if (to && risers.some((tag) => tag.to.startsWith(to) && distance(tag.at, end) <= RISER_TAG_IN)) return leave ? { ...drawing, labels: [], strokes: [...drawing.strokes, ...riserMark(end, leave.way)] } : { ...drawing, labels: [] };
    // The run that says where the cables go carries the riser mark; others into the same point end at it.
    return leave ? { ...drawing, strokes: [...drawing.strokes, ...riserMark(end, leave.way)] } : drawing;
  });
}

/** How near a riser tag's middle sits to a run's end to speak for it, Viewport inches: the tag's own half height and some. */
const RISER_TAG_IN = 0.75;

/** The ring at a run's end where it leaves the floor, with its dot (up) or cross (down). */
function riserMark(end: Point, way: RunLeave["way"]): PathwayStroke[] {
  const r = RISER_MARK_R_IN;
  const ring = Array.from({ length: 25 }, (_, k): Point => ({ xIn: end.xIn + Math.cos((k * Math.PI) / 12) * r, yIn: end.yIn + Math.sin((k * Math.PI) / 12) * r }));
  const weightIn = HOME_RUN_IN * 0.6;
  if (way === "up") {
    // A dot: the cables come toward the reader. Drawn as a short heavy stroke so every painter fills it.
    const d = r * 0.3;
    const dot = Array.from({ length: 13 }, (_, k): Point => ({ xIn: end.xIn + Math.cos((k * Math.PI) / 6) * d * 0.5, yIn: end.yIn + Math.sin((k * Math.PI) / 6) * d * 0.5 }));
    return [{ points: ring, weightIn, dash: [] }, { points: dot, weightIn: d, dash: [] }];
  }
  const c = r * Math.SQRT1_2;
  return [
    { points: ring, weightIn, dash: [] },
    { points: [{ xIn: end.xIn - c, yIn: end.yIn - c }, { xIn: end.xIn + c, yIn: end.yIn + c }], weightIn, dash: [] },
    { points: [{ xIn: end.xIn - c, yIn: end.yIn + c }, { xIn: end.xIn + c, yIn: end.yIn - c }], weightIn, dash: [] },
  ];
}

/** Home runs that end this close end on one point. */
const SHARED_END_IN = 0.03;
/** The dot several home runs end on, a little wider than an arrowhead's base is deep. */
const END_DOT_IN = 0.045;

/**
 * Home runs that come into one point from different sides each drew an arrowhead there, and the heads
 * piled into a blot (St Leos B05 IDF 2, South Amboy B05, look pass 16). They end on one round dot
 * instead, as lines meet at a node: the first run carries it and the others stop at it.
 */
function sharedEnds(shown: readonly Pathway[], drawings: PathwayDrawing[], glyphs: readonly GlyphBox[]): PathwayDrawing[] {
  const ends = shown.map((pathway) => (pathway.kind === "homeRun" && pathway.points.length > 1 ? pathway.points[pathway.points.length - 1]! : null));
  const done = new Set<number>();
  const out = [...drawings];
  ends.forEach((end, first) => {
    if (!end || done.has(first)) return;
    const group = ends.flatMap((other, i) => (other && i >= first && !done.has(i) && distance(other, end) <= SHARED_END_IN ? [i] : []));
    // At a Device's symbol the runs stop short of it, each on its own side.
    if (group.length < 2 || closetClearIn(end, glyphs) > 0) return;
    // Runs along one line into the point (a run drawn twice) keep their one arrowhead.
    const from = group.map((i) => unit(shown[i]!.points[shown[i]!.points.length - 2]!, ends[i]!));
    if (from.every((u) => u.x * from[0]!.x + u.y * from[0]!.y > 0.95)) return;
    const dot = Array.from({ length: 16 }, (_, k): Point => ({ xIn: end.xIn + Math.cos((k * Math.PI) / 8) * END_DOT_IN, yIn: end.yIn + Math.sin((k * Math.PI) / 8) * END_DOT_IN }));
    group.forEach((i, k) => {
      done.add(i);
      const pathway = shown[i]!;
      out[i] = { ...out[i]!, strokes: [{ ...out[i]!.strokes[0]!, points: [...pathway.points] }, ...out[i]!.strokes.slice(1)], fills: k === 0 ? [dot] : [] };
    });
  });
  return out;
}

type Box = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/**
 * The boxed labels on the Sheet: a closet's tag ("MDF (Data G-106)") and any other framed Text box. A
 * pathway stops at such a box and goes on past it, so no cable line prints through its words or breaks
 * its frame (Saddle River B02, Nov 9 look pass). Turned boxes are left alone.
 */
function labelBoxes(sheet: Partial<Pick<Sheet, "shapes" | "layerStates">>): Box[] {
  return (sheet.shapes ?? []).flatMap((shape): Box[] => {
    const g = shape.geom;
    if (g.kind !== "text" || textBackgroundOf(g) !== "border" || g.rotDeg) return [];
    if (isLayerHidden(sheet.layerStates ?? [], shape.layerId)) return [];
    return [{ x0: g.origin.xIn, y0: g.origin.yIn, x1: g.origin.xIn + g.widthIn, y1: g.origin.yIn + g.heightIn }];
  });
}

/**
 * The letters of every plain Text box (a room name, "STAIR"), each line grown by its white halo. A
 * pathway breaks there and goes on past, as a drafter breaks a line at lettering. The halo alone left
 * specks of the line inside an "O" and between letters (St Leos B02 "TEACH.", B04 "STAIR", look pass 16).
 */
function wordBoxes(sheet: Partial<Pick<Sheet, "shapes" | "layerStates">>): Box[] {
  return (sheet.shapes ?? []).flatMap((shape): Box[] => {
    const g = shape.geom;
    if (g.kind !== "text" || textBackgroundOf(g) !== "none" || shape.turnDeg) return [];
    if (isLayerHidden(sheet.layerStates ?? [], shape.layerId)) return [];
    return textInkBoxes(g, true);
  });
}

const inside = (p: Point, box: Box): boolean => p.xIn > box.x0 && p.xIn < box.x1 && p.yIn > box.y0 && p.yIn < box.y1;

/** The parts of one segment outside a box (Liang-Barsky): none, one, or two. */
function segmentOutside(a: Point, b: Point, box: Box): [Point, Point][] {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, a.xIn - box.x0], [dx, box.x1 - a.xIn], [-dy, a.yIn - box.y0], [dy, box.y1 - a.yIn]] as const) {
    if (Math.abs(p) < 1e-12) {
      if (q <= 0) return [[a, b]];
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  if (t0 >= t1 - 1e-9) return [[a, b]];
  const at = (t: number): Point => ({ xIn: a.xIn + dx * t, yIn: a.yIn + dy * t });
  const out: [Point, Point][] = [];
  if (t0 > 1e-9) out.push([a, at(t0)]);
  if (t1 < 1 - 1e-9) out.push([at(t1), b]);
  return out;
}

function strokeOutside(stroke: PathwayStroke, box: Box): PathwayStroke[] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (let i = 0; i + 1 < stroke.points.length; i += 1) {
    const [a, b] = [stroke.points[i]!, stroke.points[i + 1]!];
    for (const [from, to] of segmentOutside(a, b, box)) {
      if (run.length && same(run[run.length - 1]!, from)) run.push(to);
      else {
        if (run.length > 1) runs.push(run);
        run = [from, to];
      }
    }
  }
  if (run.length > 1) runs.push(run);
  return runs.map((points) => ({ ...stroke, points }));
}

const same = (a: Point, b: Point): boolean => Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9;

function clearOfBoxes(drawing: PathwayDrawing, boxes: readonly Box[], keepFills = false): PathwayDrawing {
  if (boxes.length === 0) return drawing;
  let strokes = [...drawing.strokes];
  for (const box of boxes) {
    if (!strokes.some((stroke) => stroke.points.some((p, i) => inside(p, box) || (i > 0 && segmentOutside(stroke.points[i - 1]!, p, box).length !== 1)))) continue;
    strokes = strokes.flatMap((stroke) => strokeOutside(stroke, box));
  }
  // An arrowhead that lands inside a box is under its words: the line already stops at the frame.
  const fills = keepFills ? drawing.fills : drawing.fills.filter((fill) => !boxes.some((box) => inside({ xIn: fill.reduce((sum, p) => sum + p.xIn, 0) / fill.length, yIn: fill.reduce((sum, p) => sum + p.yIn, 0) / fill.length }, box)));
  if (strokes.length === drawing.strokes.length && fills.length === drawing.fills.length && strokes.every((stroke, i) => stroke.points.length === drawing.strokes[i]!.points.length && stroke.points.every((p, k) => same(p, drawing.strokes[i]!.points[k]!)))) return drawing;
  return { ...drawing, strokes, fills };
}

/**
 * Two home runs that end side by side at one closet each wrote TO IDF, one
 * over the other, and the halos cut both to "TO:IDF F" (Davion B02, Nov 3).
 * Where the same words would print on each other, one label reads for both
 * arrows: the one clear of the other runs' lines and arrowheads. Different
 * words that touch keep both. Plot's own; drafters letter converging runs once.
 */
function withoutRepeatedLabels(drawings: PathwayDrawing[], byHand: ReadonlySet<PathwayLabel> = new Set()): PathwayDrawing[] {
  type Box = { left: number; top: number; right: number; bottom: number };
  const boxOf = (label: PathwayLabel): Box => {
    const w = label.bold ? boldWidthIn(label.text, label.sizePt) : regularWidthIn(label.text, label.sizePt);
    return { left: label.xIn, top: label.yIn - capIn(label.sizePt), right: label.xIn + w, bottom: label.yIn };
  };
  const inBox = (q: Point, b: Box): boolean => q.xIn > b.left && q.xIn < b.right && q.yIn > b.top && q.yIn < b.bottom;
  // How much of the other runs a label sits on: points sampled along their lines, and their heads.
  const hits = (box: Box, own: number): number =>
    drawings.reduce((sum, drawing, at) => {
      if (at === own) return sum;
      let n = drawing.fills.filter((fill) => fill.some((q) => inBox(q, box))).length * 4;
      for (const stroke of drawing.strokes) {
        for (let i = 1; i < stroke.points.length; i += 1) {
          const a = stroke.points[i - 1]!;
          const b = stroke.points[i]!;
          for (let t = 0; t <= 20; t += 1) if (inBox({ xIn: a.xIn + ((b.xIn - a.xIn) * t) / 20, yIn: a.yIn + ((b.yIn - a.yIn) * t) / 20 }, box)) n += 1;
        }
      }
      return sum + n;
    }, 0);
  const all = drawings.flatMap((drawing, at) => drawing.labels.map((label) => ({ at, label, box: boxOf(label) })));
  if (all.length < 2) return drawings;
  const scored = all.map((item) => ({ ...item, hits: hits(item.box, item.at) }));
  const keep = new Set<PathwayLabel>();
  const kept: typeof scored = [];
  // Hand-set labels first: they stay, and the same words touching one go.
  for (const item of [...scored].sort((a, b) => Number(byHand.has(b.label)) - Number(byHand.has(a.label)) || a.hits - b.hits)) {
    const pad = capIn(item.label.sizePt) * 0.5;
    const o = item.box;
    const repeat = kept.some((other) => other.label.text === item.label.text && o.left < other.box.right + pad && o.right > other.box.left - pad && o.top < other.box.bottom + pad && o.bottom > other.box.top - pad);
    if (repeat) continue;
    kept.push(item);
    keep.add(item.label);
  }
  return drawings.map((drawing) => {
    const labels = drawing.labels.filter((label) => keep.has(label));
    return labels.length === drawing.labels.length ? drawing : { ...drawing, labels };
  });
}

/** Home-run ends this close together (paper inches) land at one closet: one TO label for them. */
const ONE_CLOSET_IN = 2;
