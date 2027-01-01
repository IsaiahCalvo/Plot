import type { Sheet } from "./sheet.ts";
import { calloutFollowing } from "./callout-bend.ts";
import type { CalloutGeom, Shape, TextGeom, TextRow, TextSide } from "./shapes.ts";
import { canvasPt, pt11Of, TYPE } from "./paper-tokens.ts";
import { SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT, shapeTextHeightIn, textHugsWords, widestWordBoxIn } from "./print-text.ts";

/**
 * A Text box or Callout's type size (UI audit 21). A new one from the Text or
 * Callout tool prints at Schneider's plan note, 6.29 pt on 11x17 (canvas
 * points here: `sizePt` is in the Sheet's own 36 x 24 in units). One saved
 * with no size prints at 9.82 canvas pt (4.5 pt on 11x17, the floor; it was
 * 9.75), so old jobs print as they did, a hair larger.
 *
 * Centering is its own setting (`align`). A closet's tag ("MDF (120)") was the
 * first box with a size, and it prints centered; a box saved with a size and
 * no `align` is one of those, so it stays centered.
 */

/** The Text and Callout tools' size, canvas points: 6.29 pt on 11x17. */
export const DEFAULT_TEXT_SIZE_PT = Math.round(canvasPt(TYPE.planNote) * 1000) / 1000;

/** A blank Sheet's notes read at arm's length like a notes page, not squeezed beside a plan: 9.96 pt on 11x17. */
export const NOTES_PAGE_TEXT_SIZE_PT = Math.round(canvasPt(9.96) * 1000) / 1000;

/**
 * The size the Text and Callout tools start at on this Sheet, until he picks one: the plan note
 * beside a floor plan, the notes-page size on a blank Sheet he fills with words (week-two walk, 2026-11-09).
 */
export function firstTextSizePt(sheet: Pick<Sheet, "id" | "viewport"> | null | undefined): number {
  // Section B holds the floor plans: one waiting for its plan still takes plan notes.
  return sheet && !sheet.viewport.underlay && !sheet.id.startsWith("B") ? NOTES_PAGE_TEXT_SIZE_PT : DEFAULT_TEXT_SIZE_PT;
}

/** The sizes the Size list offers, in 11x17 points. */
export const TEXT_SIZES_PT11: readonly number[] = [4.5, 5.04, 6.29, 8, 9.96, 12, 18, 24];

/** The smallest and largest sizes a Text box or Callout takes, canvas points. */
export const TEXT_SIZE_MIN_PT = 3;
export const TEXT_SIZE_MAX_PT = 72;

type SizedText = Pick<TextGeom, "kind" | "sizePt" | "align" | "valign" | "face" | "weight"> | Pick<CalloutGeom, "kind" | "sizePt" | "weight" | "align" | "valign">;

/** The words' size in canvas points. */
export function textSizeOf(geom: SizedText): number {
  return geom.sizePt ?? SHAPE_TEXT_PT;
}

/** Which side of the box each line keeps to. */
export function textSideOf(geom: SizedText): TextSide {
  if (textCentered(geom)) return "center";
  return geom.kind === "text" && geom.face ? "left" : (geom.align ?? "left");
}

/** Where a line `lineIn` wide starts, from the left of a box `boxIn` wide with `padIn` at each side. */
export function lineStartIn(side: TextSide, boxIn: number, lineIn: number, padIn: number): number {
  return side === "left" ? padIn : Math.max(padIn, side === "center" ? (boxIn - lineIn) / 2 : boxIn - padIn - lineIn);
}

/** Where the words sit up and down. A centered Text box from before `valign` (a closet's tag) keeps the middle. */
export function textRowOf(geom: SizedText): TextRow {
  if (geom.kind === "text" && geom.face) return "top";
  return geom.valign ?? (textCentered(geom) ? "middle" : "top");
}

/** Where the first of `linesIn` of words starts, from the top of a box `boxIn` tall. Words taller than their box start at its top. */
export function linesTopIn(row: TextRow, boxIn: number, linesIn: number, padIn: number = SHAPE_TEXT_PAD_Y_IN): number {
  return row === "top" ? padIn : Math.max(padIn, row === "middle" ? (boxIn - linesIn) / 2 : boxIn - padIn - linesIn);
}

/** Whether a Text box's words are centered from side to side. */
export function textCentered(geom: SizedText): boolean {
  if (geom.kind !== "text" || geom.face) return false;
  if (geom.align) return geom.align === "center";
  return geom.sizePt !== undefined;
}

