import { isLayerHidden } from "./layers.ts";
import { doorTag, openingMarks, type DoorTag, type SymbolMark } from "./openings.ts";
import { pageScaleOf, scaleOfLabel } from "./scale.ts";
import type { Shape, StrokeStyle } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { distanceToSegment, type Point } from "./geom.ts";
import type { WallGeom } from "./walls.ts";
import { pointInRing, solidSample, wallOutline, type WallBody, type WallEdge, type WallFillArea, type WallInput } from "./wall-geometry.ts";
import { fillOf, WALL_SOLID_GRAY } from "./fill-style.ts";
import { isWall, WALL_STROKE_IN } from "./wall-actions.ts";
import { ARCH_LINE_IN } from "./print-arch-ink.ts";
import { zoneAreaLabel, zoneLabelPoint, type ZoneGeom } from "./zones.ts";
import { placeZoneTag, type PlanTextBox } from "./plan-text.ts";

/**
 * Everything the Walls, Openings and Zones layers paint on one Sheet, in paper
 * inches inside the Viewport. The screen (src/sheet/wall-svg.ts) and the issued
 * PDF (print-walls.ts) both draw exactly this, so print matches the screen.
 */

/** The paper under a door leaf or a window's panes. */
export const WALL_FILL = "#ffffff";
/** A Solid wall's poche: Schneider's architecture gray, so a filled wall reads on white paper and the Devices stay the darkest ink. */
export const WALL_SOLID = WALL_SOLID_GRAY;
/** A Hatch wall: thin 45° lines this far apart on paper, over white. */
export const WALL_HATCH_SPACING_IN = 0.06;

/**
 * A wall's outline weight on paper, the same on the desk and the PDF: the
 * default 0.020 in Stroke is Schneider's 0.5 pt, and a heavier pick prints in
 * step. Thin enough that a wall's Fill still shows between its two faces.
 */
/** A new wall's Outline color (wall-actions.ts). It prints in the architecture's gray; any color he picks prints as picked. */
export const WALL_DEFAULT_INK = "#131313";

/** The ink a wall's outline prints in: the architecture's gray for the default, else its own color. */
export function wallPrintInk(color: string | undefined, arch: string): string {
  return !color || color.toLowerCase() === WALL_DEFAULT_INK ? arch : color;
}

export function wallLineWeightIn(weightIn: number | undefined): number {
  return weightIn && weightIn > 0 ? ARCH_LINE_IN * (weightIn / WALL_STROKE_IN) : ARCH_LINE_IN;
}
/** Zone type on paper: the name in bold over the area, as Rayon's room tag. */
export const ZONE_NAME_PT = 10;
export const ZONE_AREA_PT = 8;
export const ZONE_LINE_IN = 0.17;
/** The room number, on its own line under the name: bold, a step under the name. */
export const ZONE_NUMBER_PT = 9;

export type SceneOpening = {
  readonly wallId: string;
  readonly openingId: string;
  readonly marks: readonly SymbolMark[];
  /** Its own wall's Outline color: a door in a black wall draws black, not the first wall's color. */
  readonly color?: string;
  /** The door number's tag, when the door has one (openings.ts `doorTag`). */
  readonly tag: DoorTag | null;
};
export type SceneZone = {
  readonly shapeId: string;
  readonly points: readonly Point[];
  readonly color: string;
  readonly tint: string;
  readonly name: string;
  /** The room number; "" when he set none. */
  readonly number: string;
  readonly area: string;
  /** The area is square feet, read at the plan's scale; false when it is paper inches. */
  readonly areaMeasured: boolean;
  readonly at: Point;
  /** The plan's own label already names the room: the tag is not drawn (plan-text.ts). */
  readonly hidden?: true;
};

export type WallScene = {
  readonly bodies: readonly WallBody[];
  /** Where each wall's Solid or Hatch paints, under the bodies' outline. Empty when every wall is None. */
  readonly fills?: readonly WallFillArea[];
  readonly stroke: StrokeStyle;
  readonly openings: readonly SceneOpening[];
  readonly zones: readonly SceneZone[];
};

/**
 * How much of its color a Zone lays over the plan. Review 8: a pale solid
 * hid the architect's color plan (room fills, labels, walls) on screen and on
 * the issued PDF; 12% of the color over the plan tints it instead, and over
 * white paper it is the same pale tint as before.
 */
export const ZONE_TINT_ALPHA = 0.12;

