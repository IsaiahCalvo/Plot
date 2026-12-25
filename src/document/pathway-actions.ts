import { MIN_SEGMENT_IN, requirePoint, samePoint, type Point } from "./geom.ts";
import { isLayerLocked, LAYER_HOME_RUNS } from "./layers.ts";
import {
  defaultSize,
  devicesNearRoute,
  isPathwayKind,
  kindHasSize,
  kindTakesByOthers,
  kindTakesConduit,
  LAYER_PATHWAYS,
  pathwayLayerFor,
  polylineLengthIn,
  type Pathway,
  type PathwayKind,
  type PathwayMaterial,
} from "./pathways.ts";
import { viewportBoxInches, type Sheet, offCanvas, CANVAS_REACH_IN } from "./sheet.ts";

/**
 * The edits a Pathway takes, each one undo step: draw one, and change one
 * (kind, size, closet, spacing, its points, or the Devices it serves).
 * Delete rides on Delete with the Pathway picked (model.ts).
 */
export type PathwayPatch = {
  readonly kind?: PathwayKind;
  /** Blank clears it. */
  readonly size?: string;
  readonly toLabel?: string;
  /** The closet label's middle, set by hand; null gives it back to Plot. */
  readonly labelAt?: Point | null;
  readonly spacingFt?: number;
  /** A home run's feet past its last point, off the Sheet. Null clears it. */
  readonly beyondFt?: number | null;
  /** Another trade's conduit: true marks it, null clears it. */
  readonly byOthers?: true | null;
  /** RGS, EMT or PVC; null clears it. */
  readonly material?: PathwayMaterial | null;
  /** Pull boxes along the route; null or 0 clears them. */
  readonly pullBoxes?: number | null;
  readonly points?: readonly Point[];
  readonly deviceIds?: readonly string[];
};

export type PathwayAction =
  | {
      readonly type: "drawPathway";
      readonly sheetId: string;
      /** The new Pathway's id, so the command that drew it can pick it. Fresh when missing. */
      readonly id?: string;
      readonly kind: PathwayKind;
      readonly points: readonly Point[];
      readonly size?: string;
      readonly toLabel?: string;
      readonly spacingFt?: number;
      readonly beyondFt?: number;
      readonly byOthers?: true;
      readonly material?: PathwayMaterial;
      readonly pullBoxes?: number;
      /** Devices he clicked while drawing; the ones the route passes are added. */
      readonly deviceIds?: readonly string[];
    }
  | { readonly type: "editPathway"; readonly sheetId: string; readonly pathwayId: string; readonly patch: PathwayPatch };

export const PATHWAY_ACTION_TYPES: readonly PathwayAction["type"][] = ["drawPathway", "editPathway"];

export const PATHWAY_ACTION_LABELS: Readonly<Record<PathwayAction["type"], string>> = {
  drawPathway: "Draw pathway",
  editPathway: "Change pathway",
};

export function isPathwayAction(action: { readonly type: string }): action is PathwayAction {
  return (PATHWAY_ACTION_TYPES as readonly string[]).includes(action.type);
}

type PlacedLike = Parameters<typeof devicesNearRoute>[1][number];

function refuseLocked(sheet: Sheet, layerIds: readonly string[] = [LAYER_PATHWAYS]): void {
  if (layerIds.some((id) => id === LAYER_HOME_RUNS && isLayerLocked(sheet.layerStates, id))) {
    throw new Error("The Home runs Layer is locked on this Page. Unlock it in Layers first.");
  }
  if (layerIds.some((id) => id !== LAYER_HOME_RUNS && isLayerLocked(sheet.layerStates, id))) {
    throw new Error("The Pathways Layer is locked on this Page. Unlock it in Layers first.");
  }
}

const layersOf = (sheet: Sheet, ids: ReadonlySet<string>): string[] => (sheet.pathways ?? []).filter((item) => ids.has(item.id)).map((item) => item.layerId);

