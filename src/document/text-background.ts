import type { Sheet } from "./sheet.ts";
import type { Shape } from "./shapes.ts";

/**
 * What sits behind a Text box or a Callout's words. Every one of them used to
 * print on a white box with its stroke round it, and that stays the default:
 * White with border. White drops the outline and keeps the knockout, so the
 * words read on a dark aerial. None drops both and lets the words wear a white
 * halo instead, the way Device tags do.
 */
export type TextBackground = "none" | "white" | "border";

export const TEXT_BACKGROUNDS: readonly { readonly value: TextBackground; readonly label: string }[] = [
  { value: "none", label: "None" },
  { value: "white", label: "White" },
  { value: "border", label: "White with border" },
];

/** The knockout's fill, on screen and in the PDF. */
export const TEXT_KNOCKOUT_FILL = "#ffffff";

export function parseTextBackground(value: unknown): TextBackground | undefined {
  return value === "none" || value === "white" || value === "border" ? value : undefined;
}

type TextLike = { readonly kind: "text" | "callout"; readonly background?: TextBackground };

export function textBackgroundOf(geom: TextLike): TextBackground {
  return parseTextBackground(geom.background) ?? "border";
}

function isTextShape(shape: Shape): boolean {
  return shape.geom.kind === "text" || shape.geom.kind === "callout";
}

/** Sets the background on each picked Text box and Callout; other Shapes are left alone. */
export function withTextBackground(sheet: Sheet, shapeIds: readonly string[], background: TextBackground): Sheet {
  if (!parseTextBackground(background)) {
    throw new Error("Text background must be None, White or White with border");
  }
  const ids = new Set(shapeIds);
  const shapes = sheet.shapes.map((shape) =>
    ids.has(shape.id) && isTextShape(shape) ? ({ ...shape, geom: { ...shape.geom, background } } as Shape) : shape,
  );
  return { ...sheet, shapes };
}
