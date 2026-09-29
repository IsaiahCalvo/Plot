import { isLayerHidden } from "./layers.ts";
import { openingMarks, type SymbolMark } from "./openings.ts";
import { pageScaleOf } from "./scale.ts";
import type { Shape, StrokeStyle } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import type { Point } from "./geom.ts";
import { wallOutline, type WallBody } from "./wall-geometry.ts";
import { isWall, WALL_STROKE_IN } from "./wall-actions.ts";
import { zoneAreaLabel, zoneLabelPoint, type ZoneGeom } from "./zones.ts";

/**
 * Everything the Walls, Openings and Zones layers paint on one Sheet, in paper
 * inches inside the Viewport. The screen (src/sheet/wall-svg.ts) and the issued
 * PDF (print-walls.ts) both draw exactly this, so print matches the screen.
 */

export const WALL_FILL = "#ffffff";
/** Zone type on paper: the name in bold over the area, as Rayon's room tag. */
export const ZONE_NAME_PT = 10;
export const ZONE_AREA_PT = 8;
export const ZONE_LINE_IN = 0.17;

export type SceneOpening = { readonly wallId: string; readonly openingId: string; readonly marks: readonly SymbolMark[] };
export type SceneZone = {
  readonly shapeId: string;
  readonly points: readonly Point[];
  readonly color: string;
  readonly tint: string;
  readonly name: string;
  readonly area: string;
  readonly at: Point;
};

export type WallScene = {
  readonly bodies: readonly WallBody[];
  readonly stroke: StrokeStyle;
  readonly openings: readonly SceneOpening[];
  readonly zones: readonly SceneZone[];
};

/**
 * How much of its colour a Zone lays over the plan. Review 8: a pale solid
 * hid the architect's colour plan (room fills, labels, walls) on screen and on
 * the issued PDF; 12% of the colour over the plan tints it instead, and over
 * white paper it is the same pale tint as before.
 */
export const ZONE_TINT_ALPHA = 0.12;

/** A pale solid of the zone colour: 12% ink on white paper. */
export function tintOf(color: string, amount = ZONE_TINT_ALPHA): string {
  const hex = /^#?([0-9a-f]{6})$/i.exec(color.trim())?.[1] ?? "a16207";
  const mix = (at: number): string => {
    const channel = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(255 - (255 - channel) * amount).toString(16).padStart(2, "0");
  };
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

function zoneOf(shape: Shape & { readonly geom: ZoneGeom }, scale: number | null): SceneZone {
  return {
    shapeId: shape.id,
    points: shape.geom.points,
    color: shape.stroke.color,
    tint: tintOf(shape.stroke.color),
    name: shape.geom.name,
    area: zoneAreaLabel(shape.geom.points, scale),
    at: zoneLabelPoint(shape.geom.points),
  };
}

export function sheetScale(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

export function wallScene(sheet: Sheet): WallScene {
  const walls = sheet.shapes.filter((shape) => isWall(shape) && !isLayerHidden(sheet.layerStates, shape.layerId)).filter(isWall);
  const outline = wallOutline(walls.map((shape) => ({ id: shape.id, geom: shape.geom })));
  const openings = walls.flatMap((shape) =>
    shape.geom.openings
      .filter((opening) => !isLayerHidden(sheet.layerStates, opening.layerId))
      .map((opening) => ({ wallId: shape.id, openingId: opening.id, marks: openingMarks(shape.geom, opening) })),
  );
  const scale = sheetScale(sheet);
  const zones = sheet.shapes
    .filter((shape): shape is Shape & { readonly geom: ZoneGeom } => shape.geom.kind === "zone")
    .filter((shape) => !isLayerHidden(sheet.layerStates, shape.layerId))
    .map((shape) => zoneOf(shape, scale));
  const stroke = walls[0]?.stroke ?? { weightIn: WALL_STROKE_IN, dash: [], color: "#131313" };
  return { bodies: outline.bodies, stroke, openings, zones };
}