/** Two or more points on the canvas, with repeats dropped, and some length to them. */
function cleanPoints(sheet: Sheet, points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const raw of points) {
    const point = requirePoint(raw, "Pathway point");
    if (offCanvas(sheet, point.xIn, point.yIn)) {
      throw new Error("Draw a pathway inside the Viewport");
    }
    if (!out.length || !samePoint(out[out.length - 1]!, point)) out.push(point);
  }
  if (out.length < 2 || polylineLengthIn(out) < MIN_SEGMENT_IN * 10) {
    throw new Error("A pathway needs two points apart");
  }
  return out;
}

function cleanText(value: string | undefined): string | undefined {
  const text = value?.trim().slice(0, 40);
  return text ? text : undefined;
}

function cleanSpacing(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isFinite(value) || value <= 0 || value > 100) throw new Error("Type a J-hook spacing from 1 to 100 ft");
  return value;
}

function cleanBeyond(value: number | null | undefined): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Number.isFinite(value) || value <= 0 || value > 5000) throw new Error("Type the feet the run goes on off the Page, from 1 to 5,000");
  return Math.round(value);
}

function cleanPullBoxes(value: number | null | undefined): number | undefined {
  if (value === undefined || value === null || value === 0) return undefined;
  if (!Number.isInteger(value) || value < 0 || value > 999) throw new Error("Type the pull boxes as a whole number from 0 to 999");
  return value;
}

/** The Pathway as stored: words trimmed, empty ones left off. */
function shaped(input: Omit<Pathway, "size" | "toLabel" | "spacingFt" | "beyondFt" | "labelAt" | "byOthers" | "material" | "pullBoxes"> & { size?: string; toLabel?: string; spacingFt?: number; beyondFt?: number; labelAt?: Point; byOthers?: true; material?: PathwayMaterial; pullBoxes?: number }): Pathway {
  // A home run keeps a trade size typed on it: it runs in that conduit, and the GC count (site-work.ts) adds its feet
  // (Hillsdale drew each pole's home run with --size 2", and the size was dropped; blind test 2 round 5, job 06 gap 3).
  const size = kindHasSize(input.kind) || input.kind === "homeRun" ? cleanText(input.size) : undefined;
  const toLabel = input.kind === "homeRun" ? cleanText(input.toLabel) : undefined;
  // A label spot means nothing once there are no words to print there.
  const labelAt = toLabel && input.labelAt ? requirePoint(input.labelAt, "Closet label spot") : undefined;
  const spacingFt = input.kind === "jHooks" ? input.spacingFt : undefined;
  return {
    id: input.id,
    kind: input.kind,
    layerId: input.layerId,
    points: input.points,
    ...(size ? { size } : {}),
    ...(toLabel ? { toLabel } : {}),
    ...(labelAt ? { labelAt } : {}),
    ...(spacingFt ? { spacingFt } : {}),
    ...(input.kind === "homeRun" && input.beyondFt ? { beyondFt: input.beyondFt } : {}),
    ...(input.byOthers && kindTakesByOthers(input.kind) ? { byOthers: true as const } : {}),
    ...(input.material && kindTakesConduit(input.kind) ? { material: input.material } : {}),
    ...(input.pullBoxes && kindTakesConduit(input.kind) ? { pullBoxes: input.pullBoxes } : {}),
    deviceIds: [...new Set(input.deviceIds)],
  };
}

function onlyHere(ids: readonly string[], devices: readonly PlacedLike[], sheetId: string): string[] {
  const here = new Set(devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId).map((device) => device.id));
  return ids.filter((id) => here.has(id));
}

