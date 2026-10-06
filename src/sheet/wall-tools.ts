import type { Point } from "../document/geom.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { PlotAction } from "../document/model.ts";
import { openingMarks, projectOnWall } from "../document/openings.ts";
import type { Sheet } from "../document/sheet.ts";
import { isWall, wallsOf } from "../document/wall-actions.ts";
import { openingCut } from "../document/wall-geometry.ts";
import { sheetScale } from "../document/wall-scene.ts";
import { clampOpening, LAYER_OPENINGS, wallLength, type Opening, type OpeningKind, type WallGeom } from "../document/walls.ts";
import { PX_PER_IN } from "./camera.ts";
import type { DrawCommit } from "./draw-ui.ts";
import { draftOpeningWidthIn, draftThicknessIn, focusedOpening, setFocusedOpening, wallDraft } from "./wall-focus.ts";
import { ringsPath } from "./wall-svg.ts";

/**
 * The Opening and Zone tools, and picking a door or window with Select.
 *
 * Opening follows Rayon: hover a Wall and the door rides along it under the
 * pointer; click sets where it goes; then the pointer picks the swing (which
 * face, which jamb) and a second click places it. A window has no swing, so one
 * click places it. Zone is one click inside a closed room.
 */

type Hit = { wall: { id: string; geom: WallGeom }; s: number; side: 1 | -1 };

/** How close to a Wall the pointer has to be, in screen pixels past its face. */
const REACH_PX = 14;

export function nearestWall(sheet: Sheet, point: Point, zoom: number, exceptLocked = true): Hit | null {
  let best: Hit | null = null;
  let bestGap = Number.POSITIVE_INFINITY;
  for (const shape of wallsOf(sheet)) {
    if (isLayerHidden(sheet.layerStates, shape.layerId) || (exceptLocked && isLayerLocked(sheet.layerStates, shape.layerId))) {
      continue;
    }
    const at = projectOnWall(shape.geom, point);
    const length = wallLength(shape.geom);
    if (at.s < -0.01 || at.s > length + 0.01) {
      continue;
    }
    const gap = at.offset - shape.geom.thicknessIn / 2;
    if (gap < REACH_PX / (PX_PER_IN * Math.max(zoom, 0.02)) && gap < bestGap) {
      bestGap = gap;
      best = { wall: { id: shape.id, geom: shape.geom }, s: at.s, side: at.side };
    }
  }
  return best;
}

/** Where the hole goes: centered on the pointer, kept whole on its Wall. */
export function placeOn(hit: Hit, kind: OpeningKind, widthIn: number): Opening {
  const width = Math.min(widthIn, wallLength(hit.wall.geom));
  return clampOpening(
    { id: "ghost", kind, layerId: LAYER_OPENINGS, offsetIn: hit.s, widthIn: width, hinge: "start", side: hit.side },
    wallLength(hit.wall.geom),
  );
}

/** The draft in the draw overlay: the hole tinted blue and the symbol in blue. */
export function openingGhostSvg(geom: WallGeom, opening: Opening): string {
  const hole = ringsPath([openingCut(geom, opening.offsetIn, opening.widthIn)], PX_PER_IN);
  const marks = openingMarks(geom, opening)
    .map((mark) => {
      if (mark.kind === "line") {
        return `<path d="M${mark.a.xIn * PX_PER_IN} ${mark.a.yIn * PX_PER_IN} L${mark.b.xIn * PX_PER_IN} ${mark.b.yIn * PX_PER_IN}" />`;
      }
      if (mark.kind === "panel") {
        return `<path d="${ringsPath([mark.points], PX_PER_IN)}" fill="#ffffff" />`;
      }
      const end = mark.startRad + mark.sweepRad;
      const p = (rad: number): string => `${(mark.cx + Math.cos(rad) * mark.r) * PX_PER_IN} ${(mark.cy + Math.sin(rad) * mark.r) * PX_PER_IN}`;
      return `<path d="M${p(mark.startRad)} A${mark.r * PX_PER_IN} ${mark.r * PX_PER_IN} 0 0 1 ${p(end)}" />`;
    })
    .join("");
  return `<g class="opening-ghost"><path class="opening-hole" d="${hole}" /><g class="opening-ink" fill="none">${marks}</g></g>`;
}

/** The swing a pointer asks for around a placed hole: its side of the wall, and the jamb it is nearer. */
export function swingFor(geom: WallGeom, opening: Opening, point: Point): Opening {
  const at = projectOnWall(geom, point);
  return { ...opening, side: at.side, hinge: at.s < opening.offsetIn ? "start" : "end" };
}

/** A finished Wall run as the action main.ts applies. Null thickness takes the Sheet's default. */
export function wallDrawAction(commit: DrawCommit & { readonly type: "drawWalls" }, sheetId: string, sheet: Sheet | null | undefined): PlotAction {
  const thicknessIn = commit.thicknessIn ?? draftThicknessIn(sheet ? sheetScale(sheet) : null);
  return { type: "drawWalls", sheetId, points: commit.points, closed: commit.closed, thicknessIn, ...(wallDraft.fill ? { fill: wallDraft.fill } : {}) };
}

export function wallDrawStatus(commit: DrawCommit & { readonly type: "drawWalls" }): string {
  const count = commit.points.length - 1 + (commit.closed ? 1 : 0);
  return commit.closed ? `Drew a room of ${count} Walls` : count === 1 ? "Drew a Wall" : `Drew ${count} Walls`;
}

export function openingOf(sheet: Sheet, wallId: string, openingId: string): { geom: WallGeom; opening: Opening } | null {
  const wall = sheet.shapes.find((shape) => shape.id === wallId);
  const opening = isWall(wall) ? wall.geom.openings.find((item) => item.id === openingId) : undefined;
  return isWall(wall) && opening ? { geom: wall.geom, opening } : null;
}

export { draftOpeningWidthIn, focusedOpening, setFocusedOpening, wallDraft };