/**
 * Whether the words are set regular, as Schneider's plan notes are (UI audit
 * 22). The Text and Callout tools draw regular boxes; a closet's tag and every
 * box saved before stay bold.
 */
export function textRegular(geom: SizedText): boolean {
  return geom.weight === "regular";
}

/** A size in canvas points the model takes, or null. */
export function parseTextSize(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= TEXT_SIZE_MIN_PT && value <= TEXT_SIZE_MAX_PT ? Math.round(value * 1000) / 1000 : null;
}

/** The Size list's own sizes, canvas points. */
const LISTED_SIZES_PT: readonly number[] = TEXT_SIZES_PT11.map((pt) => Math.round(canvasPt(pt) * 1000) / 1000);
const sameSize = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;

/**
 * "6.3 pt": a canvas size as it prints on 11x17, one wording for the picked mark's bar, the typing
 * bar, the panel and Undo (the bar said 6.29 beside the panel's 6.3, KAL-1065). The list's own sizes
 * read rounded (UI audit 31); the stored size stays Schneider's exact one. A size off the list keeps
 * its two places.
 */
export function textSizeLabel(sizePt: number): string {
  return `${Number(pt11Of(sizePt).toFixed(LISTED_SIZES_PT.some((s) => sameSize(s, sizePt)) ? 1 : 2))} pt`;
}

/** The Size list's choices, with the current size added when it is not one of them. */
export function textSizeChoices(current: number | null): { readonly value: string; readonly label: string; readonly on: boolean }[] {
  const all = current !== null && !LISTED_SIZES_PT.some((s) => sameSize(s, current)) ? [...LISTED_SIZES_PT, current].sort((a, b) => a - b) : LISTED_SIZES_PT;
  return all.map((s) => ({
    value: String(Math.round(s * 1000) / 1000),
    label: sameSize(s, DEFAULT_TEXT_SIZE_PT) ? `${textSizeLabel(s)}, plan note` : textSizeLabel(s),
    on: current !== null && sameSize(s, current),
  }));
}

/** One Text box or Callout at a new size: it keeps its side (left or centered), and its box follows the words: a snug one stays snug, one he drew taller is never made shorter. */
export function sizedTextGeom<G extends TextGeom | CalloutGeom>(geom: G, sizePt: number): G {
  const keepSide = geom.kind === "text" && !geom.face && !geom.align ? { align: textCentered(geom) ? ("center" as const) : ("left" as const) } : {};
  const next = { ...geom, ...keepSide, sizePt };
  // A bigger size never breaks a word in two: the box widens to its longest word (hub, 2026-11-10: BOIL/ER).
  // A centered box (a closet's tag) keeps its middle.
  const wide = geom.kind === "text" && !geom.face ? Math.max(geom.widthIn, widestWordBoxIn(geom.text, sizePt, textRegular(geom))) : geom.widthIn;
  const grew = wide - geom.widthIn;
  const moved = grew > 0 && geom.kind === "text" && textCentered(geom) ? { origin: { xIn: geom.origin.xIn - grew / 2, yIn: geom.origin.yIn } } : {};
  const need = shapeTextHeightIn(geom.text, wide, sizePt, textRegular(geom));
  const heightIn = textHugsWords(geom) ? need : Math.max(need, geom.heightIn);
  const sized = { ...next, ...moved, widthIn: wide, heightIn };
  return geom.kind === "callout" ? (calloutFollowing(geom, sized as unknown as CalloutGeom) as G) : sized;
}

/** Sets the size on each picked Text box and Callout; other Shapes are left alone. */
export function withTextSize(sheet: Sheet, shapeIds: readonly string[], sizePt: number): Sheet {
  const size = parseTextSize(sizePt);
  if (size === null) {
    throw new Error(`Pick a size from ${textSizeLabel(TEXT_SIZE_MIN_PT)} to ${textSizeLabel(TEXT_SIZE_MAX_PT)}`);
  }
  const ids = new Set(shapeIds);
  const shapes = sheet.shapes.map((shape): Shape => {
    const geom = shape.geom;
    if (!ids.has(shape.id) || (geom.kind !== "text" && geom.kind !== "callout")) return shape;
    return { ...shape, geom: sizedTextGeom(geom, size) };
  });
  return { ...sheet, shapes };
}
