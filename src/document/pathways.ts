import { distance, projectOnSegment, type Point } from "./geom.ts";
import { LAYER_HOME_RUNS, LAYER_PATHWAYS } from "./layers.ts";
import { pageScaleOf, scaleOfLabel } from "./scale.ts";
import { printedScalesIn } from "./printed-scale.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Cable pathways on a plan Sheet: the route a cable takes from its Devices
 * back to the closet. A Pathway is a polyline in the Viewport's paper inches,
 * the same space Shapes use, with the Devices it serves. Its length on paper
 * times the plan's scale gives each Device's cable length for the Schedules.
 *
 * Four kinds, in the trade's words: a home run (the cable itself, from the
 * Devices to the IDF), conduit (with a trade size), J-hooks (with a spacing)
 * and cable tray (with a width). A home run's last point is the closet end.
 *
 * A fifth, existing conduit, is the owner's as-built conduit the cables reuse (Carteret Chrome Park, blind test 3
 * job 01: EDC pulls every camera cable through the park's spare lighting conduit and hand-holes, INT p.2). It is no
 * GC work and no new trench, so `pathway gc` neither counts nor resizes it; it reports how full it runs.
 */

export { LAYER_HOME_RUNS, LAYER_PATHWAYS };

/** The Layer a new route of this kind goes on: a home run on Home runs, every other route on Pathways. */
export function pathwayLayerFor(kind: string): string {
  return kind === "homeRun" ? LAYER_HOME_RUNS : LAYER_PATHWAYS;
}

export type PathwayKind = "homeRun" | "conduit" | "jHooks" | "tray" | "existingConduit";
export const PATHWAY_KINDS: readonly PathwayKind[] = ["homeRun", "conduit", "jHooks", "tray", "existingConduit"];

export const PATHWAY_WORD: Readonly<Record<PathwayKind, string>> = {
  homeRun: "Home run",
  conduit: "Conduit",
  jHooks: "J-hooks",
  tray: "Cable tray",
  existingConduit: "Existing conduit",
};

/**
 * Feet of slack added to every cable run: the coil left at the ends. This is
 * the one place it is set; the Schedules, the panel and the PDF all read it.
 */
export const SLACK_FT = 10;
export const DEFAULT_JHOOK_SPACING_FT = 4;
export const DEFAULT_CONDUIT_SIZE = '3/4"';
export const DEFAULT_TRAY_SIZE = '12"';
export const DEFAULT_CLOSET = "IDF-1";
/** A route that passes this close to a Device's glyph, on paper, serves it. */
export const LINK_REACH_IN = 0.125;

export type Pathway = {
  readonly id: string;
  readonly kind: PathwayKind;
  readonly layerId: string;
  readonly points: readonly Point[];
  /** Conduit trade size or tray width, as he types it: 3/4", 12". */
  readonly size?: string;
  /** A home run's closet end, IDF-1. */
  readonly toLabel?: string;
  /** Where he put the closet label (TO IDF-1) by hand: the words' middle, Viewport inches. Plot's own spot when missing. */
  readonly labelAt?: Point;
  /** J-hook spacing in real feet. */
  readonly spacingFt?: number;
  /**
   * Feet a home run goes on past its last drawn point, off the Sheet: a plan cropped to part of a floor ends the
   * run at "TO MDF" on the crop's edge, and the cable still runs the rest (Hoboken Jackson St, B02: 206 ft typed).
   */
  readonly beyondFt?: number;
  /**
   * The conduit is another trade's (the electrician's): the cable still measures along it, but the job buys no conduit and
   * prices no conduit labor for it. Harrison Rec Center's spec has the EC furnish all conduit (blind test set 8 job 03).
   */
  readonly byOthers?: true;
  /** The conduit's material, RGS, EMT or PVC: the Bill of Materials buys it by material and size (PATHWAY_MATERIALS). */
  readonly material?: PathwayMaterial;
  /** Pull boxes along a conduit route: the Bill of Materials buys them and labor prices them. */
  readonly pullBoxes?: number;
  readonly deviceIds: readonly string[];
};