/** A pale solid of the zone color: 12% ink on white paper. */
export function tintOf(color: string, amount = ZONE_TINT_ALPHA): string {
  const hex = /^#?([0-9a-f]{6})$/i.exec(color.trim())?.[1] ?? "a16207";
  const mix = (at: number): string => {
    const channel = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(255 - (255 - channel) * amount).toString(16).padStart(2, "0");
  };
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

/** A tag's spot over one plan's words, kept while the Zone and the words stay the same objects. */
const placed = new WeakMap<readonly PlanTextBox[], WeakMap<ZoneGeom, Map<string, { at: Point; hidden: boolean }>>>();

function tagPlace(geom: ZoneGeom, area: string, boxes: readonly PlanTextBox[]): { at: Point; hidden: boolean } {
  let byZone = placed.get(boxes);
  if (!byZone) {
    byZone = new WeakMap();
    placed.set(boxes, byZone);
  }
  let byArea = byZone.get(geom);
  if (!byArea) {
    byArea = new Map();
    byZone.set(geom, byArea);
  }
  let spot = byArea.get(area);
  if (!spot) {
    const type = { namePt: ZONE_NAME_PT, areaPt: ZONE_AREA_PT, lineIn: ZONE_LINE_IN };
    spot = placeZoneTag({ ring: geom.points, at: zoneLabelPoint(geom.points), name: geom.name, area, boxes, type });
    byArea.set(area, spot);
  }
  return spot;
}

function zoneOf(shape: Shape & { readonly geom: ZoneGeom }, scale: number | null, planText?: readonly PlanTextBox[]): SceneZone {
  const area = zoneAreaLabel(shape.geom.points, scale);
  const spot = planText && planText.length > 0 ? tagPlace(shape.geom, area, planText) : { at: zoneLabelPoint(shape.geom.points), hidden: false };
  return {
    shapeId: shape.id,
    points: shape.geom.points,
    color: shape.stroke.color,
    tint: tintOf(shape.stroke.color),
    name: shape.geom.name,
    number: shape.geom.number ?? "",
    area,
    areaMeasured: scale !== null && scale > 0,
    at: spot.at,
    ...(spot.hidden ? { hidden: true as const } : {}),
  };
}

/** One line of a room tag: its words, type, and baseline below the tag's middle, paper inches. */
export type ZoneTagLine = { readonly text: string; readonly pt: number; readonly bold: boolean; readonly dyIn: number; readonly role: "name" | "number" | "area" };

/**
 * A room tag's lines, Rayon's order: the name in bold, the room number on its
 * own line under it, then the area. The lines stack ZONE_LINE_IN apart and the
 * stack is centered on the tag's spot, so a two-line tag sits exactly where it
 * always has. The screen and the PDF both lay the tag out from this.
 */
export function zoneTagLines(zone: Pick<SceneZone, "name" | "number" | "area">): ZoneTagLine[] {
  const lines: Omit<ZoneTagLine, "dyIn">[] = [];
  if (zone.name) lines.push({ text: zone.name, pt: ZONE_NAME_PT, bold: true, role: "name" });
  if (zone.number) lines.push({ text: zone.number, pt: ZONE_NUMBER_PT, bold: true, role: "number" });
  lines.push({ text: zone.area, pt: ZONE_AREA_PT, bold: false, role: "area" });
  if (lines.length === 1) return [{ ...lines[0]!, dyIn: 0.04 }];
  // Two lines: name at -0.055 and area at +0.115 below the spot, as before.
  const first = -0.055 - ((lines.length - 2) * ZONE_LINE_IN) / 2;
  return lines.map((line, index) => ({ ...line, dyIn: first + index * ZONE_LINE_IN }));
}

/**
 * Paper inches per real inch: the Underlay page's calibrated scale, else the
 * Sheet's own Drawing Scale, so a room on a plan with no Underlay still reads
 * square feet. Null when the plan has no scale at all.
 */
export function sheetScale(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  const calibrated = underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
  return calibrated ?? scaleOfLabel(sheet.viewport.drawingScale);
}

/**
 * `planText` is the PDF Underlay's words in paper inches (plan-text-read.ts):
 * with them, a Zone tag steps off the architect's labels. The desk and the
 * issued PDF pass the same words, so the tag lands in one spot on both.
 */
type GlyphLike = { readonly placement: { readonly kind: string; readonly sheetId?: string; readonly xIn?: number; readonly yIn?: number; readonly widthIn?: number; readonly heightIn?: number } };

const NO_WORDS: readonly PlanTextBox[] = [];
const withGlyphs = new WeakMap<readonly GlyphLike[], WeakMap<readonly PlanTextBox[], Map<string, readonly PlanTextBox[]>>>();

/**
 * What a room label steps off: the plan's own words and every Device symbol
 * on the Sheet, so a WAP at a room's middle never prints on its number
 * (fidelity audit 4). The same array comes back for the same inputs, so the
 * label's spot is worked out once and the desk and the PDF agree.
 */
export function wordsAndGlyphs(sheet: Pick<Sheet, "id">, planText: readonly PlanTextBox[] | undefined, devices: readonly GlyphLike[] | undefined): readonly PlanTextBox[] | undefined {
  if (!devices?.length) return planText;
  const words = planText ?? NO_WORDS;
  let byWords = withGlyphs.get(devices);
  if (!byWords) {
    byWords = new WeakMap();
    withGlyphs.set(devices, byWords);
  }
  let bySheet = byWords.get(words);
  if (!bySheet) {
    bySheet = new Map();
    byWords.set(words, bySheet);
  }
  const hit = bySheet.get(sheet.id);
  if (hit) return hit;
  const glyphs = devices.flatMap((device): PlanTextBox[] => {
    const p = device.placement;
    if (p.kind !== "placed" || p.sheetId !== sheet.id || p.xIn === undefined || p.yIn === undefined) return [];
    const w = (p.widthIn ?? 0) / 2;
    const h = (p.heightIn ?? 0) / 2;
    return [{ text: "", x0: p.xIn - w, y0: p.yIn - h, x1: p.xIn + w, y1: p.yIn + h }];
  });
  const out = glyphs.length ? [...words, ...glyphs] : words;
  bySheet.set(sheet.id, out);
  return out;
}

/** Each outline edge with the weight and dash of the nearest wall: the one whose face it is. */
function edgeWeights(body: WallBody, walls: readonly (Shape & { readonly geom: WallGeom })[]): WallEdge[] {
  return body.rings.flatMap((ring) =>
    ring.map((a, index) => {
      const b = ring[(index + 1) % ring.length]!;
      const mid = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
      let best = walls[0]!;
      let gap = Infinity;
      for (const wall of walls) {
        const d = Math.abs(distanceToSegment(mid, wall.geom.a, wall.geom.b) - wall.geom.thicknessIn / 2);
        if (d < gap) {
          gap = d;
          best = wall;
        }
      }
      return { a, b, weightIn: best.stroke.weightIn, color: best.stroke.color, ...(best.stroke.dash?.length ? { dash: best.stroke.dash } : {}) };
    }),
  );
}

export function wallScene(sheet: Sheet, planText?: readonly PlanTextBox[]): WallScene {
  const walls = sheet.shapes.filter((shape) => isWall(shape) && !isLayerHidden(sheet.layerStates, shape.layerId)).filter(isWall);
  const outline = wallOutline(walls.map((shape) => ({ id: shape.id, geom: shape.geom, paint: fillOf(shape) as WallInput["paint"] })));
  const openings = walls.flatMap((shape) =>
    shape.geom.openings
      .filter((opening) => !isLayerHidden(sheet.layerStates, opening.layerId))
      .map((opening) => ({ wallId: shape.id, openingId: opening.id, marks: openingMarks(shape.geom, opening), color: shape.stroke.color, tag: doorTag(shape.geom, opening) })),
  );
  const scale = sheetScale(sheet);
  const zones = sheet.shapes
    .filter((shape): shape is Shape & { readonly geom: ZoneGeom } => shape.geom.kind === "zone")
    .filter((shape) => !isLayerHidden(sheet.layerStates, shape.layerId))
    .map((shape) => zoneOf(shape, scale, planText));
  const stroke = walls[0]?.stroke ?? { weightIn: WALL_STROKE_IN, dash: [], color: "#131313" };
  // A body strokes at its walls' weight. When the walls joined into it differ,
  // each edge takes the weight of the wall it bounds, so a Stroke pick on any one wall shows.
  const bodies = outline.bodies.map((body): WallBody => {
    const outer = body.rings[0] ?? [];
    const own = walls.filter((wall) => pointInRing(solidSample(wall.geom), outer) && !body.rings.slice(1).some((hole) => pointInRing(solidSample(wall.geom), hole)));
    if (own.length === 0) return body;
    const weights = new Set(own.map((wall) => wall.stroke.weightIn));
    // A dashed wall strokes its own faces dashed (control sweep 4: Outline dash on a wall did nothing).
    const dashed = own.some((wall) => (wall.stroke.dash?.length ?? 0) > 0);
    // Each wall keeps its own Outline color too: a pick on one wall no longer recolors the room (control sweep 4).
    const colors = new Set(own.map((wall) => wall.stroke.color.toLowerCase()));
    if (weights.size === 1 && colors.size === 1 && !dashed) return { ...body, weightIn: own[0]!.stroke.weightIn, color: own[0]!.stroke.color };
    return { ...body, weightIn: Math.max(...weights), edges: edgeWeights(body, own) };
  });
  return { bodies, fills: outline.fills, stroke, openings, zones };
}
