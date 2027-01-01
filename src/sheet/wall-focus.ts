import type { Sheet } from "../document/sheet.ts";
import type { OpeningKind } from "../document/walls.ts";
import { parseFillStyle, type FillStyle } from "../document/fill-style.ts";
import { DEFAULT_WALL_IN, DEFAULT_WALL_WORLD_IN, OPENING_WORLD_WIDTH } from "../document/walls.ts";

/**
 * The little state the Wall and Opening tools keep between paints: which door
 * or window is picked inside its selected Wall, and what the next Wall and the
 * next Opening will be. None of it is the job file; it is how the tools are set.
 */

export type OpeningFocus = { readonly wallId: string; readonly openingId: string };

let focus: OpeningFocus | null = null;

export function focusedOpening(): OpeningFocus | null {
  return focus;
}

export function setFocusedOpening(next: OpeningFocus | null): void {
  focus = next;
}

let swingNext = false;

/** True between the Opening tool's two clicks: the wall is picked, the swing side is next. */
export function openingSwingNext(): boolean {
  return swingNext;
}

export function setOpeningSwingNext(on: boolean): void {
  swingNext = on;
}

/**
 * The Opening tool's line on the command bar, for the kind he chose (UI audit
 * 41): a window goes in with one click and has no swing, and a slider slides.
 */
export function openingPrompt(): string {
  if (wallDraft.openingKind === "window") {
    return "Click a wall to place the window, or drag along it for the width";
  }
  if (wallDraft.openingKind === "cased") {
    return "Click a wall to place the cased opening, or drag along it for the width";
  }
  if (wallDraft.openingKind === "sliding") {
    return swingNext ? "Click the side the door slides on" : "Click a wall to place the door, or drag along it for the width, then the side it slides on";
  }
  return swingNext ? "Click the side the door opens to" : "Click a wall to place the opening, or drag along it for the width, then the side it swings to";
}

/**
 * D#5: the Location tool's corners, while he traces a room no Walls close (a PDF plan). Null
 * when the tool waits for a click inside a room. An empty list means the trace has started.
 */
let zoneCorners: number | null = null;

export function setZoneTraceCorners(count: number | null): void {
  zoneCorners = count;
}

export function zoneTraceCorners(): number | null {
  return zoneCorners;
}

/** The Location tool's line on the command bar: a click inside a room, or the trace by corners. */
export function zonePrompt(): string {
  if (zoneCorners === null) return "Click inside a room closed by Plot walls. On a plan with no walls, click once, then click each corner of the room";
  if (zoneCorners === 0) return "No walls close this room. Click its first corner";
  if (zoneCorners < 3) return "Click the next corner · Backspace takes the last one back";
  return "Click the next corner, or click the first corner or press Enter to close the room";
}

/** A picked opening only stands while its Wall is the one thing selected. */
export function syncOpeningFocus(selectedShapeIds: readonly string[]): void {
  if (focus && !(selectedShapeIds.length === 1 && selectedShapeIds[0] === focus.wallId)) {
    focus = null;
  }
}

type Draft = {
  /** Paper inches, or null for the default: 6 in of building, or 1/8 in with no Drawing Scale. */
  thicknessIn: number | null;
  openingKind: OpeningKind;
  /** Paper inches, or null for the kind's usual width. */
  openingWidthIn: number | null;
  /** The next wall's Fill, or null for the stock Solid gray. */
  fill: FillStyle | null;
};

const WALL_FILL_KEY = "plot.wall.fill";

/** The Fill he last set for the next wall, kept on this computer: a line plan's "no gray" is set once, not per job (hub, 2026-11-10). */
function keptWallFill(): FillStyle | null {
  try {
    const raw = typeof window === "undefined" ? null : window.localStorage.getItem(WALL_FILL_KEY);
    return raw ? (parseFillStyle(JSON.parse(raw)) ?? null) : null;
  } catch {
    return null;
  }
}

/** Keeps the next wall's Fill for the next time Plot opens. */
export function keepWallFill(fill: FillStyle | null): void {
  try {
    if (fill) window.localStorage.setItem(WALL_FILL_KEY, JSON.stringify(fill));
    else window.localStorage.removeItem(WALL_FILL_KEY);
  } catch {
    // Storage off: the Fill still holds for this session.
  }
}

export const wallDraft: Draft = { thicknessIn: null, openingKind: "door", openingWidthIn: null, fill: keptWallFill() };

let openScale: number | null = null;
let openSheet: Sheet | null = null;

/** The open Sheet and its Drawing Scale, noted at each paint so the command bar and panel speak its units. */
export function noteSheet(sheet: Sheet, scale: number | null): void {
  openSheet = sheet;
  openScale = scale;
}

export function openSheetNow(): Sheet | null {
  return openSheet;
}

export function openSheetScale(): number | null {
  return openScale;
}

export function draftThicknessIn(scale: number | null): number {
  if (wallDraft.thicknessIn !== null) {
    return wallDraft.thicknessIn;
  }
  return scale && scale > 0 ? DEFAULT_WALL_WORLD_IN * scale : DEFAULT_WALL_IN;
}

export function draftOpeningWidthIn(scale: number | null): number {
  if (wallDraft.openingWidthIn !== null) {
    return wallDraft.openingWidthIn;
  }
  const world = OPENING_WORLD_WIDTH[wallDraft.openingKind];
  return scale && scale > 0 ? world * scale : world / 72;
}