export function drawPathwayOn(sheet: Sheet, devices: readonly PlacedLike[], action: Extract<PathwayAction, { type: "drawPathway" }>): Sheet {
  refuseLocked(sheet, [pathwayLayerFor(action.kind)]);
  if (!isPathwayKind(action.kind)) throw new Error("Pick a pathway kind");
  const points = cleanPoints(sheet, action.points);
  const clicked = onlyHere(action.deviceIds ?? [], devices, sheet.id);
  // A home run ends in the closet: the panel or switch it lands on is where
  // the cables go, not a Device the route serves.
  const last = points[points.length - 1]!;
  const closet = action.kind === "homeRun" ? new Set(devicesNearRoute([last, last], devices, sheet.id)) : new Set<string>();
  // Existing conduit takes no Device by distance: it carries the cables of the home runs drawn along it
  // (pathways.ts existingConduitCables), and a Device named on it whose cable rides it alone.
  const passed = action.kind === "existingConduit" ? [] : devicesNearRoute(points, devices, sheet.id).filter((id) => !closet.has(id));
  const pathway = shaped({
    id: action.id ?? crypto.randomUUID(),
    kind: action.kind,
    layerId: pathwayLayerFor(action.kind),
    points,
    size: action.size ?? defaultSize(action.kind),
    toLabel: action.toLabel,
    spacingFt: cleanSpacing(action.spacingFt),
    beyondFt: cleanBeyond(action.beyondFt),
    byOthers: action.byOthers,
    material: action.material,
    pullBoxes: cleanPullBoxes(action.pullBoxes),
    deviceIds: [...clicked, ...passed],
  });
  if ((sheet.pathways ?? []).some((item) => item.id === pathway.id)) throw new Error("That pathway is already on this Page");
  return { ...sheet, pathways: [...(sheet.pathways ?? []), pathway] };
}

export function editPathwayOn(sheet: Sheet, devices: readonly PlacedLike[], action: Extract<PathwayAction, { type: "editPathway" }>): Sheet {
  const current = (sheet.pathways ?? []).find((item) => item.id === action.pathwayId);
  if (!current) throw new Error("That pathway is gone");
  const patch = action.patch;
  if (patch.kind !== undefined && !isPathwayKind(patch.kind)) throw new Error("Pick a pathway kind");
  const kind = patch.kind ?? current.kind;
  // A route on its kind's own Layer follows a new kind there (a conduit made a home run goes to Home runs).
  const layerId = current.layerId === pathwayLayerFor(current.kind) ? pathwayLayerFor(kind) : current.layerId;
  refuseLocked(sheet, [current.layerId, layerId]);
  // A new kind with a size starts at its stock size, not the old kind's.
  const size = patch.size !== undefined ? patch.size : kind !== current.kind ? defaultSize(kind) : current.size;
  const next = shaped({
    ...current,
    kind,
    layerId,
    points: patch.points ? cleanPoints(sheet, patch.points) : current.points,
    size,
    toLabel: patch.toLabel !== undefined ? patch.toLabel : current.toLabel,
    labelAt: patch.labelAt === null ? undefined : patch.labelAt !== undefined ? labelSpot(sheet, patch.labelAt) : current.labelAt,
    spacingFt: patch.spacingFt !== undefined ? cleanSpacing(patch.spacingFt) : current.spacingFt,
    beyondFt: patch.beyondFt !== undefined ? cleanBeyond(patch.beyondFt) : current.beyondFt,
    byOthers: patch.byOthers !== undefined ? patch.byOthers ?? undefined : current.byOthers,
    material: patch.material !== undefined ? patch.material ?? undefined : current.material,
    pullBoxes: patch.pullBoxes !== undefined ? cleanPullBoxes(patch.pullBoxes) : current.pullBoxes,
    deviceIds: patch.deviceIds ? onlyHere(patch.deviceIds, devices, sheet.id) : current.deviceIds,
  });
  return { ...sheet, pathways: (sheet.pathways ?? []).map((item) => (item.id === current.id ? next : item)) };
}