/**
 * Conduit materials a route can name. NYC DEP Waterfowl (blind test set 8 job 04, SC1-101 note 10) runs all cabling in
 * rigid galvanized steel: 3/4" to each device, 1" trunks, pull boxes 1 to 6 (SC1-100). EMT and PVC are the other two
 * raceways NEC Chapter 3 names for low voltage work inside and underground (NEC 358, 352).
 */
export const PATHWAY_MATERIALS = ["RGS", "EMT", "PVC"] as const;
export type PathwayMaterial = (typeof PATHWAY_MATERIALS)[number];
export const MATERIAL_WORDS: Readonly<Record<PathwayMaterial, string>> = { RGS: "Rigid galvanized steel (RGS)", EMT: "Electrical metallic tubing (EMT)", PVC: "Rigid PVC, Schedule 40" };

/** RGS, EMT or PVC from his words ("rigid", "rgs", "emt", "pvc"), else null. */
export function materialOf(text: string | undefined | null): PathwayMaterial | null {
  const word = (text ?? "").trim().toLowerCase();
  if (/^(rgs|grc|rmc|rigid|rigid steel|galvanized rigid|rigid galvanized steel)$/.test(word)) return "RGS";
  if (/^(emt|thinwall)$/.test(word)) return "EMT";
  if (/^(pvc|sch ?40|schedule 40)$/.test(word)) return "PVC";
  return null;
}

/** Whether a route kind can carry a conduit material and pull boxes: a conduit, or a home run drawn in conduit. */
export function kindTakesConduit(kind: PathwayKind): boolean {
  return kind === "conduit" || kind === "homeRun";
}

/** Whether a route kind can be another trade's: any but the owner's existing conduit, which is no one's new work. */
export function kindTakesByOthers(kind: PathwayKind): boolean {
  return kind !== "existingConduit";
}

export function isPathwayKind(value: unknown): value is PathwayKind {
  return typeof value === "string" && (PATHWAY_KINDS as readonly string[]).includes(value);
}

/** Whether the kind carries a size: conduit and tray do. */
export function kindHasSize(kind: PathwayKind): boolean {
  return kind === "conduit" || kind === "tray" || kind === "existingConduit";
}

export function defaultSize(kind: PathwayKind): string | undefined {
  return kind === "conduit" ? DEFAULT_CONDUIT_SIZE : kind === "tray" ? DEFAULT_TRAY_SIZE : undefined;
}

export function spacingOf(pathway: Pick<Pathway, "spacingFt">): number {
  const own = pathway.spacingFt;
  return typeof own === "number" && own > 0 ? own : DEFAULT_JHOOK_SPACING_FT;
}

