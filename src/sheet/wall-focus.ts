import type { Sheet } from "../document/sheet.ts";
import type { OpeningKind } from "../document/walls.ts";
import type { FillStyle } from "../document/fill-style.ts";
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

export const wallDraft: Draft = { thicknessIn: null, openingKind: "door", openingWidthIn: null, fill: null };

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