/** A hand-set closet label stays on the canvas, as a route's points do. */
function labelSpot(sheet: Sheet, raw: Point): Point {
  const point = requirePoint(raw, "Closet label spot");
  // Past the Viewport's edge the words are cut off in print, so the spot stays inside it.
  const view = viewportBoxInches(sheet);
  if (!(point.xIn >= 0 && point.yIn >= 0 && point.xIn <= view.w && point.yIn <= view.h)) throw new Error(`Put the closet label inside the Viewport: x 0 to ${Math.round(view.w * 100) / 100}, y 0 to ${Math.round(view.h * 100) / 100}`);
  return point;
}

/** Delete with the Pathway picked. The Sheet loses the field when it was the last. */
export function deletePathwayOn(sheet: Sheet, pathwayId: string): Sheet {
  refuseLocked(sheet, layersOf(sheet, new Set([pathwayId])));
  const rest = (sheet.pathways ?? []).filter((item) => item.id !== pathwayId);
  if (rest.length > 0) return { ...sheet, pathways: rest };
  const { pathways: _gone, ...bare } = sheet;
  return bare;
}

export function applyPathwayAction(sheet: Sheet, devices: readonly PlacedLike[], action: PathwayAction): Sheet {
  return action.type === "drawPathway" ? drawPathwayOn(sheet, devices, action) : editPathwayOn(sheet, devices, action);
}

/**
 * The picked Pathways with every point carried by `to`, kept inside the
 * Viewport: a Move, Rotate, Scale or Mirror on a pick that holds routes.
 */
export function carryPathwaysOn(sheet: Sheet, pathwayIds: readonly string[], to: (point: Point) => Point): Sheet {
  const wanted = new Set(pathwayIds);
  if (wanted.size === 0 || !sheet.pathways?.some((item) => wanted.has(item.id))) return sheet;
  refuseLocked(sheet, layersOf(sheet, wanted));
  const view = viewportBoxInches(sheet);
  const keep = (point: Point): Point => ({ xIn: Math.min(view.w + CANVAS_REACH_IN, Math.max(-CANVAS_REACH_IN, point.xIn)), yIn: Math.min(view.h + CANVAS_REACH_IN, Math.max(-CANVAS_REACH_IN, point.yIn)) });
  return { ...sheet, pathways: sheet.pathways.map((item) => (wanted.has(item.id) ? { ...item, points: item.points.map((point) => keep(to(point))), ...(item.labelAt ? { labelAt: keep(to(item.labelAt)) } : {}) } : item)) };
}

/**
 * Copies of Pathways, each with a fresh id and its points carried by `to`.
 * A copy serves the copies of its Devices made in the same step
 * (`copyOf` maps an original Device id to its copy); a Device left behind is
 * not served by the copy.
 */
export function copyPathwaysOn(sheet: Sheet, pathways: readonly Pathway[], to: (point: Point) => Point, copyOf: ReadonlyMap<string, string>): { sheet: Sheet; made: string[] } {
  if (pathways.length === 0) return { sheet, made: [] };
  refuseLocked(sheet, pathways.map((item) => item.layerId));
  const view = viewportBoxInches(sheet);
  const keep = (point: Point): Point => ({ xIn: Math.min(view.w + CANVAS_REACH_IN, Math.max(-CANVAS_REACH_IN, point.xIn)), yIn: Math.min(view.h + CANVAS_REACH_IN, Math.max(-CANVAS_REACH_IN, point.yIn)) });
  const made = pathways.map((pathway) => ({
    ...structuredClone(pathway),
    id: crypto.randomUUID(),
    points: pathway.points.map((point) => keep(to(point))),
    ...(pathway.labelAt ? { labelAt: keep(to(pathway.labelAt)) } : {}),
    deviceIds: pathway.deviceIds.flatMap((id) => (copyOf.has(id) ? [copyOf.get(id)!] : [])),
  }));
  return { sheet: { ...sheet, pathways: [...(sheet.pathways ?? []), ...made] }, made: made.map((item) => item.id) };
}
