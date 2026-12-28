import type { Sheet } from "./sheet.ts";
import type { Shape } from "./shapes.ts";
import type { SolidFill } from "./fill-style.ts";

/**
 * What sits behind a Text box or a Callout's words. Every one of them used to
 * print on a white box with its stroke round it, and that stays the default:
 * White with border. White drops the outline and keeps the knockout, so the
 * words read on a dark aerial. None drops both and lets the words wear a white
 * halo instead, the way Device tags do. Border only is a Stamp's: the outline,
 * with the plan showing through and no halo.
 */
export type TextBackground = "none" | "white" | "border" | "outline";

export const TEXT_BACKGROUNDS: readonly { readonly value: TextBackground; readonly label: string }[] = [
  { value: "none", label: "None" },
  { value: "white", label: "White" },
  { value: "border", label: "White with border" },
  { value: "outline", label: "Border only" },
];

/** The knockout's fill, on screen and in the PDF. */
export const TEXT_KNOCKOUT_FILL = "#ffffff";

export function parseTextBackground(value: unknown): TextBackground | undefined {
  return value === "none" || value === "white" || value === "border" || value === "outline" ? value : undefined;
}

type TextLike = { readonly kind: "text" | "callout"; readonly background?: TextBackground };

export function textBackgroundOf(geom: TextLike): TextBackground {
  return parseTextBackground(geom.background) ?? "border";
}

/** What the words sit on: white, or the color a walk's box was filled with. Null when the plan shows through. */
export function cardFill(shape: Pick<Shape, "geom" | "fill">): SolidFill | null {
  const { geom, fill } = shape;
  if (geom.kind !== "text" && geom.kind !== "callout") return null;
  const background = textBackgroundOf(geom);
  if (background !== "white" && background !== "border") return null;
  return fill?.kind === "solid" ? fill : { kind: "solid", color: TEXT_KNOCKOUT_FILL };
}

/** Whether this Background has a line round it. Unset is White with border. */
export function hasBorder(background: TextBackground | undefined): boolean {
  return background === undefined || background === "border" || background === "outline";
}

/** The box's own line is drawn. */
export function textBordered(geom: TextLike): boolean {
  return hasBorder(textBackgroundOf(geom));
}

/** Words asked for a cloud border get a border to draw it with: None turns to Border only, White to White with border. */
export function borderedGeom<G extends Shape["geom"]>(geom: G): G {
  if ((geom.kind !== "text" && geom.kind !== "callout") || textBordered(geom)) return geom;
  return { ...geom, background: textBackgroundOf(geom) === "white" ? "border" : "outline" };
}

function isTextShape(shape: Shape): boolean {
  return shape.geom.kind === "text" || shape.geom.kind === "callout";
}

/** A Background picked here says what is behind the words, so a color that came with a walk goes. */
function onBackground(shape: Shape, background: TextBackground): Shape {
  const { fill: _fill, ...rest } = shape;
  return { ...rest, geom: { ...shape.geom, background } } as Shape;
}

/** Sets the background on each picked Text box and Callout; other Shapes are left alone. */
export function withTextBackground(sheet: Sheet, shapeIds: readonly string[], background: TextBackground): Sheet {
  if (!parseTextBackground(background)) {
    throw new Error("Pick None, White, White with border or Border only");
  }
  const ids = new Set(shapeIds);
  const shapes = sheet.shapes.map((shape) =>
    ids.has(shape.id) && isTextShape(shape) ? onBackground(shape, background) : shape,
  );
  return { ...sheet, shapes };
}