/** What the Schedule and the panel call it: Conduit 3/4", Home run to IDF-1. */
export function pathwayLabel(pathway: Pick<Pathway, "kind" | "size" | "toLabel" | "spacingFt" | "beyondFt"> & Partial<Pick<Pathway, "byOthers" | "material">>): string {
  const word = PATHWAY_WORD[pathway.kind];
  if (pathway.kind === "homeRun") {
    const to = pathway.toLabel?.trim();
    const beyond = pathway.beyondFt ? `, ${pathway.beyondFt} ft more off the Page` : "";
    return `${to ? `${word} to ${to}` : word}${beyond}${pathway.byOthers ? ", conduit by others" : ""}`;
  }
  if (pathway.kind === "jHooks") {
    return `${word} every ${spacingOf(pathway)} ft`;
  }
  const size = [pathway.size?.trim(), pathway.material].filter(Boolean).join(" ");
  return `${size ? `${word} ${size}` : word}${pathway.byOthers ? ", by others" : ""}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePoint(value: unknown): Point | null {
  if (!isRecord(value) || typeof value.xIn !== "number" || typeof value.yIn !== "number") return null;
  return Number.isFinite(value.xIn) && Number.isFinite(value.yIn) ? { xIn: value.xIn, yIn: value.yIn } : null;
}

function cleanText(value: unknown, max = 40): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().slice(0, max);
  return text ? text : undefined;
}

/** One stored Pathway, or null when it cannot be one. */
export function parsePathway(value: unknown): Pathway | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id || !isPathwayKind(value.kind)) return null;
  if (!Array.isArray(value.points)) return null;
  const points = value.points.map(parsePoint);
  if (points.length < 2 || points.some((point) => point === null)) return null;
  const deviceIds = Array.isArray(value.deviceIds) ? [...new Set(value.deviceIds.filter((id): id is string => typeof id === "string" && id.length > 0))] : [];
  const size = cleanText(value.size);
  const toLabel = cleanText(value.toLabel);
  const spacing = typeof value.spacingFt === "number" && Number.isFinite(value.spacingFt) && value.spacingFt > 0 ? value.spacingFt : undefined;
  const labelAt = value.kind === "homeRun" && toLabel && value.labelAt !== undefined ? parsePoint(value.labelAt) : null;
  return {
    id: value.id,
    kind: value.kind,
    // A home run an older job kept on Pathways moves to Home runs; one he put on his own Layer stays there.
    layerId: typeof value.layerId === "string" && value.layerId && value.layerId !== LAYER_PATHWAYS ? value.layerId : pathwayLayerFor(value.kind),
    points: points as Point[],
    ...(size ? { size } : {}),
    ...(toLabel ? { toLabel } : {}),
    ...(labelAt ? { labelAt } : {}),
    ...(spacing ? { spacingFt: spacing } : {}),
    ...(value.kind === "homeRun" && typeof value.beyondFt === "number" && Number.isFinite(value.beyondFt) && value.beyondFt > 0 ? { beyondFt: value.beyondFt } : {}),
    ...(kindTakesByOthers(value.kind) && value.byOthers === true ? { byOthers: true as const } : {}),
    ...(kindTakesConduit(value.kind) && typeof value.material === "string" && materialOf(value.material) ? { material: materialOf(value.material)! } : {}),
    ...(kindTakesConduit(value.kind) && typeof value.pullBoxes === "number" && Number.isInteger(value.pullBoxes) && value.pullBoxes > 0 && value.pullBoxes <= 999 ? { pullBoxes: value.pullBoxes } : {}),
    deviceIds,
  };
}

/** A Sheet's Pathways from the .plt. Missing is none; a bad entry is dropped, never the job. */
export function parsePathways(value: unknown): Pathway[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: Pathway[] = [];
  for (const item of value) {
    const pathway = parsePathway(item);
    if (!pathway || seen.has(pathway.id)) continue;
    seen.add(pathway.id);
    out.push(pathway);
  }
  return out;
}

/** The field a parsed Sheet carries: absent when it has none, so old jobs save unchanged. */
export function pathwaysField(value: unknown): { pathways?: Pathway[] } {
  const pathways = parsePathways(value);
  return pathways.length > 0 ? { pathways } : {};
}

/** The polyline's length on paper, inches. */
export function polylineLengthIn(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += distance(points[i - 1]!, points[i]!);
  return total;
}

/** The nearest point on the polyline, how far it is, and how far along the line it sits. */
export function nearestOnPolyline(points: readonly Point[], point: Point): { point: Point; distance: number; alongIn: number } {
  let best = { point: points[0] ?? point, distance: points[0] ? distance(points[0], point) : Infinity, alongIn: 0 };
  let along = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const hit = projectOnSegment(point, a, b);
    const length = distance(a, b);
    if (hit.distance < best.distance) best = { point: hit.point, distance: hit.distance, alongIn: along + hit.t * length };
    along += length;
  }
  return best;
}

/**
 * The cable's path on paper from a Device to the closet end: straight to where
 * it meets the route, then along the route to its last point.
 */
export function routeLengthIn(points: readonly Point[], device: Point): number {
  const near = nearestOnPolyline(points, device);
  return near.distance + toEndIn(points, near.alongIn);
}

/** How close (paper inches) a route's last point must come to its first for the route to be a closed loop. */
const LOOP_IN = 0.08;

/** A route drawn as a closed loop: its last point is back on its first, so the closet end is reached either way round. */
export function isClosedLoop(points: readonly Point[]): boolean {
  return points.length > 3 && distance(points[0]!, points[points.length - 1]!) <= LOOP_IN;
}

/**
 * Paper inches from a spot `alongIn` along the route to its closet end (its last point). On a closed loop the end is
 * also the start, so a cable takes the shorter way round. A J-hook ring drawn round a corridor block sent the runs near
 * its start the whole way round, one 644 ft against a CAT 6 limit of 295 ft, where open legs gave the short way
 * (KAL-612 fixes 177, blind test set 11 job 02 bug B2).
 */
export function toEndIn(points: readonly Point[], alongIn: number): number {
  const ahead = Math.max(0, polylineLengthIn(points) - alongIn);
  return isClosedLoop(points) ? Math.min(ahead, Math.max(0, alongIn)) : ahead;
}

/** The route's points in the order a cable from this spot walks them to the closet end: a closed loop's shorter way round. */
export function routeTowardEnd(points: readonly Point[], device: Point): readonly Point[] {
  if (!isClosedLoop(points)) return points;
  const near = nearestOnPolyline(points, device);
  return near.alongIn < polylineLengthIn(points) - near.alongIn ? [...points].reverse() : points;
}

/**
 * How the Cable Schedule rounds a run to whole feet, per job (UI audit 13, Left 8, made by
 * Claude, Isaiah may overrule). "up", Plot's way: the next whole foot. "upTenth": up, but a run
 * a tenth of a foot or less over a whole foot stays that foot, as a set drawn by hand or rebuilt
 * from a PDF reads (a plan read off a PDF is true to about a thousandth of an inch, a hundredth of
 * a foot at 1/8"). "nearest": the nearest whole foot.
 */
export type CableRounding = "up" | "upTenth" | "nearest";
export const CABLE_ROUNDINGS: readonly CableRounding[] = ["up", "upTenth", "nearest"];
export const CABLE_ROUNDING_WORDS: Readonly<Record<CableRounding, string>> = {
  up: "Up to the next foot",
  upTenth: "Up, unless a tenth of a foot over",
  nearest: "To the nearest foot",
};

/** The job's rounding; a host with none (a PLT from before) rounds up. */
export function roundingOf(host: object): CableRounding {
  return (host as { readonly cableRounding?: CableRounding }).cableRounding ?? "up";
}

export function roundCableFeet(feet: number, rounding: CableRounding = "up"): number {
  // A hair over a whole foot from float noise is still that foot.
  if (rounding === "nearest") return Math.max(0, Math.round(feet));
  return Math.max(0, Math.ceil(feet - (rounding === "upTenth" ? 0.1 + 1e-9 : 1e-9)));
}

/**
 * Paper inches into feet of cable at the plan's scale (paper inches per real
 * inch), plus the slack, rounded to whole feet the job's way. No scale, no length.
 */
export function cableFeet(paperIn: number, paperInPerWorldIn: number | null, slackFt = SLACK_FT, rounding: CableRounding = "up"): number | null {
  if (!paperInPerWorldIn || !(paperInPerWorldIn > 0) || !Number.isFinite(paperIn)) return null;
  return roundCableFeet(paperIn / paperInPerWorldIn / 12 + slackFt, rounding);
}

/** Real feet along the whole route, rounded to a tenth, for the panel. */
export function pathwayFeet(points: readonly Point[], paperInPerWorldIn: number | null): number | null {
  if (!paperInPerWorldIn || !(paperInPerWorldIn > 0)) return null;
  return Math.round((polylineLengthIn(points) / paperInPerWorldIn / 12) * 10) / 10;
}

type Box = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

function inBox(point: Point, box: Box): boolean {
  return point.xIn >= box.xIn && point.xIn <= box.xIn + box.widthIn && point.yIn >= box.yIn && point.yIn <= box.yIn + box.heightIn;
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point): number => (q.xIn - p.xIn) * (r.yIn - p.yIn) - (q.yIn - p.yIn) * (r.xIn - p.xIn);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return d1 * d2 <= 0 && d3 * d4 <= 0 && !(d1 === 0 && d2 === 0 && d3 === 0 && d4 === 0);
}

/** How far a segment comes to a box: zero when it touches or crosses it. */
export function segmentToBox(a: Point, b: Point, box: Box): number {
  if (inBox(a, box) || inBox(b, box)) return 0;
  const corners: Point[] = [
    { xIn: box.xIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
    { xIn: box.xIn, yIn: box.yIn + box.heightIn },
  ];
  for (let i = 0; i < 4; i += 1) {
    if (segmentsCross(a, b, corners[i]!, corners[(i + 1) % 4]!)) return 0;
  }
  const toCorners = Math.min(...corners.map((corner) => projectOnSegment(corner, a, b).distance));
  const toEdges = Math.min(...[a, b].flatMap((end) => corners.map((corner, i) => projectOnSegment(end, corner, corners[(i + 1) % 4]!).distance)));
  return Math.min(toCorners, toEdges);
}

/** How far the route comes to a box, paper inches. */
export function polylineToBox(points: readonly Point[], box: Box): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i += 1) best = Math.min(best, segmentToBox(points[i - 1]!, points[i]!, box));
  return best;
}

type PlacedLike = {
  readonly id: string;
  readonly placement: { readonly kind: "unplaced" } | { readonly kind: "placed"; readonly sheetId: string; readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };
};
type SheetLike = { readonly id: string; readonly pathways?: readonly Pathway[]; readonly viewport: Sheet["viewport"] };

function placedOn<T extends PlacedLike>(device: T, sheetId: string): (T["placement"] & { kind: "placed" }) | null {
  const at = device.placement;
  return at.kind === "placed" && at.sheetId === sheetId ? (at as T["placement"] & { kind: "placed" }) : null;
}

/** The Devices on this Sheet whose glyph the route passes within reach of, in Device order. */
export function devicesNearRoute(points: readonly Point[], devices: readonly PlacedLike[], sheetId: string, reachIn = LINK_REACH_IN): string[] {
  return devices.flatMap((device) => {
    const at = placedOn(device, sheetId);
    if (!at) return [];
    const box = { xIn: at.xIn - at.widthIn / 2, yIn: at.yIn - at.heightIn / 2, widthIn: at.widthIn, heightIn: at.heightIn };
    return polylineToBox(points, box) <= reachIn ? [device.id] : [];
  });
}

/**
 * The scale of a detail drawn at its own scale where a Device sits (a floor area with `scale`, floor-areas.ts): the page's
 * scale times the detail's printed scale over the page's printed scale. Undefined outside such a detail, so the plan's
 * scale holds (KAL-612 fixes 165).
 */
function detailScaleAt(sheet: SheetLike, p: Point): number | undefined {
  const areas = (sheet as { floorAreas?: readonly { xIn: number; yIn: number; widthIn: number; heightIn: number; scale?: string; viewId?: string }[] }).floorAreas ?? [];
  let best: (typeof areas)[number] | undefined;
  for (const area of areas) {
    if (area.viewId || p.xIn < area.xIn || p.yIn < area.yIn || p.xIn > area.xIn + area.widthIn || p.yIn > area.yIn + area.heightIn) continue;
    if (!best || area.widthIn * area.heightIn < best.widthIn * best.heightIn) best = area;
  }
  const underlay = sheet.viewport.underlay;
  if (!best?.scale || !underlay) return undefined;
  const page = pageScaleOf(underlay)?.paperInPerWorldIn;
  const printed = underlay.source.printed;
  const own = printedScalesIn(best.scale)[0];
  return page && printed && own ? (page * own) / printed : undefined;
}

/** The plan's scale, paper inches per real inch, or null when it has none. */
export function planScaleOf(sheet: Pick<Sheet, "viewport">): number | null {
  const underlay = sheet.viewport.underlay;
  // A Sheet with no floor plan can still carry a typed Drawing Scale (a site with only a pole on it, Camden gap 12).
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : scaleOfLabel(sheet.viewport.drawingScale);
}

export type DeviceRun = {
  /** The route the length is measured along: a home run when one serves it. */
  readonly pathwayId: string;
  readonly sheetId: string;
  /** Feet of cable with slack, or null when the plan has no scale. */
  readonly lengthFt: number | null;
  /** Every Pathway serving it, in words: Home run to IDF-1, Conduit 3/4". */
  readonly label: string;
};

/** How close two routes run, in paper inches, to be one trench (conduit-size.ts, site-work.ts). */
export const SAME_TRENCH_IN = 0.08;
/** Slices a stretch is read in, in paper inches, and at most how many a segment. */
export const SLICE_IN = 0.25;
export const MAX_SLICES = 80;

const pointAt = (a: Point, b: Point, t: number): Point => ({ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t });

/** True when the stretch a to b lies along the route, within one trench of it end to end. */
export function runsAlong(route: readonly Point[], a: Point, b: Point): boolean {
  return route.length > 1 && [0, 0.25, 0.5, 0.75, 1].every((t) => nearestOnPolyline(route, pointAt(a, b, t)).distance <= SAME_TRENCH_IN);
}

/** The route cut in short slices, so a branch that rides only part of a long segment counts only there. */
export function routeSlices(points: readonly Point[]): [Point, Point][] {
  const out: [Point, Point][] = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const length = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    if (length <= 0) continue;
    const slices = Math.min(MAX_SLICES, Math.max(1, Math.ceil(length / SLICE_IN)));
    for (let k = 0; k < slices; k += 1) out.push([pointAt(a, b, k / slices), pointAt(a, b, (k + 1) / slices)]);
  }
  return out;
}

/** What one existing conduit carries: every Device whose cable runs in it, and the most on any one stretch. */
export type ExistingCables = { readonly deviceIds: readonly string[]; readonly most: number };

const existingCache = new WeakMap<readonly Pathway[], Map<string, ExistingCables>>();

/**
 * The one source for what each existing conduit on a Sheet carries: the cables of the home runs drawn along it, one a
 * Device, plus any Device named on it that has no home run on the Sheet (its cable rides the conduit alone). Its fill
 * label and `pathway gc` count `most`; the Cable Schedule and `pathway list` name `deviceIds`. Carteret Chrome Park
 * (blind test 3 job 01, round 3 bug 2): a conduit drawn with no --devices took the Devices near its points, so B01/12
 * listed none while its label counted 3, and the Cable Schedule left "Existing conduit" off 9 cables that ran in it.
 */
export function existingConduitCables(pathways: readonly Pathway[]): Map<string, ExistingCables> {
  const hit = existingCache.get(pathways);
  if (hit) return hit;
  const drawn = pathways.filter((pathway) => pathway.points.length > 1);
  const homeRuns = drawn.filter((pathway) => pathway.kind === "homeRun");
  const onHomeRun = new Set(homeRuns.flatMap((route) => route.deviceIds));
  const out = new Map<string, ExistingCables>();
  for (const pathway of drawn.filter((one) => one.kind === "existingConduit")) {
    const alone = pathway.deviceIds.filter((id) => !onHomeRun.has(id));
    const all = new Set<string>(alone);
    let most = 0;
    for (const [a, b] of routeSlices(pathway.points)) {
      const here = new Set(homeRuns.filter((route) => runsAlong(route.points, a, b)).flatMap((route) => route.deviceIds));
      here.forEach((id) => all.add(id));
      most = Math.max(most, here.size);
    }
    out.set(pathway.id, { deviceIds: [...all], most: most + alone.length });
  }
  existingCache.set(pathways, out);
  return out;
}

/** The Devices a Pathway serves: its own, or for existing conduit, the cables that run in it (existingConduitCables). */
export function pathwayDeviceIds(pathways: readonly Pathway[], pathway: Pathway): readonly string[] {
  return pathway.kind === "existingConduit" ? (existingConduitCables(pathways).get(pathway.id)?.deviceIds ?? []) : pathway.deviceIds;
}

/** One Device's run on its Sheet, or null when no Pathway serves it. */
/** `extraFt`: the job's unrounded allowances past the 10 ft of slack (cable-allowances.ts rawRunAllowanceFt), for the panel and the checks. */
export function deviceRunOn(sheet: SheetLike, device: PlacedLike, rounding: CableRounding = "up", extraFt = 0): DeviceRun | null {
  const at = placedOn(device, sheet.id);
  if (!at) return null;
  const all = sheet.pathways ?? [];
  const serving = all.filter((pathway) => pathwayDeviceIds(all, pathway).includes(device.id));
  if (serving.length === 0) return null;
  const route = serving.find((pathway) => pathway.kind === "homeRun") ?? serving[0]!;
  const scale = detailScaleAt(sheet, at) ?? planScaleOf(sheet);
  // The feet typed for the part off the Sheet, as paper inches at this plan's scale, so they round with the rest.
  const beyondIn = scale ? beyondFtOf(sheet.pathways ?? [], route) * 12 * scale : 0;
  const lengthFt = cableFeet(routeLengthIn(route.points, at) + (route.kind === "homeRun" ? trunkBeyondIn(sheet.pathways ?? [], route) : 0) + beyondIn, scale, SLACK_FT + extraFt, rounding);
  const label = [...new Set(serving.map(pathwayLabel))].join(", ");
  return { pathwayId: route.id, sheetId: sheet.id, lengthFt, label };
}

/** How close (paper inches) a home run's last point must come to another home run to join it. */
const JOIN_IN = 0.08;

/**
 * The home run a branch ends on, and how far along it the branch meets it: a run drawn to meet a trunk
 * carries on along the trunk to its closet (Noor-Ul-Iman 5: C-1-08 came out 15 ft, its true run 64 ft).
 * A run that ends at its own closet label, or meets nothing, is not a branch.
 */
export function trunkOf(pathways: readonly Pathway[], run: Pathway): { trunk: Pathway; alongIn: number } | null {
  if (run.kind !== "homeRun" || run.points.length < 2) return null;
  const end = run.points[run.points.length - 1]!;
  let best: { trunk: Pathway; alongIn: number; distance: number } | null = null;
  for (const other of pathways) {
    if (other.id === run.id || other.kind !== "homeRun" || other.points.length < 2) continue;
    const near = nearestOnPolyline(other.points, end);
    // Meeting the trunk's own closet end is not a branch: both already end at the closet.
    if (near.distance > JOIN_IN || toEndIn(other.points, near.alongIn) <= JOIN_IN) continue;
    if (!best || near.distance < best.distance) best = { trunk: other, alongIn: near.alongIn, distance: near.distance };
  }
  return best ? { trunk: best.trunk, alongIn: best.alongIn } : null;
}

/** Paper inches from where a branch meets its trunk on to the trunk's closet end, trunk after trunk. */
export function trunkBeyondIn(pathways: readonly Pathway[], run: Pathway): number {
  let total = 0;
  const seen = new Set([run.id]);
  let at = trunkOf(pathways, run);
  while (at && !seen.has(at.trunk.id)) {
    seen.add(at.trunk.id);
    total += toEndIn(at.trunk.points, at.alongIn);
    at = trunkOf(pathways, at.trunk);
  }
  return total;
}

/** Feet a home run goes on off the Sheet: its own, and those of each trunk it rides to the closet. */
export function beyondFtOf(pathways: readonly Pathway[], run: Pathway): number {
  if (run.kind !== "homeRun") return 0;
  let total = run.beyondFt ?? 0;
  const seen = new Set([run.id]);
  let at = trunkOf(pathways, run);
  while (at && !seen.has(at.trunk.id)) {
    seen.add(at.trunk.id);
    total += at.trunk.beyondFt ?? 0;
    at = trunkOf(pathways, at.trunk);
  }
  return total;
}

/** Every served Device's run across the Sheets, by Device id. */
export function deviceRuns(sheets: readonly SheetLike[], devices: readonly PlacedLike[], rounding: CableRounding = "up"): Map<string, DeviceRun> {
  const runs = new Map<string, DeviceRun>();
  const byId = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  for (const device of devices) {
    if (device.placement.kind !== "placed") continue;
    const sheet = byId.get(device.placement.sheetId);
    const run = sheet?.pathways?.length ? deviceRunOn(sheet, device, rounding) : null;
    if (run) runs.set(device.id, run);
  }
  return runs;
}

/** The Schedule's Cable length cell: 142 ft, or blank. */
export function cableLengthText(run: DeviceRun | undefined | null): string {
  return run && run.lengthFt !== null ? `${run.lengthFt} ft` : "";
}

/**
 * A Pathway only serves Devices placed on its own Sheet: a deleted or moved
 * Device drops off every route, in the same step. The same Sheets come back
 * when nothing changed.
 */
export function prunePathwayLinks<S extends SheetLike>(sheets: readonly S[], devices: readonly PlacedLike[]): S[] | null {
  let changed = false;
  const onSheet = new Map<string, Set<string>>();
  for (const device of devices) {
    if (device.placement.kind !== "placed") continue;
    const set = onSheet.get(device.placement.sheetId) ?? new Set<string>();
    set.add(device.id);
    onSheet.set(device.placement.sheetId, set);
  }
  const next = sheets.map((sheet) => {
    if (!sheet.pathways?.length) return sheet;
    const here = onSheet.get(sheet.id) ?? new Set<string>();
    let touched = false;
    const pathways = sheet.pathways.map((pathway) => {
      const kept = pathway.deviceIds.filter((id) => here.has(id));
      if (kept.length === pathway.deviceIds.length) return pathway;
      touched = true;
      return { ...pathway, deviceIds: kept };
    });
    if (!touched) return sheet;
    changed = true;
    return { ...sheet, pathways };
  });
  return changed ? next : null;
}

type Moved = { readonly from: Box; readonly dxIn: number; readonly dyIn: number };

/** Whether a route point sits on this glyph: inside it, or within reach of its edge. */
export function onGlyph(point: Point, box: Box, reachIn = LINK_REACH_IN): boolean {
  return (
    point.xIn >= box.xIn - reachIn &&
    point.xIn <= box.xIn + box.widthIn + reachIn &&
    point.yIn >= box.yIn - reachIn &&
    point.yIn <= box.yIn + box.heightIn + reachIn
  );
}

/**
 * A route point follows its Device. When a Device moves on its Sheet, every
 * point of a Pathway that sat on its glyph moves with it: a point at a
 * Device it serves, or a home run's closet end at the panel. A route that
 * only passes a Device it does not serve stays put. A Pathway the same step
 * already changed (it moved with the pick, or he reshaped it) is left as is.
 * The same Sheets come back when nothing changed.
 */
export function followMovedDevices<S extends SheetLike>(sheets: readonly S[], beforeSheets: ReadonlyMap<string, SheetLike>, before: readonly PlacedLike[], after: readonly PlacedLike[]): S[] | null {
  const was = new Map(before.map((device) => [device.id, device]));
  const moved = new Map<string, Map<string, Moved>>();
  for (const device of after) {
    const old = was.get(device.id);
    if (!old || old === device || device.placement.kind !== "placed" || old.placement.kind !== "placed") continue;
    const a = old.placement;
    const b = device.placement;
    if (a.sheetId !== b.sheetId || (a.xIn === b.xIn && a.yIn === b.yIn)) continue;
    const bySheet = moved.get(b.sheetId) ?? new Map<string, Moved>();
    bySheet.set(device.id, { from: { xIn: a.xIn - a.widthIn / 2, yIn: a.yIn - a.heightIn / 2, widthIn: a.widthIn, heightIn: a.heightIn }, dxIn: b.xIn - a.xIn, dyIn: b.yIn - a.yIn });
    moved.set(b.sheetId, bySheet);
  }
  if (moved.size === 0) return null;
  let changed = false;
  const next = sheets.map((sheet) => {
    const here = moved.get(sheet.id);
    if (!here || !sheet.pathways?.length) return sheet;
    const old = new Map((beforeSheets.get(sheet.id)?.pathways ?? []).map((pathway) => [pathway.id, pathway]));
    let touched = false;
    const pathways = sheet.pathways.map((pathway) => {
      if (old.get(pathway.id) !== pathway) return pathway;
      const last = pathway.points.length - 1;
      let bent = false;
      const points = pathway.points.map((point, index) => {
        for (const [id, move] of here) {
          const follows = pathway.deviceIds.includes(id) || (pathway.kind === "homeRun" && index === last);
          if (!follows || !onGlyph(point, move.from)) continue;
          bent = true;
          return { xIn: point.xIn + move.dxIn, yIn: point.yIn + move.dyIn };
        }
        return point;
      });
      if (!bent) return pathway;
      touched = true;
      return { ...pathway, points };
    });
    if (!touched) return sheet;
    changed = true;
    return { ...sheet, pathways };
  });
  return changed ? next : null;
}
